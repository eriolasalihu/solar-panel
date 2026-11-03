import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  FieldFileKind,
  FieldPhaseKey,
  FieldPhaseStatus,
  FieldReportStatus,
  Prisma,
  StockRole,
  UserKind,
} from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../../database/prisma.service';
import {
  ProjectFilesStorage,
  StoredFile,
} from '../../integrations/storage/project-files.storage';
import { logActivity } from '../projects/projects.service';
import { StockRequestsService } from '../stock/stock-requests.service';
import { ReportFormDto } from './dto/report-form.dto';
import {
  ApproveReportDto,
  ReopenReportDto,
  ReturnReportDto,
} from './dto/review.dto';
import { FieldEventsService } from './field-events.service';
import { syncReportIssue } from './field-issue-sync';
import { FieldDraftsService } from './field-drafts.service';
import { FIELD_PHASE_BY_KEY, FieldPhaseTemplate } from './field-process';
import {
  addDays,
  isFieldStage,
  NOT_FIELD_STAGE_MESSAGE,
} from './field-progress';
import {
  fileCounts,
  needLineTexts,
  reportChanges,
  ReportSnapshot,
} from './field-report-changes';
import {
  defaultWorkDone,
  parseFileMeta,
  parseIds,
  parseJson,
  parseNeedLines,
  parsePhotoMeta,
  parseValues,
  parseZone,
  PhotoMeta,
} from './field-report-input';
import {
  FieldReportViews,
  HistoryEntry,
  NeedLine,
  reportDir,
  reportInclude,
  ReportRow,
} from './field-report-view';
import { blocksOf, FieldService, lockProject } from './field.service';

type Tx = Prisma.TransactionClient;

export const MAX_FIELD_PHOTOS = 10;
export const MAX_PROBLEM_PHOTOS = 5;
export const MAX_FIELD_FILES = 5;
export const MAX_FIELD_FILE_BYTES = 20 * 1024 * 1024;
/** Staff may file a report for an earlier day, up to this many days back. */
const STAFF_DAYS_BACK = 60;

const WORKER_LINK = '/terren/raportet';
const staffLink = (projectId: number) => `/engineer/field/${projectId}`;
const toDbDay = (value: string) => new Date(`${value}T00:00:00Z`);
const day = (d: Date) => d.toISOString().slice(0, 10);
const dmy = (d: string) => d.split('-').reverse().join('.');

export interface Actor {
  id: number;
  kind: UserKind;
}

/** The uploads of one report request (multer, already in UPLOADS_DIR/tmp). */
export interface ReportUploads {
  photos: Express.Multer.File[];
  problemPhotos: Express.Multer.File[];
  files: Express.Multer.File[];
  voice: Express.Multer.File | null;
}

/** The parsed and checked form, before it touches the database. */
interface Parsed {
  zone: unknown;
  values: unknown;
  needLines: NeedLine[] | null | undefined;
  photoMeta: unknown;
  problemPhotoMeta: unknown;
  fileMeta: unknown;
  removeIds: number[];
}

const trim = (v: string | undefined) =>
  v === undefined ? undefined : v.trim() || null;

// The daily field report (contract §2–3): the worker (or staff) sends it,
// Rroni approves or returns it with a note, a returned report is fixed and
// sent again (revision + 1). Only APPROVED reports count for progress.
@Injectable()
export class FieldReportsService {
  private readonly logger = new Logger(FieldReportsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly field: FieldService,
    private readonly views: FieldReportViews,
    private readonly storage: ProjectFilesStorage,
    private readonly notifications: NotificationsService,
    private readonly events: FieldEventsService,
    private readonly stockRequests: StockRequestsService,
    private readonly drafts: FieldDraftsService,
  ) {}

  // ---------- Reading ----------

