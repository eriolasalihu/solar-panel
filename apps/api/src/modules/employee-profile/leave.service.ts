import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AbsenceKind,
  AbsenceState,
  EmployeeDocKind,
  Prisma,
} from '@prisma/client';
import { kosovoDay } from '../../common/kosovo-time';
import { PrismaService } from '../../database/prisma.service';
import { ProjectFilesStorage } from '../../integrations/storage/project-files.storage';
import { NotificationsService } from '../notifications/notifications.service';
import {
  CreateAbsenceDto,
  DecideAbsenceDto,
  CancelDto,
  LeaveEntitlementDto,
  LeavePreviewDto,
} from './dto/employee-profile.dto';
import { PROFILE_FORBIDDEN } from './employee-profile.access';
import { EmployeeProfileService } from './employee-profile.service';
import {
  awayUntil,
  balance,
  candidateDays,
  checkRequest,
  defaultAnnualDays,
  LEAVE_SETTINGS,
  LeaveRangeError,
  workingDayList,
} from './engine/leave-engine';
import { daysUntil } from './engine/profile-engine';
import { asDate, dayOf, LeaveData, LIVE_STATES } from './leave-data';
import { must, notifyOwners, profileToday, type Tx } from './profile-shared';
import { ABSENCE_LABEL, LEJE_LABEL, plural, range, short } from './leave-text';

const absenceInclude = {
  coveredBy: { select: { id: true, fullName: true } },
  document: true,
} satisfies Prisma.AbsenceInclude;

