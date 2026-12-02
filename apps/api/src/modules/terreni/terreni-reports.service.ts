import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  TerreniNoWorkReason,
  TerreniProblemLevel,
  TerreniReportStatus,
  UserKind,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ProjectFilesStorage } from '../../integrations/storage/project-files.storage';
import { UrlSigner } from '../../integrations/storage/url-signer';
import { NotificationsService } from '../notifications/notifications.service';
import { logActivity } from '../projects/projects.service';
import { formatDay } from './shared/terreni-blueprint';
import {
  applyLines,
  fmtQty,
  hardViolations,
  hartaTotals,
  minPhotosFor,
  round2,
  syncSegments,
  syncTables,
  warnings as softViolations,
  reportWorkPhrases,
  type ExplicitHartaLine,
  type LineInput,
  type Violation,
} from './shared/terreni-progress';
import {
  applyRoofLines,
  isRoofTemplate,
  unknownRoofPlaces,
  type RoofState,
} from './shared/terreni-kulm';
import type {
  AutoCheck,
  CheckReportResult,
  NoWorkReasonCode,
  PhotoUploadResult,
  ProblemLevelCode,
  ReportPage,
  ReportsQuery,
  ReportView,
  ReviewInput,
  QueueGroup,
  ReviewQueue,
  ReviewQueueItem,
  ReviewResult,
  SubmitReportInput,
  SubmitReportResult,
} from './shared/terreni-types';
import { lineUnits } from './shared/terreni-units';
import { BLOCKING_WHERE, REVIEWER_WHERE } from './terreni-access';
import { QUEUE_GROUP_ORDER, queueGroup } from './terreni-checks';
import { TerreniChecksService } from './terreni-checks.service';
import { raportiV2Enabled } from './terreni-raporti-flag';
import { NOT_OWN_REPORT } from './terreni-sheet.service';
import { TerreniEventsService } from './terreni-events.service';
import { TerreniProjectsService } from './terreni-projects.service';
import {
  audit,
  isoDay,
  PHASE_STATUS_DB,
  phaseSnapshot,
  toDbDay,
} from './terreni-state';
import {
  PHASE_NOT_FOUND,
  PHOTO_URL_PURPOSE,
  reportInclude,
  ReportRow,
  TerreniStateService,
  todayIso,
  type Db,
} from './terreni-state.service';
import type { TerreniContext } from './terreni.guard';

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // 10 MB (SPEC C-4)

/** A photo's place in the uploads root / R2 bucket. */
export const photoDir = (projectId: number, reportId: string) =>
  `terreni/${projectId}/${reportId}`;

type Tx = Prisma.TransactionClient;

const REPORT_NOT_FOUND = 'Raporti nuk u gjet';
const REPORT_EXISTS = 'Ky raport ekziston tashmë.';
const OFFICE_PHASE = 'Fazat 1–7 nuk raportohen nga terreni.';
const OFFICE_PHASE_ROOF = 'Fazat 1–6 nuk raportohen nga terreni.';
const FUTURE_DATE = 'Data e raportit nuk mund të jetë në të ardhmen.';
const NO_LINES = 'Raporti duhet të ketë të paktën një rresht.';
const SUPERSEDED_MISSING = 'Raporti që zëvendësohet nuk u gjet.';
const PHOTOS_ONLY_SENT =
  'Fotot ngarkohen vetëm sa raporti është i dërguar (pa shqyrtim).';
const PHOTO_NOT_OWN = 'Mund të ngarkoni foto vetëm në raportet tuaja.';
const PHOTO_NOT_UPLOADED = 'Fotoja nuk është ngarkuar ende.';
const NOTE_REQUIRED = 'Shkruani shënimin për raportuesin.';
const CORRECTIONS_OFF = 'Korrigjimi i sasive nuk është i hapur ende.';
const CORRECTIONS_APPROVE_ONLY =
  'Sasitë korrigjohen vetëm kur raporti miratohet.';
const OVERRIDE_ENGINEER_ONLY =
  'Vetëm inxhinieri ose administratori mund ta lejojë një rregull që bllokon miratimin.';
const SUPERSEDE_RETURNED_ONLY =
  'Zëvendësohet vetëm një raport i kthyer për korrigjim.';
const NO_WORK_NOTHING = 'Një ditë pa punë dërgohet pa sasi dhe pa foto.';
const NO_WORK_REASON = 'Zgjidhni pse nuk u punua sot.';
const BLOCKING_TEXT = 'Shkruani çfarë e ndalon punën.';
const BLOCKING_PHOTO = 'Shtoni një foto të problemit që ndalon punën.';
const TX = { timeout: 30_000, maxWait: 10_000 };

const LEVEL: Record<ProblemLevelCode, TerreniProblemLevel> = {
  none: TerreniProblemLevel.NONE,
  note: TerreniProblemLevel.NOTE,
  blocking: TerreniProblemLevel.BLOCKING,
};
const NO_WORK_REASON_DB: Record<NoWorkReasonCode, TerreniNoWorkReason> = {
  shi: TerreniNoWorkReason.SHI,
  material: TerreniNoWorkReason.MATERIAL,
  ekipi: TerreniNoWorkReason.EKIPI,
  vendim: TerreniNoWorkReason.VENDIM,
  tjeter: TerreniNoWorkReason.TJETER,
};

/** The rules of the data (409) vs bad input (400) among the engine's codes. */
const STATE_CODES = new Set(['GATE_CLOSED', 'NOT_APPLICABLE', 'PHASE_DONE']);

const asJson = (value: unknown) =>
  value === undefined || value === null
    ? Prisma.JsonNull
    : (value as Prisma.InputJsonValue);

interface Prepared {
  phaseId: number;
  phaseCode: string;
  phaseNr: string;
  phaseTitle: string;
  projectTitle: string;
  lines: LineInput[];
  stepIdByCode: Map<string, number>;
  hard: Violation[];
  soft: Violation[];
  photosRequired: number;
  /** Raporti v2: what the form says of the day (null with the flag off). */
  v2: {
    level: ProblemLevelCode;
    noWork: boolean;
    noWorkReason: NoWorkReasonCode | null;
    crewCount: number | null;
  } | null;
}