  async findAll(filters: {
    projectId?: number;
    phase?: FieldPhaseKey;
    status?: FieldReportStatus;
    from?: string;
    to?: string;
  }) {
    const rows = await this.prisma.fieldReport.findMany({
      where: {
        projectId: filters.projectId,
        phase: filters.phase,
        status: filters.status,
        date: {
          gte: filters.from ? toDbDay(filters.from) : undefined,
          lte: filters.to ? toDbDay(filters.to) : undefined,
        },
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
      take: 300,
      include: reportInclude,
    });
    return this.views.many(rows);
  }

  /**
   * One project's reports a page at a time (GET /field/projects/:id/reports):
   * newest first, optionally one phase, one state and a search over what was done,
   * the problems, the needs, tomorrow's plan and who reported. `cursor` is
   * the last id of the page before; `nextCursor` is null on the last page.
   * `counts` are per state for the same search, for the switch above.
   */
  async findPage(filters: {
    projectId: number;
    phase?: FieldPhaseKey;
    status?: FieldReportStatus;
    q?: string;
    cursor?: number;
    limit: number;
  }) {
    const q = filters.q?.trim();
    const contains = (text: string) => ({
      contains: text,
      mode: 'insensitive' as const,
    });
    const search: Prisma.FieldReportWhereInput = q
      ? {
          OR: [
            { workDone: contains(q) },
            { problems: contains(q) },
            { needs: contains(q) },
            { planTomorrow: contains(q) },
            { submittedBy: { fullName: contains(q) } },
          ],
        }
      : {};
    const base: Prisma.FieldReportWhereInput = {
      projectId: filters.projectId,
      phase: filters.phase,
      ...search,
    };
    const [rows, byStatus] = await Promise.all([
      this.prisma.fieldReport.findMany({
        where: { ...base, status: filters.status },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
        take: filters.limit + 1,
        ...(filters.cursor ? { cursor: { id: filters.cursor }, skip: 1 } : {}),
        include: reportInclude,
      }),
      this.prisma.fieldReport.groupBy({
        by: ['status'],
        where: base,
        _count: { _all: true },
      }),
    ]);
    const page = rows.slice(0, filters.limit);
    const counts = { all: 0, SUBMITTED: 0, APPROVED: 0, RETURNED: 0 };
    for (const g of byStatus) {
      counts[g.status] = g._count._all;
      counts.all += g._count._all;
    }
    return {
      items: await this.views.many(page),
      nextCursor:
        rows.length > filters.limit
          ? (page[page.length - 1]?.id ?? null)
          : null,
      counts,
    };
  }

  async findOne(id: number) {
    return this.views.one(await this.get(this.prisma, id));
  }

  /** A field worker's own reports, newest first. */
  async findMine(userId: number, projectId?: number) {
    const rows = await this.prisma.fieldReport.findMany({
      where: { submittedById: userId, projectId },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
      take: 100,
      include: reportInclude,
    });
    return this.views.many(rows);
  }

  async findMineOne(userId: number, id: number) {
    const row = await this.get(this.prisma, id);
    // Someone else's report answers 404, the same as a missing one.
    if (row.submittedById !== userId)
      throw new NotFoundException('Raporti nuk u gjet');
    return this.views.one(row);
  }

  // ---------- Sending ----------

  /**
   * POST /field/my/reports and POST /field/reports. One open report per
   * (author, project, phase, day): sending again edits it (and resubmits a
   * RETURNED one); after APPROVED a new report starts.
   */
  async submit(
    actor: Actor,
    dto: ReportFormDto,
    uploads: ReportUploads,
    autoApprove = false,
  ) {
    if (dto.projectId === undefined)
      throw new BadRequestException('Zgjidhni projektin');
    if (dto.phase === undefined)
      throw new BadRequestException('Zgjidhni fazën');
    const projectId = dto.projectId;
    const t = FIELD_PHASE_BY_KEY[dto.phase];
    const worker = actor.kind === UserKind.FIELD_WORKER;
    await this.assertCanReport(actor, projectId, this.prisma, true);
    if (worker && t.key === FieldPhaseKey.OFFICE) {
      throw new BadRequestException(
        'Faza 0 (Puna në zyrë) plotësohet nga zyra.',
      );
    }
    const today = this.field.today();
    const date = dto.date ?? today;
    if (worker && date !== today && date !== addDays(today, -1)) {
      throw new BadRequestException(
        'Raporti mund të jetë vetëm për sot ose për dje.',
      );
    }
    if (!worker && (date > today || date < addDays(today, -STAFF_DAYS_BACK))) {
      throw new BadRequestException(
        `Data e raportit duhet të jetë sot ose deri në ${STAFF_DAYS_BACK} ditë më parë.`,
      );
    }
    const parsed = this.parseForm(dto);
    await this.assertProducts(parsed.needLines);

    return this.write(actor, uploads, autoApprove, async (tx) => {
      await this.field.ensureRows(tx, projectId);
      const existing = await tx.fieldReport.findFirst({
        where: {
          submittedById: actor.id,
          projectId,
          phase: t.key,
          date: toDbDay(date),
          status: {
            in: [FieldReportStatus.SUBMITTED, FieldReportStatus.RETURNED],
          },
        },
        orderBy: { id: 'desc' },
        include: reportInclude,
      });
      return { existing, projectId, phase: t.key, date, parsed, dto };
    });
  }

  /** PATCH /field/my/reports/:id: own, SUBMITTED or RETURNED only. */
  async edit(
    actor: Actor,
    id: number,
    dto: ReportFormDto,
    uploads: ReportUploads,
  ) {
    const parsed = this.parseForm(dto);
    // A product archived after the report was written may stay on it.
    const saved = await this.prisma.fieldReport.findUnique({
      where: { id },
      select: { needLines: true },
    });
    await this.assertProducts(
      parsed.needLines,
      ((saved?.needLines as unknown as NeedLine[] | null) ?? []).map(
        (l) => l.productId,
      ),
    );
    return this.write(actor, uploads, false, async (tx) => {
      const current = await this.get(tx, id);
      await lockProject(tx, current.projectId);
      const existing = await this.get(tx, id);
      if (existing.submittedById !== actor.id) {
        throw new NotFoundException('Raporti nuk u gjet');
      }
      if (
        (dto.projectId !== undefined && dto.projectId !== existing.projectId) ||
        (dto.phase !== undefined && dto.phase !== existing.phase) ||
        (dto.date !== undefined && dto.date !== day(existing.date))
      ) {
        throw new BadRequestException(
          'Projekti, faza dhe data e raportit nuk mund të ndryshohen.',
        );
      }
      await this.assertCanReport(actor, existing.projectId, tx);
      return {
        existing,
        projectId: existing.projectId,
        phase: existing.phase,
        date: day(existing.date),
        parsed,
        dto,
      };
    });
  }

  /**
   * The shared write: creates or updates the report, stores the uploads in
   * field/{id}/ and removes the files asked for, in one transaction; then
   * notifies and emits the live event. Files stored by a failed request are
   * deleted again; files removed by a successful one go after the commit.
   */
  private async write(
    actor: Actor,
    uploads: ReportUploads,
    autoApprove: boolean,
    load: (tx: Tx) => Promise<{
      existing: ReportRow | null;
      projectId: number;
      phase: FieldPhaseKey;
      date: string;
      parsed: Parsed;
      dto: ReportFormDto;
    }>,
  ) {
    const stored: string[] = [];
    let removedPaths: string[] = [];
    let outcome: 'NEW' | 'EDITED' | 'RESUBMITTED' = 'NEW';
    let approved = false;
    let started = false;
    try {
      const report = await this.prisma.$transaction(
        async (tx) => {
          const { existing, projectId, phase, date, parsed, dto } =
            await load(tx);
          const t = FIELD_PHASE_BY_KEY[phase];
          if (existing?.status === FieldReportStatus.APPROVED) {
            throw new ConflictException(
              'Raporti është pranuar dhe nuk mund të ndryshohet.',
            );
          }
          const phaseRow = await tx.fieldPhase.findUniqueOrThrow({
            where: { projectId_phase: { projectId, phase } },
          });
          if (phaseRow.status === FieldPhaseStatus.DONE) {
            throw new ConflictException(
              `Faza ${t.number} (${t.short}) është shënuar e kryer. Raportet e reja nuk pranohen.`,
            );
          }
          const plan = await tx.fieldPlan.findUnique({
            where: { projectId },
            select: { layout: true },
          });
          const blocks = blocksOf(plan?.layout ?? null);

          // The fields: what was sent replaces, what wasn't stays.
          const zone =
            parsed.zone !== undefined
              ? parseZone(parsed.zone, blocks)
              : ((existing?.zone as unknown) ?? null);
          const { values, progressQty } =
            parsed.values !== undefined || !existing
              ? parseValues(t, parsed.values, blocks)
              : {
                  values: existing.values as Record<string, unknown>,
                  progressQty: existing.progressQty?.toNumber() ?? null,
                };
          const total = phaseRow.total?.toNumber() ?? null;
          const workDone =
            trim(dto.workDone) ??
            (dto.workDone === undefined && existing
              ? existing.workDone
              : null) ??
            defaultWorkDone(t, progressQty, total);
          if (!workDone)
            throw new BadRequestException('Shkruani çka u krye sot.');

          // Files: the existing ones minus removed plus the new ones, within limits.
          const keep = (existing?.files ?? []).filter(
            (f) => !parsed.removeIds.includes(f.id),
          );
          const unknown = parsed.removeIds.filter(
            (rid) => !(existing?.files ?? []).some((f) => f.id === rid),
          );
          if (unknown.length) {
            throw new BadRequestException(
              `Skedari ${unknown[0]} nuk është në këtë raport`,
            );
          }
          const count = (kind: FieldFileKind) =>
            keep.filter((f) => f.kind === kind).length;
          if (
            count(FieldFileKind.PHOTO) + uploads.photos.length >
            MAX_FIELD_PHOTOS
          ) {
            throw new BadRequestException(
              `Raporti mund të ketë deri në ${MAX_FIELD_PHOTOS} foto`,
            );
          }
          if (
            count(FieldFileKind.PROBLEM_PHOTO) + uploads.problemPhotos.length >
            MAX_PROBLEM_PHOTOS
          ) {
            throw new BadRequestException(
              `Problemet mund të kenë deri në ${MAX_PROBLEM_PHOTOS} foto`,
            );
          }
          if (
            count(FieldFileKind.FILE) + uploads.files.length >
            MAX_FIELD_FILES
          ) {
            throw new BadRequestException(
              `Raporti mund të ketë deri në ${MAX_FIELD_FILES} skedarë`,
            );
          }
          const photoMeta = parsePhotoMeta(
            parsed.photoMeta,
            uploads.photos.length,
            t,
          );
          const problemMeta = parsePhotoMeta(
            parsed.problemPhotoMeta,
            uploads.problemPhotos.length,
            t,
            'problemPhotoMeta',
          );
          const fileMeta = parseFileMeta(
            parsed.fileMeta,
            uploads.files.length,
            t,
          );
          // A new voice message replaces the old one.
          const removed = (existing?.files ?? []).filter(
            (f) =>
              parsed.removeIds.includes(f.id) ||
              (uploads.voice !== null && f.kind === FieldFileKind.VOICE),
          );

          const author = await tx.user.findUniqueOrThrow({
            where: { id: actor.id },
            select: { id: true, fullName: true },
          });
          const now = new Date().toISOString();
          const fields = {
            zone:
              zone === null ? Prisma.DbNull : (zone as Prisma.InputJsonValue),
            workDone,
            progressQty,
            values: values as Prisma.InputJsonValue,
            problems: trim(dto.problems),
            needs: trim(dto.needs),
            needLines:
              parsed.needLines === undefined
                ? undefined
                : parsed.needLines === null || parsed.needLines.length === 0
                  ? Prisma.DbNull
                  : (parsed.needLines as unknown as Prisma.InputJsonValue),
            planTomorrow: trim(dto.planTomorrow),
          };

          let reportId: number;
          if (!existing) {
            const history: HistoryEntry[] = [
              {
                at: now,
                by: author,
                status: 'SUBMITTED',
                action: 'SUBMITTED',
                note: null,
                revision: 1,
              },
            ];
            if (autoApprove) {
              history.push({
                at: now,
                by: author,
                status: 'APPROVED',
                action: 'APPROVED',
                note: 'Raportuar nga stafi',
                revision: 1,
              });
            }
            const created = await tx.fieldReport.create({
              data: {
                ...fields,
                needLines: fields.needLines ?? Prisma.DbNull,
                problems: fields.problems ?? null,
                needs: fields.needs ?? null,
                planTomorrow: fields.planTomorrow ?? null,
                projectId,
                phase,
                date: toDbDay(date),
                submittedById: actor.id,
                status: autoApprove
                  ? FieldReportStatus.APPROVED
                  : FieldReportStatus.SUBMITTED,
                reviewedById: autoApprove ? actor.id : null,
                reviewedAt: autoApprove ? new Date() : null,
                history: history as unknown as Prisma.InputJsonValue,
              },
              select: { id: true },
            });
            reportId = created.id;
          } else {
            reportId = existing.id;
            const resubmit = existing.status === FieldReportStatus.RETURNED;
            outcome = resubmit ? 'RESUBMITTED' : 'EDITED';
            const revision = existing.revision + (resubmit ? 1 : 0);
            const changes = await this.changesOf(tx, t, existing, {
              workDone,
              problems:
                fields.problems === undefined
                  ? existing.problems
                  : fields.problems,
              needs: fields.needs === undefined ? existing.needs : fields.needs,
              planTomorrow:
                fields.planTomorrow === undefined
                  ? existing.planTomorrow
                  : fields.planTomorrow,
              progressQty,
              zone,
              values,
              needLines:
                parsed.needLines === undefined
                  ? ((existing.needLines as unknown as NeedLine[] | null) ?? [])
                  : (parsed.needLines ?? []),
              removed,
              uploads,
            });
            const history = [
              ...((existing.history as unknown as HistoryEntry[]) ?? []),
            ];
            // An edit that changes nothing leaves no line in the history.
            if (resubmit || autoApprove || changes.length > 0) {
              history.push({
                at: now,
                by: author,
                status: 'SUBMITTED',
                action: outcome,
                note: null,
                revision,
                ...(changes.length ? { changes } : {}),
              } satisfies HistoryEntry);
            }
            if (autoApprove) {
              history.push({
                at: now,
                by: author,
                status: 'APPROVED',
                action: 'APPROVED',
                note: 'Raportuar nga stafi',
                revision,
              });
            }
            await tx.fieldReport.update({
              where: { id: existing.id },
              data: {
                ...fields,
                status: autoApprove
                  ? FieldReportStatus.APPROVED
                  : FieldReportStatus.SUBMITTED,
                revision,
                // The review note of the returned version stays in the history.
                ...(resubmit || autoApprove
                  ? {
                      reviewNote: null,
                      reviewedById: autoApprove ? actor.id : null,
                      reviewedAt: autoApprove ? new Date() : null,
                    }
                  : {}),
                history: history as unknown as Prisma.InputJsonValue,
              },
            });
          }
          approved = autoApprove;

          if (removed.length) {
            await tx.fieldReportFile.deleteMany({
              where: { id: { in: removed.map((f) => f.id) }, reportId },
            });
          }
          const save = async (
            file: Express.Multer.File,
            kind: FieldFileKind,
            meta: Partial<PhotoMeta> & { durationSec?: number | null },
          ) => {
            const s: StoredFile = await this.storage.storeIn(
              reportDir(reportId),
              file,
              kind === FieldFileKind.VOICE
                ? 'audio'
                : kind === FieldFileKind.FILE
                  ? 'document'
                  : 'image',
            );
            stored.push(s.storagePath);
            await tx.fieldReportFile.create({
              data: {
                reportId,
                kind,
                fieldKey: meta.fieldKey ?? null,
                name: s.name,
                storagePath: s.storagePath,
                mime: s.mimeType,
                size: s.size,
                takenAt: meta.takenAt ?? null,
                lat: meta.lat ?? null,
                lng: meta.lng ?? null,
                durationSec: meta.durationSec ?? null,
              },
            });
          };
          for (const [i, f] of uploads.photos.entries())
            await save(f, FieldFileKind.PHOTO, photoMeta[i]);
          for (const [i, f] of uploads.problemPhotos.entries())
            await save(f, FieldFileKind.PROBLEM_PHOTO, {
              ...problemMeta[i],
              fieldKey: null,
            });
          for (const [i, f] of uploads.files.entries())
            await save(f, FieldFileKind.FILE, { fieldKey: fileMeta[i] });
          if (uploads.voice) {
            await save(uploads.voice, FieldFileKind.VOICE, {
              durationSec:
                dto.voiceSeconds != null ? Math.round(dto.voiceSeconds) : null,
            });
          }
          removedPaths = removed.map((f) => f.storagePath);

          // Its problems, on the project's "Problemet" tab.
          await syncReportIssue(tx, reportId);
          const row = await this.get(tx, reportId);
          if (approved) {
            started = await this.field.autoStart(
              tx,
              projectId,
              phase,
              actor.id,
            );
            await logActivity(
              tx,
              projectId,
              actor.id,
              `Raport nga terreni (${t.short}, ${dmy(date)}): ${workDone}`,
            );
          } else if (outcome !== 'EDITED') {
            await this.notifyReviewers(
              tx,
              row,
              actor.id,
              outcome === 'RESUBMITTED',
            );
          }
          return row;
        },
        { timeout: 60_000 },
      );

      for (const path of removedPaths) {
        await this.storage.remove(path).catch(() => undefined);
      }
      // The phone's server draft of this report is no longer needed.
      await this.drafts.removeKeys(actor.id, [
        `${report.projectId}:${report.phase}:${day(report.date)}`,
        `report:${report.id}`,
      ]);
      if (started)
        await this.field.syncCommercialStage(report.projectId, actor.id);
      this.events.emit({
        type: approved ? 'report.reviewed' : 'report.submitted',
        projectId: report.projectId,
        reportId: report.id,
        phase: report.phase,
      });
      if (started) {
        this.events.emit({
          type: 'phase.updated',
          projectId: report.projectId,
          phase: report.phase,
        });
      }
      return this.views.one(report);
    } catch (error) {
      // Rolled back: nothing this request stored may stay behind.
      for (const path of stored)
        await this.storage.remove(path).catch(() => undefined);
      throw error;
    }
  }

  // ---------- Review ----------

  async approve(id: number, dto: ApproveReportDto, userId: number) {
    const before = await this.get(this.prisma, id);
    const lines = (before.needLines as unknown as NeedLine[] | null) ?? [];
    const createRequests = dto.createStockRequests === true && lines.length > 0;
    if (createRequests) await this.assertProducts(lines);

    let started = false;
    const report = await this.prisma.$transaction(async (tx) => {
      await lockProject(tx, before.projectId);
      const current = await this.get(tx, id);
      if (current.status !== FieldReportStatus.SUBMITTED) {
        throw new ConflictException(
          'Raporti nuk është më në pritje të shqyrtimit.',
        );
      }
      const reviewer = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { id: true, fullName: true },
      });
      const t = FIELD_PHASE_BY_KEY[current.phase];
      await this.field.ensureRows(tx, current.projectId);
      await tx.fieldReport.update({
        where: { id },
        data: {
          status: FieldReportStatus.APPROVED,
          reviewNote: null,
          reviewedById: userId,
          reviewedAt: new Date(),
          history: [
            ...((current.history as unknown as HistoryEntry[]) ?? []),
            {
              at: new Date().toISOString(),
              by: reviewer,
              status: 'APPROVED',
              action: 'APPROVED',
              note: null,
              revision: current.revision,
            } satisfies HistoryEntry,
          ] as unknown as Prisma.InputJsonValue,
        },
      });
      started = await this.field.autoStart(
        tx,
        current.projectId,
        current.phase,
        userId,
      );
      await logActivity(
        tx,
        current.projectId,
        userId,
        `U pranua raporti nga terreni (${t.short}, ${dmy(day(current.date))}): ${current.workDone}`,
      );
      if (current.submittedById !== userId) {
        await this.notifications.notify(tx, [current.submittedById], {
          type: 'FIELD_REPORT_APPROVED',
          title: `Raporti u pranua: ${current.project.title}`,
          body: `Faza ${t.number} · ${t.short} · ${dmy(day(current.date))}`,
          link: WORKER_LINK,
        });
      }
      return this.get(tx, id);
    });