// Pushimet dhe mungesat (spec 6, 8.4, 8.7): the endpoints. The numbers come
// from the engine (leave-engine.ts); who may do what from the access rules.
@Injectable()
export class LeaveService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profile: EmployeeProfileService,
    private readonly data: LeaveData,
    private readonly files: ProjectFilesStorage,
    private readonly notifications: NotificationsService,
  ) {}

  // ---------- Read ----------

  /** The Pushimet tab: counters, the year's absences, holidays, open requests. */
  async leave(userId: number, employeeId: number, year?: number) {
    const { viewer, can } = await this.profile.accessTo(userId, employeeId);
    must(can.seeLeave);
    const today = profileToday();
    const y = year ?? Number(today.slice(0, 4));
    await this.settleCarry(employeeId, today);
    const input = await this.data.inputFor(employeeId);
    const b = balance(input, y, today);

    const rows = await this.prisma.absence.findMany({
      where: {
        employeeId,
        fromOn: { lte: asDate(`${y}-12-31`) },
        toOn: { gte: asDate(`${y}-01-01`) },
      },
      orderBy: [{ fromOn: 'desc' }, { id: 'desc' }],
      include: absenceInclude,
    });
    const names = await this.profile.userNames(
      rows.flatMap((r) => [r.requestedById, r.decidedById, r.cancelledById]),
    );
    const seePaper = can.documentKinds.includes(EmployeeDocKind.RAPORT_MJEKU);
    const absences = rows.map((r) =>
      this.view(r, input.holidays, names, seePaper),
    );

    // The open requests, with the three checks (6.4) for the person who decides.
    const open = rows.filter((r) => r.state === AbsenceState.KERKUAR);
    const work = open.length ? await this.data.workOf(employeeId) : null;
    const requests = open.map((r) => {
      const v = absences.find((a) => a.id === r.id)!;
      const startYear = Number(v.fromOn.slice(0, 4));
      const left =
        startYear === y
          ? b.annual.left
          : balance(input, startYear, today).annual.left;
      return {
        ...v,
        checks: checkRequest(
          {
            kind: r.kind,
            lejeReason: r.lejeReason,
            from: v.fromOn,
            to: v.toOn,
            excluded: r.excludedDates,
            holidays: input.holidays,
            annualLeft: left,
            ...work!,
          },
          // Notice is judged on the day it was asked.
          kosovoDay(r.requestedAt),
        ),
      };
    });

    const holidays = await this.prisma.publicHoliday.findMany({
      where: {
        cancelledAt: null,
        onDate: { gte: asDate(`${y}-01-01`), lte: asDate(`${y}-12-31`) },
      },
      orderBy: { onDate: 'asc' },
      select: { id: true, onDate: true, name: true, confirmedAt: true },
    });
    const entitlement = await this.prisma.leaveEntitlement.findUnique({
      where: { employeeId_year: { employeeId, year: y } },
    });

    return {
      today,
      year: y,
      viewer,
      can: {
        decide: can.decideLeave,
        ask: can.askLeave,
        // The employee cancels their own leave before it starts (6.5).
        cancelOwn: viewer === 'self',
      },
      balance: b,
      entitlement: {
        annualDays:
          entitlement?.annualDays == null
            ? null
            : Number(entitlement.annualDays),
        extraDays: Number(entitlement?.extraDays ?? 0),
        extraReason: entitlement?.extraReason ?? null,
        carriedOverDays:
          entitlement?.carriedOverDays == null
            ? null
            : Number(entitlement.carriedOverDays),
      },
      awayUntil: awayUntil(input.absences, today, input.holidays),
      absences,
      requests,
      holidays: holidays.map((h) => ({
        id: h.id,
        onDate: dayOf(h.onDate),
        name: h.name,
        confirmed: Boolean(h.confirmedAt),
      })),
      settings: {
        noticeDays: LEAVE_SETTINGS.noticeDays,
        sickPaidDays: LEAVE_SETTINGS.sickPaidDays,
        sickPaperAfterDays: LEAVE_SETTINGS.sickPaperAfterDays,
        lejeDays: LEAVE_SETTINGS.lejeDays,
      },
    };
  }

  private view(
    r: Prisma.AbsenceGetPayload<{ include: typeof absenceInclude }>,
    holidays: ReadonlySet<string>,
    names: Map<number, string>,
    seePaper: boolean,
  ) {
    const fromOn = dayOf(r.fromOn);
    const toOn = dayOf(r.toOn);
    const name = (id: number | null) => names.get(id ?? -1) ?? null;
    return {
      id: r.id,
      kind: r.kind,
      lejeReason: r.lejeReason,
      fromOn,
      toOn,
      excludedDates: r.excludedDates,
      days: workingDayList(fromOn, toOn, holidays, r.excludedDates),
      workingDays: r.workingDays,
      state: r.state,
      requestedBy: name(r.requestedById),
      requestedAt: r.requestedAt.toISOString(),
      decidedBy: name(r.decidedById),
      decidedAt: r.decidedAt?.toISOString() ?? null,
      coveredBy: r.coveredBy,
      note: r.note,
      document:
        seePaper && r.document && !r.document.cancelledAt
          ? this.profile.documentView(r.document, names)
          : null,
      hasPaper: Boolean(r.document && !r.document.cancelledAt),
      cancelled: r.cancelledAt
        ? {
            at: r.cancelledAt.toISOString(),
            by: name(r.cancelledById),
            note: r.cancelNote,
          }
        : null,
    };
  }

  /** Shto mungesë / Kërko pushim: the chips and the result lines (6.4). */
  async preview(userId: number, employeeId: number, dto: LeavePreviewDto) {
    const { can } = await this.profile.accessTo(userId, employeeId);
    must(can.decideLeave || can.askLeave);
    const today = profileToday();
    const input = await this.data.inputFor(employeeId);
    const candidates = this.candidates(dto, input.holidays);
    const left = balance(input, Number(dto.fromOn.slice(0, 4)), today).annual
      .left;
    const work = await this.data.workOf(employeeId);
    return {
      candidates,
      holidays: [...input.holidays].filter(
        (d) => d >= dto.fromOn && d <= dto.toOn,
      ),
      annualLeft: left,
      checks: checkRequest(
        {
          kind: dto.kind,
          lejeReason: dto.lejeReason,
          from: dto.fromOn,
          to: dto.toOn,
          excluded: dto.excludedDates,
          holidays: input.holidays,
          annualLeft: left,
          ...work,
        },
        today,
      ),
      overlaps: await this.overlaps(employeeId, dto),
    };
  }

  private candidates(
    dto: { fromOn: string; toOn: string },
    holidays: ReadonlySet<string>,
  ) {
    try {
      if (daysUntil(dto.fromOn, dto.toOn) > 366)
        throw new BadRequestException(
          'Një mungesë zgjat më së shumti një vit.',
        );
      return candidateDays(dto.fromOn, dto.toOn, holidays);
    } catch (e) {
      if (e instanceof LeaveRangeError)
        throw new BadRequestException(e.message);
      throw e;
    }
  }

  /** Requested or approved absences of the person on those days. */
  private async overlaps(
    employeeId: number,
    dto: { fromOn: string; toOn: string },
    db: Tx | PrismaService = this.prisma,
  ) {
    const rows = await db.absence.findMany({
      where: {
        employeeId,
        state: { in: LIVE_STATES },
        fromOn: { lte: asDate(dto.toOn) },
        toOn: { gte: asDate(dto.fromOn) },
      },
      select: { id: true, kind: true, state: true, fromOn: true, toOn: true },
    });
    return rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      state: r.state,
      fromOn: dayOf(r.fromOn),
      toOn: dayOf(r.toOn),
    }));
  }

  // ---------- Write ----------

  /**
   * 6.5: an owner's absence is approved at once; the employee's sick leave
   * too (owners are told); the employee's other kinds wait as a request.
   */
  async addAbsence(
    userId: number,
    employeeId: number,
    dto: CreateAbsenceDto,
    file: Express.Multer.File | undefined,
  ) {
    const { viewer, can } = await this.profile.accessTo(userId, employeeId);
    must(can.decideLeave || can.askLeave);
    const sick = dto.kind === AbsenceKind.MJEKESOR;
    if (dto.kind === AbsenceKind.LEJE && !dto.lejeReason)
      throw new BadRequestException('Zgjidhni arsyen e lejes.');
    if (file && !sick)
      throw new BadRequestException(
        'Raporti i mjekut ngarkohet vetëm te pushimi mjekësor.',
      );
    if (dto.coveredById === employeeId)
      throw new BadRequestException('Personi nuk e mbulon veten.');
    if (dto.coveredById) {
      const cover = await this.prisma.employee.findUnique({
        where: { id: dto.coveredById },
        select: { id: true },
      });
      if (!cover) throw new BadRequestException('Zëvendësi nuk u gjet.');
    }

    const holidays = await this.data.holidays();
    const candidates = this.candidates(dto, holidays);
    const excluded = (dto.excludedDates ?? []).filter((d) =>
      candidates.includes(d),
    );
    const days = candidates.filter((d) => !excluded.includes(d));
    if (!days.length)
      throw new BadRequestException('Në këto ditë nuk ka asnjë ditë pune.');

    // Sick leave may fall inside annual leave (it gives the days back);
    // anything else on days already taken is refused.
    const clash = (await this.overlaps(employeeId, dto)).filter(
      (o) => !sick && o.kind !== AbsenceKind.MJEKESOR,
    );
    if (clash.length)
      throw new ConflictException(
        `Këto ditë kanë tashmë një mungesë (${ABSENCE_LABEL[clash[0]!.kind]}, ${range(clash[0]!.fromOn, clash[0]!.toOn)}).`,
      );

    const approved = viewer === 'owner' || sick;
    const stored = file
      ? await this.files.storeIn(`employees/${employeeId}`, file, 'document')
      : null;
    const person = await this.prisma.employee.findUniqueOrThrow({
      where: { id: employeeId },
      select: { fullName: true },
    });

    return this.prisma.$transaction(async (tx) => {
      const paper = stored
        ? await tx.employeeDocument.create({
            data: {
              employeeId,
              kind: EmployeeDocKind.RAPORT_MJEKU,
              name: stored.name,
              mimeType: stored.mimeType,
              size: stored.size,
              storagePath: stored.storagePath,
              uploadedById: userId,
            },
            select: { id: true },
          })
        : null;
      const row = await tx.absence.create({
        data: {
          employeeId,
          kind: dto.kind,
          lejeReason: dto.kind === AbsenceKind.LEJE ? dto.lejeReason : null,
          fromOn: asDate(dto.fromOn),
          toOn: asDate(dto.toOn),
          excludedDates: excluded,
          workingDays: days.length,
          state: approved ? AbsenceState.APROVUAR : AbsenceState.KERKUAR,
          requestedById: userId,
          decidedById: viewer === 'owner' ? userId : null,
          decidedAt: approved ? new Date() : null,
          coveredById: dto.coveredById ?? null,
          note: dto.note?.trim() || null,
          documentId: paper?.id ?? null,
        },
        select: { id: true, state: true },
      });
      const what = `${ABSENCE_LABEL[dto.kind]}${dto.lejeReason && dto.kind === AbsenceKind.LEJE ? ` (${LEJE_LABEL[dto.lejeReason]})` : ''}, ${range(dto.fromOn, dto.toOn)}, ${plural(days.length)} pune`;
      await this.profile.log(
        tx,
        employeeId,
        userId,
        viewer === 'owner'
          ? 'absence.add'
          : approved
            ? 'absence.sick'
            : 'absence.request',
        viewer === 'owner'
          ? `U shtua: ${what}.`
          : approved
            ? `Lajmëroi sëmundje: ${what}.`
            : `Kërkoi: ${what}.`,
      );
      if (viewer !== 'owner') {
        await notifyOwners(this.notifications, tx, userId, {
          type: approved ? 'LEAVE_SICK' : 'LEAVE_REQUEST',
          title: approved
            ? `${person.fullName} është i sëmurë`
            : `${person.fullName} kërkon pushim`,
          body: what,
          link: `/company/${employeeId}/pushimet`,
        });
      }
      return row;
    });
  }

  /** Aprovo / Refuzo (owners): the employee is told. */
  async decide(
    userId: number,
    absenceId: number,
    approve: boolean,
    dto: DecideAbsenceDto,
  ) {
    const row = await this.prisma.absence.findUnique({
      where: { id: absenceId },
    });
    if (!row) throw new NotFoundException('Mungesa nuk u gjet');
    const { can } = await this.profile.accessTo(userId, row.employeeId);
    must(can.decideLeave);
    if (row.state !== AbsenceState.KERKUAR)
      throw new ConflictException('Për këtë kërkesë është vendosur tashmë.');
    if (approve) {
      const clash = (
        await this.overlaps(row.employeeId, {
          fromOn: dayOf(row.fromOn),
          toOn: dayOf(row.toOn),
        })
      ).filter(
        (o) =>
          o.id !== row.id &&
          o.state === AbsenceState.APROVUAR &&
          o.kind !== AbsenceKind.MJEKESOR,
      );
      if (clash.length)
        throw new ConflictException(
          'Këto ditë kanë tashmë një mungesë të aprovuar.',
        );
    }
    const what = `${ABSENCE_LABEL[row.kind]}, ${range(dayOf(row.fromOn), dayOf(row.toOn))}`;
    const note = dto.note?.trim();
    return this.prisma.$transaction(async (tx) => {
      // Guarded: two owners deciding at once — only the first one counts.
      const moved = await tx.absence.updateMany({
        where: { id: absenceId, state: AbsenceState.KERKUAR },
        data: {
          state: approve ? AbsenceState.APROVUAR : AbsenceState.REFUZUAR,
          decidedById: userId,
          decidedAt: new Date(),
        },
      });
      if (moved.count !== 1)
        throw new ConflictException('Për këtë kërkesë është vendosur tashmë.');
      await this.profile.log(
        tx,
        row.employeeId,
        userId,
        approve ? 'absence.approve' : 'absence.refuse',
        `${approve ? 'Aprovoi' : 'Refuzoi'}: ${what}.${note ? ` ${note}` : ''}`,
      );
      const login = await tx.user.findFirst({
        where: { employeeId: row.employeeId, active: true },
        select: { id: true },
      });
      if (login && login.id !== userId) {
        await this.notifications.notify(tx, [login.id], {
          type: approve ? 'LEAVE_APPROVED' : 'LEAVE_REFUSED',
          title: approve ? 'Pushimi u aprovua' : 'Pushimi u refuzua',
          body: note ? `${what}. ${note}` : what,
          link: `/company/${row.employeeId}/pushimet`,
        });
      }
      return { ok: true };
    });
  }

  /** Anulo (6.5): owners at any time; the employee before it starts. */
  async cancel(userId: number, absenceId: number, dto: CancelDto) {
    const row = await this.prisma.absence.findUnique({
      where: { id: absenceId },
    });
    if (!row) throw new NotFoundException('Mungesa nuk u gjet');
    const { viewer, can } = await this.profile.accessTo(userId, row.employeeId);
    const today = profileToday();
    const own = viewer === 'self' && dayOf(row.fromOn) > today;
    must(can.decideLeave || own);
    if (!LIVE_STATES.includes(row.state))
      throw new ConflictException('Kjo mungesë nuk mund të anulohet më.');
    const what = `${ABSENCE_LABEL[row.kind]}, ${range(dayOf(row.fromOn), dayOf(row.toOn))}`;
    return this.prisma.$transaction(async (tx) => {
      const moved = await tx.absence.updateMany({
        where: { id: absenceId, state: { in: LIVE_STATES } },
        data: {
          state: AbsenceState.ANULUAR,
          cancelledAt: new Date(),
          cancelledById: userId,
          cancelNote: dto.note,
        },
      });
      if (moved.count !== 1)
        throw new ConflictException('Kjo mungesë nuk mund të anulohet më.');
      await this.profile.log(
        tx,
        row.employeeId,
        userId,
        'absence.cancel',
        `U anulua: ${what}: ${dto.note}.`,
      );
      if (viewer === 'self' && row.state === AbsenceState.APROVUAR) {
        const person = await tx.employee.findUniqueOrThrow({
          where: { id: row.employeeId },
          select: { fullName: true },
        });
        await notifyOwners(this.notifications, tx, userId, {
          type: 'LEAVE_CANCELLED',
          title: `${person.fullName} anuloi një mungesë`,
          body: what,
          link: `/company/${row.employeeId}/pushimet`,
        });
      }
      return { ok: true };
    });
  }

  /** The doctor's paper, added later (owners, the employee). */
  async addPaper(
    userId: number,
    absenceId: number,
    file: Express.Multer.File | undefined,
  ) {
    if (!file)
      throw new BadRequestException('Zgjidhni skedarin (fusha «file»)');
    const row = await this.prisma.absence.findUnique({
      where: { id: absenceId },
      select: {
        employeeId: true,
        kind: true,
        state: true,
        fromOn: true,
        toOn: true,
      },
    });
    const { viewer, can } = row
      ? await this.profile.accessTo(userId, row.employeeId)
      : { viewer: null, can: null };
    if (
      !row ||
      row.kind !== AbsenceKind.MJEKESOR ||
      row.state === AbsenceState.ANULUAR ||
      !(can?.decideLeave || viewer === 'self')
    ) {
      await this.files.discardUploads([file]);
      if (!row) throw new NotFoundException('Mungesa nuk u gjet');
      if (
        row.kind !== AbsenceKind.MJEKESOR ||
        row.state === AbsenceState.ANULUAR
      )
        throw new BadRequestException(
          'Raporti i mjekut ngarkohet vetëm te pushimi mjekësor.',
        );
      throw new ForbiddenException(PROFILE_FORBIDDEN);
    }
    const stored = await this.files.storeIn(
      `employees/${row.employeeId}`,
      file,
      'document',
    );
    return this.prisma.$transaction(async (tx) => {
      const paper = await tx.employeeDocument.create({
        data: {
          employeeId: row.employeeId,
          kind: EmployeeDocKind.RAPORT_MJEKU,
          name: stored.name,
          mimeType: stored.mimeType,
          size: stored.size,
          storagePath: stored.storagePath,
          uploadedById: userId,
        },
        select: { id: true },
      });
      await tx.absence.update({
        where: { id: absenceId },
        data: { documentId: paper.id },
      });
      await this.profile.log(
        tx,
        row.employeeId,
        userId,
        'absence.paper',
        `U ngarkua raporti i mjekut për ${range(dayOf(row.fromOn), dayOf(row.toOn))}.`,
      );
      return { ok: true };
    });
  }

  /** The year's days for one person (owners): never fewer than the default. */
  async setEntitlement(
    userId: number,
    employeeId: number,
    dto: LeaveEntitlementDto,
  ) {
    const { can } = await this.profile.accessTo(userId, employeeId);
    must(can.decideLeave);
    const input = await this.data.inputFor(employeeId);
    const today = profileToday();
    const asOf =
      dto.year < Number(today.slice(0, 4)) ? `${dto.year}-12-31` : today;
    const def = defaultAnnualDays(input.firstStart, dto.year, asOf).days;
    if (dto.annualDays != null && dto.annualDays < def)
      throw new BadRequestException(
        `Nuk mund të jepen më pak se ${def} ditë: aq i takojnë sipas ligjit.`,
      );
    const data = {
      ...(dto.annualDays !== undefined && { annualDays: dto.annualDays }),
      ...(dto.extraDays !== undefined && { extraDays: dto.extraDays }),
      ...(dto.extraReason !== undefined && {
        extraReason: dto.extraReason.trim() || null,
      }),
      ...(dto.carriedOverDays !== undefined && {
        carriedOverDays: dto.carriedOverDays,
      }),
      updatedById: userId,
    };
    return this.prisma.$transaction(async (tx) => {
      await tx.leaveEntitlement.upsert({
        where: { employeeId_year: { employeeId, year: dto.year } },
        create: { employeeId, year: dto.year, ...data, createdById: userId },
        update: data,
      });
      const parts = [
        dto.annualDays !== undefined &&
          `ditët vjetore ${dto.annualDays ?? `sipas ligjit (${def})`}`,
        dto.extraDays !== undefined && `ditë shtesë ${dto.extraDays}`,
        dto.carriedOverDays !== undefined &&
          `ditë të bartura ${dto.carriedOverDays ?? 'të llogaritura'}`,
      ].filter(Boolean);
      await this.profile.log(
        tx,
        employeeId,
        userId,
        'leave.entitlement',
        `Pushimi ${dto.year}: ${parts.join(', ') || 'pa ndryshim'}.`,
      );
      return { ok: true };
    });
  }

  /**
   * 6.3: after 30 June the unused carried days drop to zero, once, with an
   * audit row. Runs when the tab or the profile is read; the guarded update
   * makes a second run do nothing.
   */
  async settleCarry(employeeId: number, today: string) {
    const year = Number(today.slice(0, 4));
    const input = await this.data.inputFor(employeeId);
    const { carry } = balance(input, year, today).annual;
    if (!carry.past || carry.dropped <= 0) return;
    await this.prisma.$transaction(async (tx) => {
      await tx.leaveEntitlement.upsert({
        where: { employeeId_year: { employeeId, year } },
        create: { employeeId, year },
        update: {},
      });
      const moved = await tx.leaveEntitlement.updateMany({
        where: { employeeId, year, carryDroppedAt: null },
        data: { carryDroppedAt: new Date(), carryDroppedDays: carry.dropped },
      });
      if (moved.count === 1)
        await tx.employeeProfileAudit.create({
          data: {
            employeeId,
            userId: null,
            action: 'leave.carry_dropped',
            detail: `${plural(carry.dropped)} të bartura nga ${year - 1} nuk u përdorën deri më ${short(carry.deadline)} dhe ranë.`,
          },
        });
    });
  }
}
