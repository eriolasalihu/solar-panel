import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ContractKind,
  EmployeeDocKind,
  StockRole,
  TerreniPhaseStatus,
  TerreniRole,
  UserKind,
} from '@prisma/client';
import { kosovoDay } from '../../common/kosovo-time';
import { PrismaService } from '../../database/prisma.service';
import { ProjectFilesStorage } from '../../integrations/storage/project-files.storage';
import { UrlSigner } from '../../integrations/storage/url-signer';
import {
  PROFILE_FORBIDDEN,
  ProfileCan,
  profileCan,
  ProfileUser,
  profileUserSelect,
  viewerOf,
} from './employee-profile.access';
import {
  attention,
  currentContract,
  daysUntil,
  documentChecklist,
  firstStart,
  PROFILE_SETTINGS,
  tenureText,
} from './engine/profile-engine';
import { awayUntil, balance, leaveAttention } from './engine/leave-engine';
import {
  certificatesDue,
  certificateState,
  PAY_SETTINGS,
} from './engine/pay-engine';
import { LeaveData } from './leave-data';
import { must, type Tx } from './profile-shared';

const URL_PURPOSE = 'employee-document';
const URL_TTL_SECONDS = 15 * 60; // spec B-5: expiring links

/** A Date column (@db.Date) as "yyyy-MM-dd". */
const day = (d: Date | null | undefined) =>
  d ? d.toISOString().slice(0, 10) : null;

/** The access chips of "Puna në platformë", from Përdoruesit. */
const STOCK_ROLE_LABEL: Record<StockRole, string> = {
  ADMIN: 'Administrator',
  MANAGER: 'Menaxher i stokut',
  REQUESTER: 'Punonjës',
  VIEWER: 'Vetëm shikim',
};
const TERRENI_ROLE_LABEL: Record<TerreniRole, string | null> = {
  NONE: null,
  LEXUES: 'Terreni: lexues',
  INXHINIER_ASISTENT: 'Terreni: inxhinier asistent',
  INXHINIER: 'Terreni: inxhinier',
};

export const DOCUMENT_LABEL: Record<EmployeeDocKind, string> = {
  KONTRATE: 'Kontrata e punës',
  ANEKS: 'Anekset',
  LETERNJOFTIM: 'Kopja e letërnjoftimit',
  DIPLOME: 'Diploma',
  DEKLARATE_PRIMARE: 'Deklarata e punëdhënësit primar',
  CERTIFIKATE: 'Certifikatë',
  RAPORT_MJEKU: 'Raport mjeku',
  TJETER: 'Tjetër',
};