    let final = report;
    if (createRequests) {
      const t = FIELD_PHASE_BY_KEY[report.phase];
      const requests = await this.stockRequests.createMany(
        lines.map((l) => ({
          productId: l.productId,
          quantity: l.quantity,
          projectId: report.projectId,
          note: `Nga raporti i terrenit #${report.id} (${dmy(day(report.date))}, faza ${t.number} · ${t.short})`.slice(
            0,
            500,
          ),
        })),
        userId,
      );
      await this.prisma.$transaction(async (tx) => {
        await tx.fieldReport.update({
          where: { id },
          data: { stockRequestIds: requests.map((r) => r.id) },
        });
        await logActivity(
          tx,
          report.projectId,
          userId,
          `U krijuan ${requests.length} kërkesa për material nga raporti i terrenit #${report.id}`,
        );
      });
      final = await this.get(this.prisma, id);
    }

    if (started) await this.field.syncCommercialStage(report.projectId, userId);
    this.events.emit({
      type: 'report.reviewed',
      projectId: report.projectId,
      reportId: id,
      phase: report.phase,
    });
    if (started) {
      this.events.emit({
        type: 'phase.updated',
        projectId: report.projectId,
        phase: report.phase,
      });
    }
    return this.views.one(final);
  }

  async returnReport(id: number, dto: ReturnReportDto, userId: number) {
    const note = dto.note.trim();
    if (!note) throw new BadRequestException('Shkruani shënimin për ekipin.');
    const before = await this.get(this.prisma, id);
    const report = await this.prisma.$transaction(async (tx) => {
      await lockProject(tx, before.projectId);
      const current = await this.get(tx, id);
      if (current.status !== FieldReportStatus.SUBMITTED) {
        throw new ConflictException(
          'Raporti nuk është më në pritje të shqyrtimit.',
        );
      }
      const reviewer = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { id: true, fullName: true },
      });
      const t = FIELD_PHASE_BY_KEY[current.phase];
      await tx.fieldReport.update({
        where: { id },
        data: {
          status: FieldReportStatus.RETURNED,
          reviewNote: note,
          reviewedById: userId,
          reviewedAt: new Date(),
          history: [
            ...((current.history as unknown as HistoryEntry[]) ?? []),
            {
              at: new Date().toISOString(),
              by: reviewer,
              status: 'RETURNED',
              action: 'RETURNED',
              note,
              revision: current.revision,
            } satisfies HistoryEntry,
          ] as unknown as Prisma.InputJsonValue,
        },
      });
      await logActivity(
        tx,
        current.projectId,
        userId,
        `U kthye raporti nga terreni (${t.short}, ${dmy(day(current.date))}): ${note}`,
      );
      if (current.submittedById !== userId) {
        await this.notifications.notify(tx, [current.submittedById], {
          type: 'FIELD_REPORT_RETURNED',
          title: `Raporti u kthye: ${note}`.slice(0, 200),
          body: `${current.project.title} · Faza ${t.number} · ${t.short} · ${dmy(day(current.date))}`,
          link: WORKER_LINK,
        });
      }
      return this.get(tx, id);
    });
    this.events.emit({
      type: 'report.reviewed',
      projectId: report.projectId,
      reportId: id,
      phase: report.phase,
    });
    return this.views.one(report);
  }

  /**
   * POST /field/reports/:id/reopen (staff only): an APPROVED report goes back
   * to RETURNED with the reason, so the author can fix and resend it. What
   * the approval already did (stock requests, phase start) stays.
   */
  async reopen(id: number, dto: ReopenReportDto, userId: number) {
    const reason = dto.reason.trim();
    if (!reason) throw new BadRequestException('Shkruani arsyen e rihapjes.');
    const staff = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { kind: true },
    });
    if (staff?.kind !== UserKind.STAFF) {
      throw new ForbiddenException('Vetëm stafi mund ta rihapë një raport.');
    }
    const before = await this.get(this.prisma, id);
    const report = await this.prisma.$transaction(async (tx) => {
      await lockProject(tx, before.projectId);
      const current = await this.get(tx, id);
      if (current.status !== FieldReportStatus.APPROVED) {
        throw new ConflictException(
          'Vetëm një raport i pranuar mund të rihapet.',
        );
      }
      const phase = await tx.fieldPhase.findUnique({
        where: {
          projectId_phase: {
            projectId: current.projectId,
            phase: current.phase,
          },
        },
        select: { status: true },
      });
      if (phase?.status === FieldPhaseStatus.DONE) {
        throw new ConflictException(
          'Faza është mbyllur: rihapeni fazën më parë.',
        );
      }
      const reviewer = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { id: true, fullName: true },
      });
      const t = FIELD_PHASE_BY_KEY[current.phase];
      await tx.fieldReport.update({
        where: { id },
        data: {
          status: FieldReportStatus.RETURNED,
          reviewNote: reason,
          reviewedById: userId,
          reviewedAt: new Date(),
          history: [
            ...((current.history as unknown as HistoryEntry[]) ?? []),
            {
              at: new Date().toISOString(),
              by: reviewer,
              status: 'RETURNED',
              action: 'REOPENED',
              note: reason,
              revision: current.revision,
            } satisfies HistoryEntry,
          ] as unknown as Prisma.InputJsonValue,
        },
      });
      await logActivity(
        tx,
        current.projectId,
        userId,
        `U rihap raporti i pranuar nga terreni (${t.short}, ${dmy(day(current.date))}): ${reason}`,
      );
      if (current.submittedById !== userId) {
        await this.notifications.notify(tx, [current.submittedById], {
          type: 'FIELD_REPORT_RETURNED',
          title: `Raporti u rihap: ${reason}`.slice(0, 200),
          body: `${current.project.title} · Faza ${t.number} · ${t.short} · ${dmy(day(current.date))}`,
          link: WORKER_LINK,
        });
      }
      return this.get(tx, id);
    });
    this.events.emit({
      type: 'report.reviewed',
      projectId: report.projectId,
      reportId: id,
      phase: report.phase,
    });
    return this.views.one(report);
  }

  // ---------- Files ----------

  verifyFile(fileId: number, exp?: string, sig?: string) {
    return this.views.verifyFile(fileId, exp, sig);
  }

  async fileContent(fileId: number) {
    const file = await this.prisma.fieldReportFile.findUnique({
      where: { id: fileId },
      select: { storagePath: true, mime: true, name: true, kind: true },
    });
    if (!file) throw new NotFoundException('Skedari nuk u gjet');
    const { stream, size } = await this.storage.open(file.storagePath);
    return {
      stream,
      size,
      mimeType: file.mime,
      name: file.name,
      kind: file.kind,
    };
  }

  /** After deleting reports by other means (project delete, the demo): their folders. */
  async removeFolders(reportIds: number[]) {
    for (const id of reportIds) {
      await this.storage.removeDir(reportDir(id)).catch(() => undefined);
    }
  }

  // ---------- Helpers ----------

  /** The fields an edit changes (for the history), before → after. */
  private async changesOf(
    tx: Tx,
    t: FieldPhaseTemplate,
    existing: ReportRow,
    next: Omit<ReportSnapshot, 'files' | 'needLines'> & {
      needLines: NeedLine[];
      removed: { kind: FieldFileKind }[];
      uploads: ReportUploads;
    },
  ) {
    const oldLines = (existing.needLines as unknown as NeedLine[] | null) ?? [];
    const ids = [
      ...new Set([...oldLines, ...next.needLines].map((l) => l.productId)),
    ];
    const names = new Map(
      (ids.length
        ? await tx.product.findMany({
            where: { id: { in: ids } },
            select: { id: true, name: true },
          })
        : []
      ).map((p) => [p.id, p.name]),
    );
    const removed = fileCounts(next.removed);
    const added = {
      PHOTO: next.uploads.photos.length,
      PROBLEM_PHOTO: next.uploads.problemPhotos.length,
      FILE: next.uploads.files.length,
      VOICE: next.uploads.voice ? 1 : 0,
    };
    const before = fileCounts(existing.files);
    const after = { ...before };
    for (const kind of Object.keys(after) as FieldFileKind[])
      after[kind] += added[kind] - removed[kind];
    return reportChanges(
      t,
      {
        workDone: existing.workDone,
        problems: existing.problems,
        needs: existing.needs,
        planTomorrow: existing.planTomorrow,
        progressQty: existing.progressQty?.toNumber() ?? null,
        zone: existing.zone,
        values: (existing.values as Record<string, unknown> | null) ?? {},
        needLines: needLineTexts(oldLines, names),
        files: before,
      },
      {
        workDone: next.workDone,
        problems: next.problems,
        needs: next.needs,
        planTomorrow: next.planTomorrow,
        progressQty: next.progressQty,
        zone: next.zone,
        values: next.values,
        needLines: needLineTexts(next.needLines, names),
        files: after,
      },
      {
        PHOTO: { added: added.PHOTO, removed: removed.PHOTO },
        PROBLEM_PHOTO: {
          added: added.PROBLEM_PHOTO,
          removed: removed.PROBLEM_PHOTO,
        },
        FILE: { added: added.FILE, removed: removed.FILE },
        VOICE: { added: added.VOICE, removed: removed.VOICE },
      },
    );
  }

  private parseForm(dto: ReportFormDto): Parsed {
    return {
      zone: parseJson('zone', dto.zone),
      values: parseJson('values', dto.values),
      needLines:
        dto.needLines === undefined
          ? undefined
          : parseNeedLines(parseJson('needLines', dto.needLines) ?? null),
      photoMeta: parseJson('photoMeta', dto.photoMeta),
      problemPhotoMeta: parseJson('problemPhotoMeta', dto.problemPhotoMeta),
      fileMeta: parseJson('fileMeta', dto.fileMeta),
      removeIds: parseIds(parseJson('removeFileIds', dto.removeFileIds)),
    };
  }

  /**
   * Every needed product must exist and not be archived (no longer
   * stocked, so nobody would send it). `keep`: ids already on the report,
   * allowed even if archived since, so an older report can still be edited.
   */
  private async assertProducts(
    lines: NeedLine[] | null | undefined,
    keep: number[] = [],
  ) {
    if (!lines?.length) return;
    const ids = lines.map((l) => l.productId);
    const found = await this.prisma.product.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, archivedAt: true },
    });
    const missing = ids.find((pid) => !found.some((p) => p.id === pid));
    if (missing !== undefined) {
      throw new BadRequestException(`Produkti ${missing} nuk ekziston`);
    }
    const archived = found.find(
      (p) => p.archivedAt !== null && !keep.includes(p.id),
    );
    if (archived) {
      throw new BadRequestException(
        `${archived.name} është arkivuar dhe nuk mund të kërkohet.`,
      );
    }
  }

  /** Field workers report only on the projects they are assigned to. */
  /** `isNew`: a new report also needs the project in a field stage. */
  private async assertCanReport(
    actor: Actor,
    projectId: number,
    db: Tx = this.prisma,
    isNew = false,
  ) {
    const project = await db.project.findUnique({
      where: { id: projectId },
      select: { id: true, stage: true },
    });
    if (!project)
      throw new NotFoundException(`Projekti ${projectId} nuk u gjet`);
    if (isNew && !isFieldStage(project.stage)) {
      throw new BadRequestException(NOT_FIELD_STAGE_MESSAGE);
    }
    if (actor.kind !== UserKind.FIELD_WORKER) return;
    const assigned = await db.fieldAssignment.findUnique({
      where: { userId_projectId: { userId: actor.id, projectId } },
      select: { id: true },
    });
    if (!assigned)
      throw new ForbiddenException('Nuk jeni caktuar në këtë projekt.');
  }

  private async get(db: Tx, id: number) {
    const row = await db.fieldReport.findUnique({
      where: { id },
      include: reportInclude,
    });
    if (!row) throw new NotFoundException('Raporti nuk u gjet');
    return row;
  }

  /**
   * Who reviews: stock ADMINs, the project manager's login, and whoever
   * already reviewed reports of this project (Rroni) — never the author.
   */
  async reviewerIds(db: Tx, projectId: number, exceptUserId: number) {
    const [admins, project, reviewers] = await Promise.all([
      db.user.findMany({
        where: {
          kind: UserKind.STAFF,
          active: true,
          stockRole: StockRole.ADMIN,
        },
        select: { id: true },
      }),
      db.project.findUnique({
        where: { id: projectId },
        select: {
          manager: {
            select: {
              user: { select: { id: true, kind: true, active: true } },
            },
          },
        },
      }),
      db.fieldReport.findMany({
        where: {
          projectId,
          reviewedById: { not: null },
          reviewedBy: { kind: UserKind.STAFF, active: true },
        },
        select: { reviewedById: true },
        distinct: ['reviewedById'],
      }),
    ]);
    const ids = new Set(admins.map((u) => u.id));
    const manager = project?.manager?.user;
    if (manager && manager.kind === UserKind.STAFF && manager.active)
      ids.add(manager.id);
    for (const r of reviewers) if (r.reviewedById) ids.add(r.reviewedById);
    ids.delete(exceptUserId);
    return [...ids];
  }

  private async notifyReviewers(
    tx: Tx,
    row: ReportRow,
    actorId: number,
    again: boolean,
  ) {
    const t: FieldPhaseTemplate = FIELD_PHASE_BY_KEY[row.phase];
    await this.notifications.notify(
      tx,
      await this.reviewerIds(tx, row.projectId, actorId),
      {
        type: 'FIELD_REPORT_SUBMITTED',
        title:
          `${row.submittedBy.fullName} ${again ? 'ridërgoi' : 'dërgoi'} raportin: ${row.project.title}`.slice(
            0,
            200,
          ),
        body: `Faza ${t.number} · ${t.short} · ${row.workDone}`.slice(0, 500),
        link: staffLink(row.projectId),
      },
    );
  }
}