// Field reports: the idempotent submit (client UUID + clientId), the
// pre-check, the photos (declared with the report, uploaded one by one),
// the lists, the review queue and the review itself (apply lines, recompute
// the phase, update the Harta, open the problem, notify, audit, emit).
@Injectable()
export class TerreniReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: ProjectFilesStorage,
    private readonly signer: UrlSigner,
    private readonly state: TerreniStateService,
    private readonly projects: TerreniProjectsService,
    private readonly notifications: NotificationsService,
    private readonly events: TerreniEventsService,
    private readonly checks: TerreniChecksService,
  ) {}

  // ---------- Submit ----------

  /**
   * What submit and check share: membership, the phase, the date, the
   * lines mapped to the project's steps and the engine's pre-check.
   */
  private async prepare(
    db: Db,
    projectId: number,
    dto: SubmitReportInput,
    actor: TerreniContext,
  ): Promise<Prepared> {
    await this.state.assertOwnProject(projectId, actor);
    const loaded = await this.state.loadWithBlueprint(db, projectId);
    const phase = loaded.phases.find((p) => p.code === dto.phaseCode);
    if (!phase) throw new NotFoundException(PHASE_NOT_FOUND);
    if (phase.templatePhase.section === 'PARA') {
      throw new BadRequestException(
        isRoofTemplate(loaded.templateCode) ? OFFICE_PHASE_ROOF : OFFICE_PHASE,
      );
    }
    if (dto.reportDate > loaded.today) {
      throw new BadRequestException(FUTURE_DATE);
    }
    if (dto.supersedesReportId) {
      const previous = await db.terreniReport.findFirst({
        where: { id: dto.supersedesReportId, projectId, deletedAt: null },
        select: { id: true, status: true, reporterId: true },
      });
      if (!previous) throw new BadRequestException(SUPERSEDED_MISSING);
      // Raporti v2: a correction replaces a returned report, once; a
      // reporter corrects only his own (SPEC §7).
      if (raportiV2Enabled()) {
        if (
          actor.access === 'RAPORTUES' &&
          previous.reporterId !== actor.user.id
        ) {
          throw new ForbiddenException(NOT_OWN_REPORT);
        }
        if (previous.status !== TerreniReportStatus.REJECTED) {
          throw new BadRequestException(SUPERSEDE_RETURNED_ONLY);
        }
        const already = await db.terreniReport.findFirst({
          where: {
            supersedesReportId: previous.id,
            deletedAt: null,
            NOT: { id: dto.id },
          },
          select: { reportNo: true },
        });
        if (already) {
          throw new ConflictException(
            `Ky raport është korrigjuar tashmë me raportin nr. ${already.reportNo}.`,
          );
        }
      }
    }
    const v2 = raportiV2Enabled();
    const noWork = v2 && dto.isNoWork === true;
    if (noWork) {
      if (dto.lines.length || dto.photos.length) {
        throw new BadRequestException(NO_WORK_NOTHING);
      }
      if (!dto.noWorkReason) throw new BadRequestException(NO_WORK_REASON);
    } else if (!dto.lines.length) {
      throw new BadRequestException(NO_LINES);
    }
    const level: ProblemLevelCode = v2
      ? (dto.problemLevel ?? (dto.hasProblem ? 'note' : 'none'))
      : 'none';
    if (level === 'blocking') {
      if (!dto.problemText?.trim())
        throw new BadRequestException(BLOCKING_TEXT);
      if (!dto.photos.length) throw new BadRequestException(BLOCKING_PHOTO);
    }
    const [tables, segments] = await Promise.all([
      db.terreniTable.findMany({
        where: { projectId },
        select: { label: true },
      }),
      db.terreniTrenchSegment.count({ where: { projectId } }),
    ]);
    const labels = new Set(tables.map((t) => t.label));
    const lines: LineInput[] = dto.lines.map((l) => {
      if (l.tableLabel && !labels.has(l.tableLabel)) {
        throw new BadRequestException(
          `Tabela ${l.tableLabel} nuk ekziston në këtë projekt.`,
        );
      }
      if (l.segmentIndex != null && l.segmentIndex >= segments) {
        throw new BadRequestException(
          `Segmenti ${l.segmentIndex + 1} nuk ekziston në këtë projekt.`,
        );
      }
      return {
        stepCode: l.stepCode ?? null,
        qtyDelta: Number(l.qtyDelta ?? 0),
        checkDone: l.checkDone === true,
        tableLabel: l.tableLabel ?? null,
        segmentIndex: l.segmentIndex ?? null,
        fieldLabel: l.fieldLabel ?? null,
        stringLabels: l.stringLabels ?? [],
        vocLabels: l.vocLabels ?? [],
        // Only an engineer lets a line pass a cap or the order.
        overrideReason: actor.capabilities.review
          ? l.overrideReason?.trim() || null
          : null,
        unitLabels: [...new Set(l.unitLabels ?? [])],
      };
    });
    const stepCodes = new Set(phase.steps.map((s) => s.code));
    for (const p of dto.photos) {
      if (p.stepCode && !stepCodes.has(p.stepCode)) {
        throw new BadRequestException(
          `Fotoja i përket nënfazës ${p.stepCode}, që nuk është në këtë fazë.`,
        );
      }
    }
    // Raporti v2: tapped units must be the phase's; where the grid counts
    // the sub-phase, the quantity is the taps.
    if (v2 && lines.some((l) => l.unitLabels?.length)) {
      const grids = (await this.state.formUnits(db, loaded))[phase.code] ?? {};
      const engine = loaded.template.phases.find((p) => p.code === phase.code);
      for (const l of lines) {
        if (!l.unitLabels?.length) continue;
        const key = l.stepCode ?? '';
        const nr = l.stepCode
          ? (phase.steps.find((s) => s.code === l.stepCode)?.templateStep.nr ??
            l.stepCode)
          : phase.templatePhase.nr;
        const grid = grids[key];
        if (!grid) {
          throw new BadRequestException(`${nr} nuk numërohet me njësi.`);
        }
        const unknown = l.unitLabels.filter((u) => !grid.labels.includes(u));
        if (unknown.length) {
          throw new BadRequestException(
            `${unknown.join(', ')} nuk ekziston te ${nr}.`,
          );
        }
        // An accepted unit named again is not refused: a phone offline may
        // hold an older grid. Check "vendi" flags it for the engineer, and
        // the form does not let it be tapped (SPEC §6.4, test 5).
        const unitCode = l.stepCode
          ? engine?.steps.find((s) => s.code === l.stepCode)?.unitCode
          : engine?.unitCode;
        if (grid.noun === unitCode && l.qtyDelta !== l.unitLabels.length) {
          throw new BadRequestException(
            `Sasia te ${nr} numërohet nga njësitë e prekura (${l.unitLabels.length}).`,
          );
        }
      }
    }
    const result = noWork
      ? null
      : applyLines(
          loaded.template,
          loaded.state,
          dto.phaseCode,
          lines,
          dto.reportDate,
        );
    // Roof projects: the fields and strings named must exist, and the
    // roof's own order rules warn like the caps do.
    let roofSoft: Violation[] = [];
    if (loaded.roof && result) {
      const unknown = unknownRoofPlaces(loaded.roof, lines);
      if (unknown.length) throw new BadRequestException(unknown.join(' '));
      if (!hardViolations(result).length) {
        roofSoft = applyRoofLines(loaded.roof, phase.code, lines).violations;
      }
    }
    return {
      phaseId: phase.id,
      phaseCode: phase.code,
      phaseNr: phase.templatePhase.nr,
      phaseTitle: phase.templatePhase.shortTitle,
      projectTitle: loaded.project.title,
      lines,
      stepIdByCode: new Map(phase.steps.map((s) => [s.code, s.id])),
      hard: result ? hardViolations(result) : [],
      soft: result ? [...softViolations(result), ...roofSoft] : [],
      photosRequired: noWork
        ? 0
        : minPhotosFor(phase.code, loaded.templateCode),
      v2: v2
        ? {
            level,
            noWork,
            noWorkReason: noWork ? (dto.noWorkReason ?? null) : null,
            crewCount: dto.crewCount ?? null,
          }
        : null,
    };
  }

  private refuse(violations: Violation[]): never {
    const first = violations[0]!;
    const message = violations.map((v) => v.message).join(' ');
    if (STATE_CODES.has(first.code)) throw new ConflictException(message);
    throw new BadRequestException(message);
  }

  /** POST /terreni/projects/:projectId/reports and /terreni/my/reports */
  async submit(
    projectId: number,
    dto: SubmitReportInput,
    actor: TerreniContext,
  ): Promise<SubmitReportResult> {
    const prepared = await this.prepare(this.prisma, projectId, dto, actor);
    if (prepared.hard.length) this.refuse(prepared.hard);

    const { row, created } = await this.prisma.$transaction(async (tx) => {
      const replay = await this.findByClient(tx, actor.user.id, dto.clientId);
      if (replay) return { row: replay, created: false };
      const sameId = await tx.terreniReport.findUnique({
        where: { id: dto.id },
        select: { id: true },
      });
      if (sameId) throw new ConflictException(REPORT_EXISTS);

      const photos = new Map(dto.photos.map((p) => [p.clientPhotoId, p]));
      let row: ReportRow;
      try {
        row = await tx.terreniReport.create({
          data: {
            id: dto.id,
            clientId: dto.clientId,
            projectId,
            projectPhaseId: prepared.phaseId,
            reporterId: actor.user.id,
            reportDate: toDbDay(dto.reportDate),
            note: dto.note?.trim() || null,
            ...(prepared.v2
              ? {
                  // Raporti v2: the three levels; hasProblem follows them.
                  hasProblem: prepared.v2.level !== 'none',
                  problemLevel: LEVEL[prepared.v2.level],
                  problemText:
                    prepared.v2.level !== 'none'
                      ? dto.problemText?.trim() || null
                      : null,
                  crewCount: prepared.v2.crewCount,
                  isNoWork: prepared.v2.noWork,
                  noWorkReason: prepared.v2.noWorkReason
                    ? NO_WORK_REASON_DB[prepared.v2.noWorkReason]
                    : null,
                }
              : {
                  hasProblem: dto.hasProblem === true,
                  // Raporti v2 reads the level; kept in step with hasProblem.
                  problemLevel: dto.hasProblem
                    ? TerreniProblemLevel.NOTE
                    : TerreniProblemLevel.NONE,
                  problemText: dto.hasProblem
                    ? dto.problemText?.trim() || null
                    : null,
                }),
            supersedesReportId: dto.supersedesReportId ?? null,
            device: asJson(dto.device ?? null),
            lines: {
              create: prepared.lines.map((l) => ({
                projectStepId: l.stepCode
                  ? prepared.stepIdByCode.get(l.stepCode)!
                  : null,
                qtyDelta: new Prisma.Decimal(l.qtyDelta),
                checkDone: l.checkDone,
                tableLabel: l.tableLabel ?? null,
                segmentIndex: l.segmentIndex ?? null,
                fieldLabel: l.fieldLabel ?? null,
                stringLabels: l.stringLabels ?? [],
                vocLabels: l.vocLabels ?? [],
                overrideReason: l.overrideReason ?? null,
                unitLabels: l.unitLabels ?? [],
              })),
            },
            photos: {
              create: [...photos.values()].map((p) => ({
                clientPhotoId: p.clientPhotoId,
                takenAt: p.takenAt ? new Date(p.takenAt) : null,
                caption: p.caption?.trim() || null,
                projectStepId: p.stepCode
                  ? (prepared.stepIdByCode.get(p.stepCode) ?? null)
                  : null,
                unitLabel: p.unitLabel ?? null,
              })),
            },
          },
          include: reportInclude,
        });
      } catch (error) {
        // Two sends of the same report at once: the second one replays.
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          const again = await this.findByClient(
            tx,
            actor.user.id,
            dto.clientId,
          );
          if (again) return { row: again, created: false };
          throw new ConflictException(REPORT_EXISTS);
        }
        throw error;
      }
      // Raporti v2: the six checks travel with the report (SPEC §5.1).
      if (raportiV2Enabled()) {
        await this.checks.refresh(tx, row.id, { always: true });
      }
      const reviewers = await tx.user.findMany({
        where: { ...REVIEWER_WHERE, NOT: { id: actor.user.id } },
        select: { id: true },
      });
      await this.notifications.notify(
        tx,
        reviewers.map((u) => u.id),
        {
          type: 'TERRENI_REPORT_SUBMITTED',
          title: `Raport i ri nga terreni: ${prepared.projectTitle}`,
          body: `${actor.user.fullName} · faza ${prepared.phaseNr} ${prepared.phaseTitle} · ${formatDay(dto.reportDate, true)}`,
          link: `/terreni/shqyrtim/${row.id}`,
        },
      );
      // SPEC §5.6: a problem that stops work reaches the engineers and
      // the admins at once, not at the review.
      if (prepared.v2?.level === 'blocking') {
        const leads = await tx.user.findMany({
          where: { ...BLOCKING_WHERE, NOT: { id: actor.user.id } },
          select: { id: true },
        });
        await this.notifications.notify(
          tx,
          leads.map((u) => u.id),
          {
            type: 'TERRENI_PROBLEM_BLOCKING',
            title: `Ndalon punën: ${prepared.projectTitle}`,
            body: `${actor.user.fullName} · faza ${prepared.phaseNr} · ${(dto.problemText ?? '').trim().split('\n')[0]!.slice(0, 160)}`,
            link: `/terreni/shqyrtim/${row.id}`,
          },
        );
      }
      await logActivity(
        tx,
        projectId,
        actor.user.id,
        prepared.v2?.noWork
          ? `Ditë pa punë në terren (${formatDay(dto.reportDate, true)}) u shënua`
          : `Raport nga terreni (faza ${prepared.phaseNr}, ${formatDay(dto.reportDate, true)}) u dërgua për shqyrtim`,
      );
      return { row, created: true };
    });
    if (created) {
      this.events.emit({
        type: 'report.submitted',
        projectId,
        reportId: row.id,
        phaseCode: prepared.phaseCode,
      });
    }
    const view = this.state.reportView(row, null);
    return {
      reportId: row.id,
      status: row.status,
      created,
      warnings: created ? prepared.soft : await this.warningsNow(row),
      photosExpected: view.photosExpected,
      photosUploaded: view.photosUploaded,
      photosRequired: view.photosRequired,
    };
  }

  private findByClient(db: Db, reporterId: number, clientId: string) {
    return db.terreniReport.findUnique({
      where: { reporterId_clientId: { reporterId, clientId } },
      include: reportInclude,
    });
  }

  private async warningsNow(row: ReportRow) {
    if (row.status !== TerreniReportStatus.SENT) return [];
    const loaded = await this.state.load(this.prisma, row.projectId);
    return this.state.warningsOf(row, loaded);
  }

  /** POST …/reports/check — the same input, nothing saved. */
  async check(
    projectId: number,
    dto: SubmitReportInput,
    actor: TerreniContext,
  ): Promise<CheckReportResult> {
    const prepared = await this.prepare(this.prisma, projectId, dto, actor);
    return {
      ok: prepared.hard.length === 0,
      errors: prepared.hard,
      warnings: prepared.soft,
      photosRequired: prepared.photosRequired,
    };
  }

  // ---------- Photos ----------

  /** PUT /terreni/reports/:reportId/photos/:clientPhotoId (multipart "photo") */
  async uploadPhoto(
    reportId: string,
    clientPhotoId: string,
    file: Express.Multer.File,
    meta: { takenAt?: string; caption?: string },
    actor: TerreniContext,
  ): Promise<PhotoUploadResult> {
    const report = await this.prisma.terreniReport.findUnique({
      where: { id: reportId },
      select: {
        id: true,
        projectId: true,
        reporterId: true,
        status: true,
        deletedAt: true,
        photos: { where: { clientPhotoId } },
      },
    });
    if (!report || report.deletedAt)
      throw new NotFoundException(REPORT_NOT_FOUND);
    if (actor.access === 'RAPORTUES' && report.reporterId !== actor.user.id) {
      throw new ForbiddenException(PHOTO_NOT_OWN);
    }
    if (report.status !== TerreniReportStatus.SENT) {
      throw new ConflictException(PHOTOS_ONLY_SENT);
    }
    const already = report.photos[0];
    if (already?.storagePath) {
      // Idempotent: the same photo sent again is the stored one.
      return this.photoResult(already.id, reportId);
    }

    const stored = await this.storage.storeIn(
      photoDir(report.projectId, reportId),
      file,
      'image',
    );
    let photoId: number;
    try {
      const result = await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "TerreniReport" WHERE id = ${reportId}::uuid FOR UPDATE`;
        const current = await tx.terreniReportPhoto.findUnique({
          where: { reportId_clientPhotoId: { reportId, clientPhotoId } },
        });
        if (current?.storagePath) return { id: current.id, duplicate: true };
        const data = {
          storagePath: stored.storagePath,
          mimeType: stored.mimeType,
          size: stored.size,
          uploadedAt: new Date(),
          ...(meta.takenAt && { takenAt: new Date(meta.takenAt) }),
          ...(meta.caption !== undefined && {
            caption: meta.caption.trim() || null,
          }),
        };
        const row = current
          ? await tx.terreniReportPhoto.update({
              where: { id: current.id },
              data,
            })
          : await tx.terreniReportPhoto.create({
              data: { reportId, clientPhotoId, ...data },
            });
        return { id: row.id, duplicate: false };
      });
      photoId = result.id;
      // Lost the race with an identical upload: this copy is not needed.
      if (result.duplicate) {
        await this.storage.remove(stored.storagePath).catch(() => undefined);
      }
    } catch (error) {
      await this.storage.remove(stored.storagePath).catch(() => undefined);
      throw error;
    }
    return this.photoResult(photoId, reportId);
  }

  private async photoResult(
    photoId: number,
    reportId: string,
  ): Promise<PhotoUploadResult> {
    const [photo, photos] = await Promise.all([
      this.prisma.terreniReportPhoto.findUniqueOrThrow({
        where: { id: photoId },
        include: { projectStep: { select: { code: true } } },
      }),
      this.prisma.terreniReportPhoto.findMany({
        where: { reportId },
        select: { storagePath: true },
      }),
    ]);
    return {
      photo: this.state.photoView(photo),
      photosUploaded: photos.filter((p) => p.storagePath).length,
      photosExpected: photos.length,
    };
  }

  // ---------- Reading ----------

  /** GET /terreni/reports/:reportId (a reporter: own project only). */
  async findOne(reportId: string, actor: TerreniContext): Promise<ReportView> {
    const row = await this.prisma.terreniReport.findUnique({
      where: { id: reportId },
      include: reportInclude,
    });
    if (!row || row.deletedAt) throw new NotFoundException(REPORT_NOT_FOUND);
    await this.state.assertOwnProject(row.projectId, actor);
    // Raporti v2 (SPEC §7): a reporter opens only his own reports.
    if (
      raportiV2Enabled() &&
      actor.access === 'RAPORTUES' &&
      row.reporterId !== actor.user.id
    ) {
      throw new ForbiddenException(NOT_OWN_REPORT);
    }
    const [view] = await this.state.reportViews(this.prisma, [row]);
    return view!;
  }

  /** GET /terreni/projects/:projectId/reports */
  async findPage(
    projectId: number,
    query: ReportsQuery,
    actor: TerreniContext,
  ): Promise<ReportPage> {
    await this.state.assertOwnProject(projectId, actor);
    await this.state.project(this.prisma, projectId);
    const limit = Math.min(Math.max(query.limit ?? 20, 1), 50);
    if (
      query.cursor &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        query.cursor,
      )
    ) {
      throw new BadRequestException('cursor nuk është i vlefshëm');
    }
    const where: Prisma.TerreniReportWhereInput = {
      projectId,
      deletedAt: null,
      ...(query.phase && { projectPhase: { code: query.phase } }),
      ...(query.status && { status: query.status }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.terreniReport.findMany({
        where,
        orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...(query.cursor && { cursor: { id: query.cursor }, skip: 1 }),
        include: reportInclude,
      }),
      this.prisma.terreniReport.count({ where }),
    ]);
    const page = rows.slice(0, limit);
    return {
      items: await this.state.reportViews(this.prisma, page),
      nextCursor: rows.length > limit ? page[page.length - 1]!.id : null,
      total,
    };
  }

  /** GET /terreni/my/reports */
  async findMine(limit: number, actor: TerreniContext): Promise<ReportView[]> {
    const rows = await this.prisma.terreniReport.findMany({
      where: { reporterId: actor.user.id, deletedAt: null },
      orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
      take: limit,
      include: reportInclude,
    });
    return this.state.reportViews(this.prisma, rows);
  }

  /** GET /terreni/review-queue */
  async reviewQueue(_actor: TerreniContext): Promise<ReviewQueue> {
    const rows = await this.prisma.terreniReport.findMany({
      where: { status: TerreniReportStatus.SENT, deletedAt: null },
      orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
      include: reportInclude,
    });
    const views = await this.state.reportViews(this.prisma, rows);
    const items: ReviewQueueItem[] = views.map((report, i) => ({
      report,
      reporterLabel: this.state.reporterLabel(rows[i]!.reporter),
      lineLabels: raportiV2Enabled()
        ? reportWorkPhrases(report.lines)
        : report.lines.map((l) => l.label),
    }));
    if (!raportiV2Enabled()) return { today: todayIso(), items };
    // Raporti v2 (SPEC §5.3): a problem that stops work, then anything a
    // check flags, then the rest; the oldest first inside each heading.
    const sent = new Map(rows.map((r) => [r.id, r]));
    const grouped = items.map((item) => {
      const row = sent.get(item.report.id)!;
      const { group, reason, tone } = queueGroup({
        problemLevel: item.report.problemLevel ?? 'none',
        isNoWork: row.isNoWork,
        checks: row.autoChecks as AutoCheck[] | null,
      });
      return { ...item, group, reason, reasonTone: tone };
    });
    const rank = (g: QueueGroup) => QUEUE_GROUP_ORDER.indexOf(g);
    grouped.sort(
      (a, b) =>
        rank(a.group) - rank(b.group) ||
        a.report.submittedAt.localeCompare(b.report.submittedAt) ||
        a.report.id.localeCompare(b.report.id),
    );
    return { today: todayIso(), items: grouped };
  }

  // ---------- Review ----------

  /** POST /terreni/reports/:reportId/review */
  async review(
    reportId: string,
    dto: ReviewInput,
    actor: TerreniContext,
  ): Promise<ReviewResult> {
    const head = await this.prisma.terreniReport.findUnique({
      where: { id: reportId },
      select: {
        projectId: true,
        deletedAt: true,
        projectPhase: { select: { code: true } },
      },
    });
    if (!head || head.deletedAt) throw new NotFoundException(REPORT_NOT_FOUND);
    const { projectId } = head;
    const phaseCode = head.projectPhase.code;
    const v2 = raportiV2Enabled();
    if (dto.corrections?.length) {
      if (!v2) throw new BadRequestException(CORRECTIONS_OFF);
      if (dto.decision !== 'APPROVED') {
        throw new BadRequestException(CORRECTIONS_APPROVE_ONLY);
      }
    }
    // Raporti v2: a rule that blocks approval is let pass by an engineer
    // or an admin, not by the assistant (SPEC §7).
    if (v2 && dto.overrides?.length && !actor.capabilities.manage) {
      throw new ForbiddenException(OVERRIDE_ENGINEER_ONLY);
    }

    const outcome = await this.prisma.$transaction(async (tx) => {
      // The phase row is the lock: one approval at a time per phase.
      await this.projects.lockPhase(tx, projectId, phaseCode);
      const row = await tx.terreniReport.findUniqueOrThrow({
        where: { id: reportId },
        include: reportInclude,
      });
      if (row.status !== TerreniReportStatus.SENT) {
        // Raporti v2: deciding twice changes nothing and gives back the
        // first decision (SPEC §5.2).
        if (v2) return { problemOpened: false, already: true };
        const when = formatDay(isoDay(row.reviewedAt ?? row.updatedAt), true);
        throw new ConflictException(
          `Raporti është shqyrtuar tashmë (${row.status === TerreniReportStatus.APPROVED ? 'miratuar' : 'refuzuar'} më ${when}).`,
        );
      }
      const reporterIsStaff = row.reporter.kind === UserKind.STAFF;
      const reporterLink = reporterIsStaff
        ? `/terreni/${projectId}?tab=raportet`
        : '/raportuesi';
      const reportLabel = `Raporti nga terreni (faza ${row.projectPhase.templatePhase.nr}, ${formatDay(isoDay(row.reportDate), true)})`;
      // The checks as they stand at the decision: the record of what the
      // engineer saw (reports from before v2 keep none).
      if (v2) await this.checks.refresh(tx, reportId);

      if (dto.decision === 'REJECTED') {
        const note = dto.note?.trim();
        if (!note) throw new BadRequestException(NOTE_REQUIRED);
        await tx.terreniReport.update({
          where: { id: reportId },
          data: {
            status: TerreniReportStatus.REJECTED,
            reviewedById: actor.user.id,
            reviewedAt: new Date(),
            reviewNote: note,
          },
        });
        if (row.reporterId !== actor.user.id) {
          await this.notifications.notify(tx, [row.reporterId], {
            type: 'TERRENI_REPORT_REJECTED',
            title: v2
              ? `Raporti u kthye për korrigjim: ${row.project.title}`
              : `Raporti u refuzua: ${row.project.title}`,
            body: note,
            link: reporterLink,
          });
        }
        await audit(tx, {
          projectId,
          tableName: 'TerreniReport',
          rowId: reportId,
          action: 'report.rejected',
          actorId: actor.user.id,
          before: { status: 'SENT' },
          after: { status: 'REJECTED', note },
        });
        await logActivity(
          tx,
          projectId,
          actor.user.id,
          `${reportLabel} ${v2 ? 'u kthye për korrigjim' : 'u refuzua'}: ${note}`,
        );
        return { problemOpened: false, already: false };
      }

      // APPROVED: the lines are applied to the phase, once.
      const loaded = await this.state.loadWithBlueprint(tx, projectId);
      const phase = this.state.phaseOf(loaded, phaseCode);
      // A day without work has no photos (SPEC §5.5).
      const required = row.isNoWork
        ? 0
        : minPhotosFor(phaseCode, loaded.templateCode);
      const uploaded = row.photos.filter((p) => p.storagePath).length;
      if (uploaded < required) {
        throw new ConflictException(
          `Raporti ka ${uploaded} foto të ngarkuara; duhen të paktën ${required}.`,
        );
      }
      const overrides = new Map(
        (dto.overrides ?? []).map((o) => [o.lineId, o.reason.trim()]),
      );
      for (const lineId of overrides.keys()) {
        if (!row.lines.some((l) => l.id === lineId)) {
          throw new BadRequestException(
            `Rreshti ${lineId} nuk i përket këtij raporti.`,
          );
        }
      }
      const corrections = this.corrections(row, dto);
      // What enters the phase: the accepted quantity and units (SPEC §5.4).
      const lines: LineInput[] = this.state.acceptedLineInputs(
        row,
        corrections,
        overrides,
      );
      const reportDate = isoDay(row.reportDate)!;
      const result = applyLines(
        loaded.template,
        loaded.state,
        phaseCode,
        lines,
        reportDate,
      );
      // Roof projects: the same lines on the fields and strings. An order
      // rule left without a reason refuses the approval, like a cap.
      const roofResult = loaded.roof
        ? applyRoofLines(loaded.roof, phaseCode, lines)
        : null;
      const open = [...result.violations, ...(roofResult?.violations ?? [])];
      if (open.length) {
        throw new ConflictException(open.map((v) => v.message).join(' '));
      }
      for (const [lineId, reason] of overrides) {
        const line = row.lines.find((l) => l.id === lineId)!;
        await tx.terreniReportLine.update({
          where: { id: lineId },
          data: { overrideReason: reason },
        });
        await audit(tx, {
          projectId,
          tableName: 'TerreniReportLine',
          rowId: lineId,
          action: 'report.override',
          actorId: actor.user.id,
          before: {
            reportId,
            stepCode: line.projectStep?.code ?? null,
            qtyDelta: Number(line.qtyDelta),
          },
          after: { reason },
        });
      }
      // The record then shows each rule let pass, with its reason.
      if (v2 && overrides.size) await this.checks.refresh(tx, reportId);
      for (const [lineId, c] of corrections) {
        const line = row.lines.find((l) => l.id === lineId)!;
        await tx.terreniReportLine.update({
          where: { id: lineId },
          data: {
            qtyAccepted: new Prisma.Decimal(c.qty),
            correctionReason: c.reason,
            acceptedUnitLabels: c.units,
          },
        });
        // Both numbers kept (SPEC §5.2).
        await audit(tx, {
          projectId,
          tableName: 'TerreniReportLine',
          rowId: lineId,
          action: 'report.corrected',
          actorId: actor.user.id,
          before: {
            reportId,
            stepCode: line.projectStep?.code ?? null,
            qtyDelta: Number(line.qtyDelta),
            units: lineUnits(line),
          },
          after: { qtyAccepted: c.qty, units: c.units, reason: c.reason },
        });
      }

      // The phase after the report.
      const before = phaseSnapshot(phase);
      const next = result.phase;
      const now = new Date();
      for (const step of phase.steps) {
        const after = next.steps.find((s) => s.code === step.code);
        if (!after) continue;
        const qtyChanged = Number(step.doneQty) !== after.doneQty;
        const doneChanged = step.isDone !== after.isDone;
        if (!qtyChanged && !doneChanged) continue;
        await tx.terreniStep.update({
          where: { id: step.id },
          data: {
            ...(qtyChanged && { doneQty: new Prisma.Decimal(after.doneQty) }),
            ...(doneChanged && {
              isDone: after.isDone,
              doneAt: after.isDone ? now : null,
              doneById: after.isDone ? actor.user.id : null,
            }),
          },
        });
      }
      await tx.terreniPhase.update({
        where: { id: phase.id },
        data: {
          doneQty: new Prisma.Decimal(next.doneQty),
          status: PHASE_STATUS_DB[next.status],
          actualStart: next.actualStart ? toDbDay(next.actualStart) : null,
        },
      });

      // The Harta follows the new totals; named tables / segments first.
      const newState = {
        ...loaded.state,
        phases: loaded.state.phases.map((p) =>
          p.code === phaseCode ? next : p,
        ),
      };
      const totals = hartaTotals(loaded.template, newState);
      const explicit: ExplicitHartaLine[] = lines
        .filter((l) => l.tableLabel || l.segmentIndex != null)
        .map((l) => ({
          stepCode: l.stepCode,
          phaseCode,
          qtyDelta: l.qtyDelta,
          tableLabel: l.tableLabel,
          segmentIndex: l.segmentIndex,
        }));
      if (!roofResult && (phaseCode === 'F3' || phaseCode === 'F4')) {
        const rows = await tx.terreniTable.findMany({ where: { projectId } });
        const synced = syncTables(
          rows.map((t) => this.projects.tableState(t)),
          totals,
          explicit,
        );
        await this.projects.writeTables(tx, rows, synced);
      }
      if (roofResult) {
        await this.writeRoof(tx, projectId, roofResult.roof);
      } else if (phaseCode === 'F6' || phaseCode === 'F7') {
        await this.writeSegments(tx, projectId, totals, explicit);
      }

      await tx.terreniReport.update({
        where: { id: reportId },
        data: {
          status: TerreniReportStatus.APPROVED,
          reviewedById: actor.user.id,
          reviewedAt: now,
          reviewNote: dto.note?.trim() || null,
        },
      });

      let problemOpened = false;
      if (row.hasProblem) {
        const text =
          row.problemText?.trim() ||
          `Problem i raportuar nga ${row.reporter.fullName} (${reportLabel.toLowerCase()})`;
        const problem = await tx.terreniProblem.create({
          data: {
            projectId,
            projectPhaseId: phase.id,
            reportId,
            text,
            openedById: row.reporterId,
          },
        });
        await audit(tx, {
          projectId,
          tableName: 'TerreniProblem',
          rowId: problem.id,
          action: 'problem.opened',
          actorId: actor.user.id,
          after: { text, reportId, phaseCode },
        });
        const reviewers = await tx.user.findMany({
          where: { ...REVIEWER_WHERE, NOT: { id: actor.user.id } },
          select: { id: true },
        });
        await this.notifications.notify(
          tx,
          reviewers.map((u) => u.id),
          {
            type: 'TERRENI_PROBLEM_OPENED',
            title: `Problem në terren: ${row.project.title}`,
            body: text.split('\n')[0].slice(0, 200),
            link: `/terreni/${projectId}/faza/${phaseCode}`,
          },
        );
        await logActivity(
          tx,
          projectId,
          actor.user.id,
          `U hap problemi nga Terreni (faza ${row.projectPhase.templatePhase.nr}): ${text.split('\n')[0].slice(0, 120)}`,
        );
        problemOpened = true;
      }

      if (row.reporterId !== actor.user.id) {
        await this.notifications.notify(tx, [row.reporterId], {
          type: 'TERRENI_REPORT_APPROVED',
          title: corrections.size
            ? `Raporti u miratua me korrigjim: ${row.project.title}`
            : `Raporti u miratua: ${row.project.title}`,
          body: `${reportLabel}${dto.note?.trim() ? ` · ${dto.note.trim()}` : ''}`,
          link: reporterLink,
        });
      }
      const after = phaseSnapshot(
        this.state.phaseOf(
          await this.state.loadWithBlueprint(tx, projectId),
          phaseCode,
        ),
      );
      await audit(tx, {
        projectId,
        tableName: 'TerreniReport',
        rowId: reportId,
        action: 'report.approved',
        actorId: actor.user.id,
        before,
        after,
      });
      await logActivity(
        tx,
        projectId,
        actor.user.id,
        `${reportLabel} u miratua${corrections.size ? ' me korrigjim' : ''}`,
      );
      return { problemOpened, already: false };
    }, TX);

    if (!outcome.already) {
      this.events.emit({
        type: 'report.reviewed',
        projectId,
        reportId,
        phaseCode,
      });
      if (dto.decision === 'APPROVED') {
        this.events.emit({ type: 'phase.updated', projectId, phaseCode });
      }
    }
    if (outcome.problemOpened) {
      this.events.emit({ type: 'problem.updated', projectId, phaseCode });
    }

    const [report, detail] = await Promise.all([
      this.findOne(reportId, actor),
      this.state.detail(this.prisma, projectId),
    ]);
    return {
      report,
      phase: detail.phases.find((p) => p.code === phaseCode) ?? null,
      progress: detail.progress,
    };
  }

  /**
   * "Mirato me korrigjim" (SPEC §5.2): what the engineer accepts of each
   * named line — between 0 and what was reported, a reason, the units kept
   * (all of them unless named). A correction equal to the report is no
   * correction.
   */
  private corrections(
    row: ReportRow,
    dto: ReviewInput,
  ): Map<number, { qty: number; units: string[]; reason: string }> {
    const result = new Map<
      number,
      { qty: number; units: string[]; reason: string }
    >();
    const seen = new Set<number>();
    for (const c of dto.corrections ?? []) {
      const line = row.lines.find((l) => l.id === c.lineId);
      if (!line) {
        throw new BadRequestException(
          `Rreshti ${c.lineId} nuk i përket këtij raporti.`,
        );
      }
      if (seen.has(c.lineId)) {
        throw new BadRequestException('Një rresht korrigjohet vetëm një herë.');
      }
      seen.add(c.lineId);
      const reported = Number(line.qtyDelta);
      if (reported <= 0) {
        throw new BadRequestException(
          'Një hap kontrolli nuk korrigjohet me sasi.',
        );
      }
      const qty = round2(Number(c.qtyAccepted));
      if (!Number.isFinite(qty) || qty < 0) {
        throw new BadRequestException(
          'Sasia e pranuar nuk mund të jetë nën zero.',
        );
      }
      if (qty > reported) {
        throw new BadRequestException(
          `Sasia e pranuar (${fmtQty(qty)}) nuk mund të jetë më e madhe se e raportuara (${fmtQty(reported)}).`,
        );
      }
      const reason = c.reason?.trim();
      if (!reason) {
        throw new BadRequestException('Shkruani arsyen e korrigjimit.');
      }
      const named = lineUnits(line);
      const asked = c.units ?? named;
      const unknown = asked.filter((u) => !named.includes(u));
      if (unknown.length) {
        throw new BadRequestException(
          `${unknown.join(', ')} nuk është në këtë rresht.`,
        );
      }
      const units = named.filter((u) => asked.includes(u));
      if (qty === reported && units.length === named.length) continue;
      result.set(c.lineId, { qty, units, reason });
    }
    return result;
  }

  /** The fields and strings of a roof project after an approval. */
  private async writeRoof(tx: Tx, projectId: number, next: RoofState) {
    const fields = await tx.terreniRoofField.findMany({
      where: { projectId },
      include: { strings: true },
    });
    for (const row of fields) {
      const f = next.fields.find((x) => x.label === row.label);
      if (
        f &&
        (f.uprofilaDone !== row.uprofilaDone ||
          f.endClamps !== row.endClamps ||
          f.midClamps !== row.midClamps ||
          f.boltsInspected !== row.boltsInspected ||
          f.roofInspected !== row.roofInspected ||
          f.clampBoltsTested !== row.clampBoltsTested)
      ) {
        await tx.terreniRoofField.update({
          where: { id: row.id },
          data: {
            uprofilaDone: f.uprofilaDone,
            endClamps: f.endClamps,
            midClamps: f.midClamps,
            boltsInspected: f.boltsInspected,
            roofInspected: f.roofInspected,
            clampBoltsTested: f.clampBoltsTested,
          },
        });
      }
      for (const sRow of row.strings) {
        const s = next.strings.find((x) => x.name === sRow.name);
        if (
          !s ||
          (s.dcLaid === sRow.dcLaid &&
            s.panelsMounted === sRow.panelsMounted &&
            s.vocMeasured === sRow.vocMeasured &&
            s.connected === sRow.connected)
        ) {
          continue;
        }
        await tx.terreniString.update({
          where: { id: sRow.id },
          data: {
            dcLaid: s.dcLaid,
            panelsMounted: s.panelsMounted,
            vocMeasured: s.vocMeasured,
            connected: s.connected,
          },
        });
      }
    }
  }

  /** Trench segments after an F6 / F7 approval. */
  private async writeSegments(
    tx: Tx,
    projectId: number,
    totals: ReturnType<typeof hartaTotals>,
    explicit: ExplicitHartaLine[],
  ) {
    const rows = await tx.terreniTrenchSegment.findMany({
      where: { projectId },
    });
    const synced = syncSegments(
      rows.map((s) => ({
        segIndex: s.segIndex,
        fromM: Number(s.fromM),
        toM: Number(s.toM),
        isOpen: s.isOpen,
        layersDone: s.layersDone,
      })),
      totals,
      explicit,
    );
    const byIndex = new Map(rows.map((r) => [r.segIndex, r]));
    for (const s of synced) {
      const row = byIndex.get(s.segIndex);
      if (
        !row ||
        (row.isOpen === s.isOpen && row.layersDone === s.layersDone)
      ) {
        continue;
      }
      await tx.terreniTrenchSegment.update({
        where: { id: row.id },
        data: { isOpen: s.isOpen, layersDone: s.layersDone },
      });
    }
  }

  // ---------- Photo files (signed links) ----------

  verifyPhotoLink(
    photoId: number,
    exp: string | undefined,
    sig: string | undefined,
  ) {
    return this.signer.verify(PHOTO_URL_PURPOSE, photoId, exp, sig);
  }

  /** GET /terreni/photos/:photoId/content — the bytes of an uploaded photo. */
  async photoContent(photoId: number) {
    const photo = await this.prisma.terreniReportPhoto.findUnique({
      where: { id: photoId },
      select: { storagePath: true, mimeType: true, size: true },
    });
    if (!photo?.storagePath) throw new NotFoundException(PHOTO_NOT_UPLOADED);
    const file = await this.storage.open(photo.storagePath);
    return {
      stream: file.stream,
      size: photo.size ?? file.size,
      mimeType: photo.mimeType ?? 'image/jpeg',
    };
  }
}