@Injectable()
export class EmployeeProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: ProjectFilesStorage,
    private readonly signer: UrlSigner,
    private readonly leaveData: LeaveData,
  ) {}

  // ---------- Who is asking ----------

  async userOf(userId: number): Promise<ProfileUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: profileUserSelect,
    });
    if (!user) throw new ForbiddenException(PROFILE_FORBIDDEN);
    return user;
  }

  /** The viewer and their rights on one profile; 404 for an unknown person. */
  async accessTo(userId: number, employeeId: number) {
    const [user, employee] = await Promise.all([
      this.userOf(userId),
      this.prisma.employee.findUnique({
        where: { id: employeeId },
        select: { id: true },
      }),
    ]);
    if (!employee) throw new NotFoundException('Punonjësi nuk u gjet');
    const viewer = viewerOf(user, employeeId);
    return { user, viewer, can: profileCan(viewer) };
  }

  /** Owners only (stockRole ADMIN). */
  async mustOwner(userId: number) {
    const user = await this.userOf(userId);
    must(user.stockRole === StockRole.ADMIN);
  }

  // ---------- Read ----------

  /** /employee-profile/me: the own profile's id (null: no person linked). */
  async me(userId: number) {
    const user = await this.userOf(userId);
    return { employeeId: user.employeeId, isOwner: user.stockRole === 'ADMIN' };
  }

  /** "Punonjësit ▾": everyone, as Struktura already shows them. */
  people() {
    return this.prisma.employee.findMany({
      orderBy: [{ status: 'asc' }, { fullName: 'asc' }],
      select: {
        id: true,
        fullName: true,
        role: true,
        department: true,
        status: true,
      },
    });
  }

  /**
   * Struktura's small facts (4.1): status and "Në pushim deri…" for
   * everyone; the contract's end and the leave left where the viewer may
   * see them.
   */
  async summaries(userId: number) {
    const user = await this.userOf(userId);
    const today = kosovoDay(new Date());
    const leaveOf = await this.leaveData.everyone(
      today,
      (id) => profileCan(viewerOf(user, id)).seeLeave,
    );
    const people = await this.prisma.employee.findMany({
      select: {
        id: true,
        status: true,
        contracts: {
          where: { cancelledAt: null, kind: ContractKind.CONTRACT },
          select: {
            id: true,
            kind: true,
            startsOn: true,
            endsOn: true,
            probationEndsOn: true,
            cancelledAt: true,
          },
        },
      },
    });
    return people.map((p) => {
      const can = profileCan(viewerOf(user, p.id));
      const contract = can.seeContract
        ? currentContract(p.contracts.map(contractRow))
        : null;
      const leave = leaveOf(p.id);
      return {
        employeeId: p.id,
        status: p.status,
        contractEndsOn: contract?.endsOn ?? null,
        awayUntil: leave.away?.until ?? null,
        leaveLeft: leave.left,
      };
    });
  }

  /** The whole profile, cut to what this viewer may see (rule A-3). */
  async profile(userId: number, employeeId: number) {
    const { viewer, can } = await this.accessTo(userId, employeeId);
    const today = kosovoDay(new Date());
    const p = await this.prisma.employee.findUniqueOrThrow({
      where: { id: employeeId },
      include: {
        reportsTo: { select: { id: true, fullName: true } },
        user: {
          select: {
            id: true,
            kind: true,
            active: true,
            stockRole: true,
            customsFinance: true,
            terreniRole: true,
          },
        },
        duties: { orderBy: { position: 'asc' } },
        contracts: {
          orderBy: [{ startsOn: 'desc' }, { id: 'desc' }],
          include: { document: true },
        },
        personal: true,
        education: {
          where: { cancelledAt: null },
          orderBy: [{ year: 'desc' }, { id: 'desc' }],
          include: { document: true },
        },
        documents: { orderBy: { uploadedAt: 'desc' } },
        certificates: {
          where: { cancelledAt: null },
          orderBy: [{ expiresOn: 'asc' }, { id: 'asc' }],
          include: { document: true },
        },
      },
    });

    const names = await this.userNames([
      ...p.documents.map((d) => d.uploadedById),
      ...p.contracts.map((c) => c.createdById),
      ...p.certificates.map((c) => c.confirmedById),
    ]);
    const contractRows = p.contracts.map(contractRow);
    const current = currentContract(contractRows);
    const currentFull = current
      ? p.contracts.find((c) => c.id === current.id)!
      : null;
    const since = firstStart(contractRows);
    const required = PROFILE_SETTINGS.requiredDocuments;
    const docsSeen = p.documents.filter((d) =>
      can.documentKinds.includes(d.kind),
    );
    const checklist = documentChecklist(
      docsSeen.map((d) => ({ ...d, uploadedAt: d.uploadedAt.toISOString() })),
      required.filter((k) => can.documentKinds.includes(k)),
    );
    const doc = (d: (typeof p.documents)[number] | null | undefined) =>
      d && !d.cancelledAt && can.documentKinds.includes(d.kind)
        ? this.documentView(d, names)
        : null;
    // Certificates (8.2): seen with Profili personal.
    const certRows = p.certificates.map((c) => ({
      ...c,
      expiresOn: day(c.expiresOn),
    }));
    const certsDue = can.seePersonal ? certificatesDue(certRows, today) : [];

    // Pushimet: "në pushim deri" for everyone; the numbers where allowed.
    const leaveInput = await this.leaveData.inputFor(p.id);
    const away = awayUntil(leaveInput.absences, today, leaveInput.holidays);
    const leaveBalance = can.seeLeave
      ? balance(leaveInput, Number(today.slice(0, 4)), today)
      : null;

    const header = {
      id: p.id,
      fullName: p.fullName,
      role: p.role,
      department: p.department,
      status: p.status,
      leftOn: day(p.leftOn),
      reportsTo: p.reportsTo,
      email: p.email,
      phone: p.phone,
      hasLogin: Boolean(p.user),
      isSelf: viewer === 'self',
      awayUntil: away?.until ?? null,
      /** The Pushimet tab's small count. */
      openRequests: can.seeLeave
        ? leaveInput.absences.filter((a) => a.state === 'KERKUAR').length
        : 0,
    };

    const contractView = currentFull && {
      id: currentFull.id,
      type: currentFull.type,
      number: currentFull.number,
      signedOn: day(currentFull.signedOn),
      startsOn: day(currentFull.startsOn)!,
      endsOn: day(currentFull.endsOn),
      daysLeft: currentFull.endsOn
        ? daysUntil(today, day(currentFull.endsOn)!)
        : null,
      probationEndsOn: day(currentFull.probationEndsOn),
      hoursPerWeek: currentFull.hoursPerWeek,
      workplace: currentFull.workplace,
      noticeDays: currentFull.noticeDays,
      document: doc(currentFull.document),
    };

    const employment = {
      contract: can.seeContract ? contractView : null,
      since: can.seeContract ? since : null,
      tenure: can.seeContract && since ? tenureText(since, today) : null,
      // "Kontratat dhe anekset": every file, newest first.
      contracts: can.seeContract
        ? p.contracts.map((c) => ({
            id: c.id,
            kind: c.kind,
            type: c.type,
            number: c.number,
            startsOn: day(c.startsOn)!,
            endsOn: day(c.endsOn),
            note: c.note,
            cancelled: c.cancelledAt
              ? { at: c.cancelledAt.toISOString(), note: c.cancelNote }
              : null,
            document: doc(c.document),
            createdBy: names.get(c.createdById ?? -1) ?? null,
            createdAt: c.createdAt.toISOString(),
          }))
        : [],
      duties: p.duties.map((d) => d.text),
      platform: await this.platform(p.id, p.user),
      reminderDays: PROFILE_SETTINGS.contractReminderDays,
    };

    const personal = can.seePersonal
      ? {
          legalName: p.personal?.legalName ?? null,
          bornOn: day(p.personal?.bornOn),
          personalNoMasked: p.personal?.personalNoLast4
            ? `•••• ${p.personal.personalNoLast4}`
            : null,
          address: p.personal?.address ?? null,
          privatePhone: p.personal?.privatePhone ?? null,
          privateEmail: p.personal?.privateEmail ?? null,
          emergency: {
            name: p.personal?.emergencyName ?? null,
            relation: p.personal?.emergencyRelation ?? null,
            phone: p.personal?.emergencyPhone ?? null,
          },
          education: p.education.map((e) => ({
            id: e.id,
            degree: e.degree,
            field: e.field,
            school: e.school,
            year: e.year,
            document: doc(e.document),
          })),
          diplomaUploaded: checklist.rows.some(
            (r) => r.kind === EmployeeDocKind.DIPLOME && r.present,
          ),
          certificates: certRows.map((c) => {
            const { state, days } = certificateState(c.expiresOn, today);
            return {
              id: c.id,
              name: c.name,
              issuedOn: day(c.issuedOn),
              expiresOn: c.expiresOn,
              state,
              days,
              /** Expired or soon, and not yet replaced by a newer one. */
              due: certsDue.some((d) => d.row.id === c.id),
              confirmed: c.confirmedAt
                ? {
                    at: c.confirmedAt.toISOString(),
                    by: names.get(c.confirmedById ?? -1) ?? null,
                  }
                : null,
              document: doc(c.document),
            };
          }),
          certReminderDays: PAY_SETTINGS.certReminderDays,
        }
      : null;

    const documents = can.documentKinds.length
      ? {
          rows: checklist.rows.map((r) => ({
            kind: r.kind,
            label: DOCUMENT_LABEL[r.kind],
            required: required.includes(r.kind),
            present: r.present,
            documents: r.documents.map((d) =>
              this.documentView(
                p.documents.find((x) => x.id === d.id)!,
                names,
              ),
            ),
          })),
          // Other papers (certificates, doctor's papers, others) as a list.
          others: docsSeen
            .filter(
              (d) =>
                !d.cancelledAt &&
                !checklist.rows.some((r) => r.kind === d.kind),
            )
            .map((d) => this.documentView(d, names)),
          done: checklist.done,
          total: checklist.total,
          missing: checklist.missing,
          lastChange: can.seeAudit ? await this.lastChange(p.id) : null,
        }
      : null;

    const overview = can.tabs.includes('permbledhje')
      ? {
          attention: can.overviewAttention
            ? attention(
                {
                  contracts: contractRows,
                  checklist,
                  required,
                  leave: leaveBalance
                    ? leaveAttention(
                        {
                          absences: leaveInput.absences,
                          balance: leaveBalance,
                          holidays: leaveInput.holidays,
                        },
                        today,
                      )
                    : undefined,
                  certificates: certsDue.map((d) => ({
                    id: d.row.id,
                    name: d.row.name,
                    expiresOn: d.row.expiresOn!,
                    expired: d.state === 'SKADUAR',
                    days: d.days,
                  })),
                },
                today,
              )
            : null,
          // "Paga bruto € •••• Shfaq" (8.1): never an amount here (A-4).
          payRow: can.seePay,
          // The ring (8.1): annual days left in the middle.
          leave: leaveBalance && {
            year: leaveBalance.year,
            used: leaveBalance.annual.used,
            left: leaveBalance.annual.left,
            total: leaveBalance.annual.total,
            sick: leaveBalance.sick,
            leje: leaveBalance.leje,
            unpaid: leaveBalance.unpaid,
          },
          educationLine:
            can.overviewPersonal && p.education[0]
              ? [
                  p.education[0].degree,
                  p.education[0].school,
                  p.education[0].year,
                ]
                  .filter(Boolean)
                  .join(' · ')
              : null,
        }
      : null;

    return {
      today,
      viewer,
      can,
      header,
      overview,
      personal,
      employment,
      documents,
    };
  }

  /** "Puna në platformë": live numbers, nothing typed (rule A-1). */
  private async platform(
    employeeId: number,
    user: {
      id: number;
      kind: UserKind;
      active: boolean;
      stockRole: StockRole;
      customsFinance: boolean;
      terreniRole: TerreniRole;
    } | null,
  ) {
    const [openTasks, projects, phasesLed] = await Promise.all([
      this.prisma.task.count({
        where: { assigneeId: employeeId, doneAt: null },
      }),
      this.prisma.project.count({
        where: { managerId: employeeId, closedAt: null },
      }),
      user
        ? this.prisma.terreniPhase.count({
            where: {
              responsibleUserId: user.id,
              status: {
                in: [
                  TerreniPhaseStatus.PLANIFIKUAR,
                  TerreniPhaseStatus.NE_PUNE,
                ],
              },
            },
          })
        : Promise.resolve(0),
    ]);
    const access: string[] = [];
    if (!user) access.push('Pa llogari');
    else {
      if (!user.active) access.push('Llogari joaktive');
      access.push(STOCK_ROLE_LABEL[user.stockRole]);
      if (user.customsFinance) access.push('Financa');
      const terreni = TERRENI_ROLE_LABEL[user.terreniRole];
      if (terreni) access.push(terreni);
    }
    return { openTasks, projects, phasesLed, access };
  }

  documentView(
    d: {
      id: number;
      kind: EmployeeDocKind;
      name: string;
      mimeType: string;
      size: number;
      note: string | null;
      uploadedById: number | null;
      uploadedAt: Date;
    },
    names: Map<number, string>,
  ) {
    return {
      id: d.id,
      kind: d.kind,
      name: d.name,
      mimeType: d.mimeType,
      size: d.size,
      note: d.note,
      uploadedBy: names.get(d.uploadedById ?? -1) ?? null,
      uploadedAt: d.uploadedAt.toISOString(),
      url: this.documentUrl(d.id),
    };
  }

  async userNames(ids: (number | null)[]) {
    const unique = [...new Set(ids.filter((id): id is number => id !== null))];
    if (!unique.length) return new Map<number, string>();
    const users = await this.prisma.user.findMany({
      where: { id: { in: unique } },
      select: { id: true, fullName: true },
    });
    return new Map(users.map((u) => [u.id, u.fullName]));
  }

  private async lastChange(employeeId: number) {
    const row = await this.prisma.employeeProfileAudit.findFirst({
      where: { employeeId },
      orderBy: { createdAt: 'desc' },
    });
    if (!row) return null;
    const names = await this.userNames([row.userId]);
    return {
      at: row.createdAt.toISOString(),
      by: names.get(row.userId ?? -1) ?? null,
      detail: row.detail,
    };
  }

  /** "Shiko historikun" (owners): every audit row, newest first. */
  async audit(userId: number, employeeId: number) {
    const { can } = await this.accessTo(userId, employeeId);
    must(can.seeAudit);
    const rows = await this.prisma.employeeProfileAudit.findMany({
      where: { employeeId },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    const names = await this.userNames(rows.map((r) => r.userId));
    return rows.map((r) => ({
      id: r.id,
      at: r.createdAt.toISOString(),
      by: names.get(r.userId ?? -1) ?? null,
      action: r.action,
      detail: r.detail,
    }));
  }

  // ---------- Write ----------

  log(
    tx: Tx,
    employeeId: number,
    userId: number,
    action: string,
    detail: string,
  ) {
    return tx.employeeProfileAudit.create({
      data: { employeeId, userId, action, detail },
    });
  }

  // ---------- Documents ----------

  /** A signed, expiring link (spec B-5); issued only inside a payload the viewer may see. */
  private documentUrl(documentId: number) {
    const exp = this.signer.expiry(URL_TTL_SECONDS, 300);
    return `/employee-profile/documents/${documentId}/content?${this.signer.query(URL_PURPOSE, documentId, exp)}`;
  }

  verifyDocument(documentId: number, exp?: string, sig?: string) {
    return this.signer.verify(URL_PURPOSE, documentId, exp, sig);
  }

  async documentContent(documentId: number) {
    const doc = await this.prisma.employeeDocument.findUnique({
      where: { id: documentId },
      select: {
        storagePath: true,
        mimeType: true,
        name: true,
        cancelledAt: true,
      },
    });
    if (!doc || doc.cancelledAt)
      throw new NotFoundException('Dokumenti nuk u gjet');
    const { stream, size } = await this.files.open(doc.storagePath);
    const inline = /^(application\/pdf|image\/(jpeg|png|webp))$/.test(
      doc.mimeType,
    );
    return {
      stream,
      size,
      mimeType: doc.mimeType,
      disposition: `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(doc.name)}`,
    };
  }
}

function contractRow(c: {
  id: number;
  kind: ContractKind;
  startsOn: Date;
  endsOn: Date | null;
  probationEndsOn: Date | null;
  cancelledAt: Date | null;
}) {
  return {
    id: c.id,
    kind: c.kind,
    startsOn: day(c.startsOn)!,
    endsOn: day(c.endsOn),
    probationEndsOn: day(c.probationEndsOn),
    cancelledAt: c.cancelledAt,
  };
}

export type ProfilePayload = Awaited<
  ReturnType<EmployeeProfileService['profile']>
>;
export type { ProfileCan };
