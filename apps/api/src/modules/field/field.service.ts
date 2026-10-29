import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { assertConfirmed } from '../../common/confirm';
import {
  FieldFileKind,
  FieldPhaseKey,
  FieldPhaseStatus,
  FieldReportStatus,
  IssueStatus,
  Prisma,
  ProjectStage,
  UserKind,
} from '@prisma/client';
import { STAGE_BY_KEY } from '../../common/phases';
import { catchUpFieldPhases } from './field-catch-up';
import { syncChecklistFromField } from './field-checklist-sync';
import { PrismaService } from '../../database/prisma.service';
import { logActivity, ProjectsService } from '../projects/projects.service';
import {
  ProductImagesService,
  productImageSelect,
} from '../stock/product-images.service';
import { SavePlanDto, TickDto, UpdatePhaseDto } from './dto/plan.dto';
import { FieldEventsService } from './field-events.service';
import {
  FIELD_PHASE_BY_KEY,
  FIELD_PROCESS,
  FieldPhaseTemplate,
  REPORT_DEADLINE_HOUR,
} from './field-process';
import {
  addDays,
  ApprovedQty,
  currentPhase,
  isWorkingDay,
  kosovoDay,
  kosovoMinutes,
  LayoutBlock,
  lateWarning,
  layoutTotals,
  PhaseProgress,
  phaseProgress,
  projectFieldPct,
  projectForecast,
  syncStageFor,
  FIELD_STAGES,
  isFieldStage,
  NOT_FIELD_STAGE_MESSAGE,
} from './field-progress';
import { FieldReportViews, reportInclude } from './field-report-view';

type Tx = Prisma.TransactionClient;

const person = { select: { id: true, fullName: true } };
const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
const toDbDay = (value: string) => new Date(`${value}T00:00:00Z`);
const dec = (d: Prisma.Decimal | null) => (d === null ? null : d.toNumber());

const phaseInclude = {
  doneBy: person,
} satisfies Prisma.FieldPhaseInclude;
type PhaseRow = Prisma.FieldPhaseGetPayload<{ include: typeof phaseInclude }>;

/** One phase of one project, computed. */
interface PhaseState {
  t: FieldPhaseTemplate;
  row: PhaseRow | null;
  status: FieldPhaseStatus;
  progress: PhaseProgress;
  subphasesDone: number;
  checksDone: number;
}

interface ProjectState {
  phases: PhaseState[];
  fieldPct: number;
  current: PhaseState | null;
  plannedEnd: string | null;
  forecastEnd: string | null;
  late: boolean;
  lateDays: number;
}

/** "3 · Shtyllat" for the late warning. */
const phaseName = (t: FieldPhaseTemplate) => `${t.number} · ${t.short}`;

const LAYOUT_PHASES = ['PILES', 'STRUCTURE', 'PANELS'] as const;

/**
 * Transaction-scoped lock on one project's field data (plan, phases,
 * reports): concurrent writers for the same project queue up here.
 */
export const lockProject = (db: Tx, projectId: number) =>
  db.$queryRaw`SELECT pg_advisory_xact_lock(4201, ${projectId}::int)::text`;

export const blocksOf = (layout: Prisma.JsonValue | null): LayoutBlock[] => {
  const blocks = (layout as { blocks?: unknown } | null)?.blocks;
  return Array.isArray(blocks) ? (blocks as LayoutBlock[]) : [];
};

// Field execution: the plan, the 10 phases with their sub-phases and checks,
// progress and forecasts, and the one-way sync to the commercial stage.
// Reports live in FieldReportsService.
@Injectable()
export class FieldService {
  private readonly logger = new Logger(FieldService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
    private readonly events: FieldEventsService,
    private readonly views: FieldReportViews,
    private readonly images: ProductImagesService,
  ) {}

  today() {
    return kosovoDay(new Date());
  }

  // ---------- Rows ----------

  /**
   * The plan and the 10 phase rows with every sub-phase and check row.
   * Idempotent: a second call only adds what is missing.
   */
  async ensureRows(db: Tx, projectId: number) {
    const project = await db.project.findUnique({
      where: { id: projectId },
      select: { id: true, contractorId: true },
    });
    if (!project)
      throw new NotFoundException(`Projekti ${projectId} nuk u gjet`);
    // One writer per project's field data until this transaction ends.
    await lockProject(db, projectId);
    await db.fieldPlan.upsert({
      where: { projectId },
      create: { projectId, contractorId: project.contractorId },
      update: {},
    });
    await db.fieldPhase.createMany({
      data: FIELD_PROCESS.map((p) => ({ projectId, phase: p.key })),
      skipDuplicates: true,
    });
    await db.fieldSubphase.createMany({
      data: FIELD_PROCESS.flatMap((p) =>
        p.subphases.map((s) => ({ projectId, phase: p.key, code: s.code })),
      ),
      skipDuplicates: true,
    });
    await db.fieldCheck.createMany({
      data: FIELD_PROCESS.flatMap((p) =>
        p.checks.map((_, index) => ({ projectId, phase: p.key, index })),
      ),
      skipDuplicates: true,
    });
  }

  /**
   * The first plan of a project already at "Kyçja" or "Testimi &
   * dorëzimi", after asking: `closeDone` marks the field phases behind
   * that stage done (the work happened before the app followed it); false
   * starts from phase 0. Nothing closes by itself from a click on a phase.
   */
  async startPlan(projectId: number, closeDone: boolean, userId: number) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { stage: true },
    });
    if (!project)
      throw new NotFoundException(`Projekti ${projectId} nuk u gjet`);
    if (!isFieldStage(project.stage)) {
      throw new BadRequestException(NOT_FIELD_STAGE_MESSAGE);
    }
    await this.prisma.$transaction(async (tx) => {
      if (await tx.fieldPlan.count({ where: { projectId } })) {
        throw new ConflictException('Projekti e ka tashmë planin e terrenit');
      }
      await this.ensureRows(tx, projectId);
      if (closeDone) {
        await catchUpFieldPhases(tx, projectId, project.stage, userId);
      } else {
        await logActivity(
          tx,
          projectId,
          userId,
          'Puna në terren ndiqet nga faza 0',
        );
      }
    });
    this.events.emit({ type: 'plan.updated', projectId });
    return this.detail(projectId);
  }

  /** PILES / STRUCTURE / PANELS totals from the layout, unless typed by hand. */
  private async applyLayoutTotals(
    db: Tx,
    projectId: number,
    blocks: LayoutBlock[],
  ) {
    const totals = layoutTotals(blocks);
    for (const key of LAYOUT_PHASES) {
      await db.fieldPhase.updateMany({
        where: { projectId, phase: key, totalManual: false },
        data: { total: totals[key] },
      });
    }
  }

  // ---------- Reading ----------

  /** The computed state of each project's 10 phases. */
  private async states(projectIds: number[], today: string) {
    const [phaseRows, subDone, checkDone, approved] = projectIds.length
      ? await Promise.all([
          this.prisma.fieldPhase.findMany({
            where: { projectId: { in: projectIds } },
            include: phaseInclude,
          }),
          this.prisma.fieldSubphase.groupBy({
            by: ['projectId', 'phase'],
            where: { projectId: { in: projectIds }, done: true },
            _count: { _all: true },
          }),
          this.prisma.fieldCheck.groupBy({
            by: ['projectId', 'phase'],
            where: { projectId: { in: projectIds }, done: true },
            _count: { _all: true },
          }),
          this.prisma.fieldReport.findMany({
            where: {
              projectId: { in: projectIds },
              status: FieldReportStatus.APPROVED,
              progressQty: { not: null },
            },
            select: {
              projectId: true,
              phase: true,
              date: true,
              progressQty: true,
            },
          }),
        ])
      : [[], [], [], []];

    const key = (projectId: number, phase: string) => `${projectId}:${phase}`;
    const rowBy = new Map(phaseRows.map((r) => [key(r.projectId, r.phase), r]));
    const subBy = new Map(
      subDone.map((c) => [key(c.projectId, c.phase), c._count._all]),
    );
    const checkBy = new Map(
      checkDone.map((c) => [key(c.projectId, c.phase), c._count._all]),
    );
    const approvedBy = new Map<string, ApprovedQty[]>();
    for (const r of approved) {
      const k = key(r.projectId, r.phase);
      if (!approvedBy.has(k)) approvedBy.set(k, []);
      approvedBy.get(k)!.push({ date: day(r.date)!, qty: dec(r.progressQty)! });
    }

    const result = new Map<number, ProjectState>();
    for (const projectId of projectIds) {
      const phases: PhaseState[] = FIELD_PROCESS.map((t) => {
        const k = key(projectId, t.key);
        const row = rowBy.get(k) ?? null;
        const status = row?.status ?? FieldPhaseStatus.NOT_STARTED;
        const subphasesDone = subBy.get(k) ?? 0;
        const checksDone = checkBy.get(k) ?? 0;
        const progress = phaseProgress(
          {
            status,
            unit: t.progress.unit,
            total: dec(row?.total ?? null),
            approved: approvedBy.get(k) ?? [],
            subphasesDone,
            subphasesTotal: t.subphases.length,
            checksDone,
            checksTotal: t.checks.length,
            plannedEnd: day(row?.plannedEnd ?? null),
          },
          today,
        );
        return { t, row, status, progress, subphasesDone, checksDone };
      });
      const handover = phases.find((p) => p.t.key === FieldPhaseKey.HANDOVER)!;
      const plannedEnd = day(handover.row?.plannedEnd ?? null);
      const current = currentPhase(
        phases.map((p) => ({ number: p.t.number, status: p.status, p })),
      );
      result.set(projectId, {
        phases,
        fieldPct: projectFieldPct(phases.map((p) => p.progress.pct)),
        current: current?.p ?? null,
        plannedEnd,
        ...projectForecast(
          plannedEnd,
          phases.map((p) => p.progress),
        ),
      });
    }
    return result;
  }

  /** Projects (of these) with field work going on but no report today. */
  async missingToday(projectIds: number[], today = this.today()) {
    if (projectIds.length === 0 || !isWorkingDay(today))
      return new Set<number>();
    const [active, assigned, reported] = await Promise.all([
      this.prisma.fieldPhase.findMany({
        where: {
          projectId: { in: projectIds },
          status: FieldPhaseStatus.IN_PROGRESS,
          phase: { not: FieldPhaseKey.OFFICE },
        },
        select: { projectId: true },
        distinct: ['projectId'],
      }),
      this.prisma.fieldAssignment.findMany({
        where: {
          projectId: { in: projectIds },
          user: { kind: UserKind.FIELD_WORKER, active: true },
        },
        select: { projectId: true },
        distinct: ['projectId'],
      }),
      this.prisma.fieldReport.findMany({
        where: { projectId: { in: projectIds }, date: toDbDay(today) },
        select: { projectId: true },
        distinct: ['projectId'],
      }),
    ]);
    const has = (rows: { projectId: number }[]) =>
      new Set(rows.map((r) => r.projectId));
    const assignedSet = has(assigned);
    const reportedSet = has(reported);
    return new Set(
      active
        .map((r) => r.projectId)
        .filter((id) => assignedSet.has(id) && !reportedSet.has(id)),
    );
  }

  private async summaries(projectIds: number[]) {
    const today = this.today();
    const weekAgo = addDays(today, -7);
    const [projects, plans, states, last, problems, photos, pending] =
      await Promise.all([
        this.prisma.project.findMany({
          where: { id: { in: projectIds } },
          select: {
            id: true,
            title: true,
            code: true,
            location: true,
            stage: true,
            contractor: { select: { id: true, name: true } },
            _count: {
              select: { issues: { where: { status: IssueStatus.OPEN } } },
            },
          },
        }),
        this.prisma.fieldPlan.findMany({
          where: { projectId: { in: projectIds } },
          include: { contractor: { select: { id: true, name: true } } },
        }),
        this.states(projectIds, today),
        this.prisma.fieldReport.groupBy({
          by: ['projectId'],
          where: { projectId: { in: projectIds } },
          _max: { createdAt: true },
        }),
        this.prisma.fieldReport.groupBy({
          by: ['projectId'],
          where: {
            projectId: { in: projectIds },
            date: { gte: toDbDay(weekAgo) },
            problems: { not: null },
          },
          _count: { _all: true },
        }),
        this.prisma.fieldReportFile.findMany({
          where: {
            kind: FieldFileKind.PHOTO,
            report: { projectId: { in: projectIds }, date: toDbDay(today) },
          },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: Math.min(600, 6 * projectIds.length),
          select: {
            id: true,
            reportId: true,
            report: { select: { projectId: true } },
          },
        }),
        this.prisma.fieldReport.groupBy({
          by: ['projectId'],
          where: {
            projectId: { in: projectIds },
            status: FieldReportStatus.SUBMITTED,
          },
          _count: { _all: true },
        }),
      ]);
    const missing = await this.missingToday(projectIds, today);
    const planBy = new Map(plans.map((p) => [p.projectId, p]));
    const lastBy = new Map(last.map((l) => [l.projectId, l._max.createdAt]));
    const problemsBy = new Map(
      problems.map((p) => [p.projectId, p._count._all]),
    );
    const pendingBy = new Map(pending.map((p) => [p.projectId, p._count._all]));
    const photosBy = new Map<number, { url: string; reportId: number }[]>();
    for (const f of photos) {
      const list = photosBy.get(f.report.projectId) ?? [];
      if (list.length < 6)
        list.push({ url: this.views.fileUrl(f.id), reportId: f.reportId });
      photosBy.set(f.report.projectId, list);
    }

    const byId = new Map(projects.map((p) => [p.id, p]));
    return projectIds
      .filter((id) => byId.has(id))
      .map((id) => {
        const p = byId.get(id)!;
        const s = states.get(id)!;
        const plan = planBy.get(id) ?? null;
        return {
          projectId: id,
          title: p.title,
          code: p.code,
          location: p.location,
          stage: p.stage,
          hasPlan: plan !== null,
          contractor: plan ? plan.contractor : p.contractor,
          currentPhase: s.current?.t.key ?? null,
          phasesInProgress: s.phases
            .filter((ph) => ph.status === FieldPhaseStatus.IN_PROGRESS)
            .map((ph) => ph.t.key),
          fieldPct: s.fieldPct,
          phases: s.phases.map((ph) => ({
            phase: ph.t.key,
            number: ph.t.number,
            status: ph.status,
            pct: ph.progress.pct,
            done: ph.progress.done,
            total: ph.progress.total,
            unit: ph.t.progress.unit,
            late: ph.progress.late,
          })),
          openProblems: (problemsBy.get(id) ?? 0) + p._count.issues,
          pendingReviewCount: pendingBy.get(id) ?? 0,
          reportMissingToday: missing.has(id),
          lastReportAt: lastBy.get(id) ?? null,
          todayPhotos: photosBy.get(id) ?? [],
          plannedEnd: s.plannedEnd,
          forecastEnd: s.forecastEnd,
          late: s.late,
          lateDays: s.lateDays,
        };
      });
  }

  /**
   * "Fazat e Projektit": the projects from "Materiali" to "Testimi &
   * dorëzimi", and finished ones ("Garancia") that had field work. Those
   * with a field plan first (active ones by current phase, late ones on
   * top); those without one ("Pa plan") after, furthest along first.
   */
  async overview() {
    // Projects in a field stage, and those at "Garancia" that had field work.
    const listed = await this.prisma.project.findMany({
      where: {
        OR: [
          { stage: { in: FIELD_STAGES as ProjectStage[] } },
          { stage: ProjectStage.WARRANTY, fieldPlan: { isNot: null } },
        ],
      },
      select: { id: true },
    });
    const items = await this.summaries(listed.map((p) => p.id));
    items.sort(
      (a, b) =>
        Number(!a.hasPlan) - Number(!b.hasPlan) ||
        (a.hasPlan
          ? Number(a.currentPhase === null) - Number(b.currentPhase === null) ||
            Number(b.late) - Number(a.late)
          : STAGE_BY_KEY[b.stage].number - STAGE_BY_KEY[a.stage].number) ||
        a.title.localeCompare(b.title, 'sq'),
    );
    const now = new Date();
    return {
      projects: items,
      pendingReviewCount: await this.prisma.fieldReport.count({
        where: { status: FieldReportStatus.SUBMITTED },
      }),
      missingReportsToday: items
        .filter((i) => i.reportMissingToday)
        .map((i) => ({ projectId: i.projectId, title: i.title })),
      reportDeadline: `${REPORT_DEADLINE_HOUR}:00`,
      deadlinePassed: kosovoMinutes(now) >= REPORT_DEADLINE_HOUR * 60,
      today: this.today(),
    };
  }

  async detail(projectId: number) {
    const [summary] = await this.summaries([projectId]);
    if (!summary)
      throw new NotFoundException(`Projekti ${projectId} nuk u gjet`);
    const today = this.today();
    const [state, plan, subphases, checks, assignments, reports] =
      await Promise.all([
        this.states([projectId], today).then((m) => m.get(projectId)!),
        this.prisma.fieldPlan.findUnique({
          where: { projectId },
          include: { contractor: { select: { id: true, name: true } } },
        }),
        this.prisma.fieldSubphase.findMany({
          where: { projectId },
          include: { doneBy: person },
        }),
        this.prisma.fieldCheck.findMany({
          where: { projectId },
          include: { doneBy: person },
        }),
        this.prisma.fieldAssignment.findMany({
          where: { projectId, user: { kind: UserKind.FIELD_WORKER } },
          orderBy: { createdAt: 'asc' },
          select: {
            user: {
              select: {
                id: true,
                fullName: true,
                phone: true,
                active: true,
                contractor: { select: { id: true, name: true } },
              },
            },
          },
        }),
        this.prisma.fieldReport.findMany({
          where: { projectId },
          orderBy: [{ date: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
          take: 20,
          include: reportInclude,
        }),
      ]);
    const subBy = new Map(subphases.map((s) => [s.code, s]));
    const checkBy = new Map(checks.map((c) => [`${c.phase}:${c.index}`, c]));
    const blocks = blocksOf(plan?.layout ?? null);

    return {
      ...summary,
      plan: plan
        ? {
            id: plan.id,
            contractor: plan.contractor,
            layout: { blocks },
            siteLat: dec(plan.siteLat),
            siteLng: dec(plan.siteLng),
            panelLengthM: dec(plan.panelLengthM),
            tiltDeg: dec(plan.tiltDeg),
            layoutTotals: layoutTotals(blocks),
            updatedAt: plan.updatedAt,
          }
        : null,
      phases: state.phases.map((ph) => ({
        phase: ph.t.key,
        number: ph.t.number,
        title: ph.t.title,
        short: ph.t.short,
        critical: ph.t.critical,
        status: ph.status,
        plannedStart: day(ph.row?.plannedStart ?? null),
        plannedEnd: day(ph.row?.plannedEnd ?? null),
        startedAt: ph.row?.startedAt ?? null,
        doneAt: ph.row?.doneAt ?? null,
        doneBy: ph.row?.doneBy ?? null,
        doneReason: ph.row?.doneReason ?? null,
        pct: ph.progress.pct,
        done: ph.progress.done,
        total: ph.progress.total,
        totalManual: ph.row?.totalManual ?? false,
        unit: ph.t.progress.unit,
        dailyRate: ph.progress.dailyRate,
        daysLeft: ph.progress.daysLeft,
        forecastEnd: ph.progress.forecastEnd,
        late: ph.progress.late,
        lateDays: ph.progress.lateDays,
        warning: lateWarning(phaseName(ph.t), ph.progress),
        subphasesDone: ph.subphasesDone,
        checksDone: ph.checksDone,
        subphases: ph.t.subphases.map((s) => {
          const row = subBy.get(s.code);
          return {
            code: s.code,
            title: s.title,
            description: s.description,
            done: row?.done ?? false,
            doneAt: row?.doneAt ?? null,
            doneBy: row?.doneBy ?? null,
            note: row?.note ?? null,
          };
        }),
        checks: ph.t.checks.map((label, index) => {
          const row = checkBy.get(`${ph.t.key}:${index}`);
          return {
            index,
            label,
            done: row?.done ?? false,
            doneAt: row?.doneAt ?? null,
            doneBy: row?.doneBy ?? null,
            note: row?.note ?? null,
          };
        }),
      })),
      workers: assignments.map((a) => a.user),
      recentReports: await this.views.many(reports),
    };
  }

  // ---------- The field worker's app ----------

  /** GET /field/my/projects: the projects the worker is assigned to. */
  async workerProjects(userId: number) {
    const assignments = await this.prisma.fieldAssignment.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: { projectId: true },
    });
    const ids = assignments.map((a) => a.projectId);
    if (ids.length === 0) return [];
    const today = this.today();
    const [summaries, plans, todays] = await Promise.all([
      this.summaries(ids),
      this.prisma.fieldPlan.findMany({
        where: { projectId: { in: ids } },
        select: { projectId: true, layout: true },
      }),
      this.prisma.fieldReport.findMany({
        where: {
          submittedById: userId,
          projectId: { in: ids },
          date: toDbDay(today),
        },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          projectId: true,
          phase: true,
          status: true,
          reviewNote: true,
        },
      }),
    ]);
    const layoutBy = new Map(
      plans.map((p) => [p.projectId, blocksOf(p.layout)]),
    );
    return summaries.map((s) => {
      const mine = todays
        .filter((r) => r.projectId === s.projectId)
        .map(({ id, phase, status, reviewNote }) => ({
          id,
          phase,
          status,
          reviewNote,
        }));
      return {
        projectId: s.projectId,
        title: s.title,
        code: s.code,
        location: s.location,
        contractor: s.contractor,
        currentPhase: s.currentPhase,
        phasesInProgress: s.phasesInProgress,
        todayReport: mine[0] ?? null,
        todayReports: mine,
        reportMissingToday: s.reportMissingToday,
        layoutBlocks: layoutBy.get(s.projectId) ?? [],
        phases: s.phases,
        fieldPct: s.fieldPct,
        today,
      };
    });
  }

  /**
   * GET /field/my/products: the catalogue for "Çka nevojitet" (no prices).
   * Archived products are left out: they are no longer stocked.
   */
  async products() {
    const rows = await this.prisma.product.findMany({
      where: { archivedAt: null },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        sku: true,
        unit: true,
        category: true,
        ...productImageSelect,
      },
    });
    return rows.map((p) => this.images.view(p));
  }

  // ---------- Plan ----------

  async savePlan(projectId: number, dto: SavePlanDto, userId: number) {
    // A first plan only once the project has reached the field stages.
    const [project, hasPlan] = await Promise.all([
      this.prisma.project.findUnique({
        where: { id: projectId },
        select: { stage: true },
      }),
      this.prisma.fieldPlan.count({ where: { projectId } }),
    ]);
    if (project && !hasPlan && !isFieldStage(project.stage)) {
      throw new BadRequestException(NOT_FIELD_STAGE_MESSAGE);
    }
    if (dto.contractorId != null) {
      const contractor = await this.prisma.contractor.findUnique({
        where: { id: dto.contractorId },
        select: { id: true },
      });
      if (!contractor) {
        throw new BadRequestException(
          `Kontraktori ${dto.contractorId} nuk ekziston`,
        );
      }
    }
    const workerIds = dto.workerIds ? [...new Set(dto.workerIds)] : undefined;
    if (workerIds?.length) {
      const workers = await this.prisma.user.count({
        where: { id: { in: workerIds }, kind: UserKind.FIELD_WORKER },
      });
      if (workers !== workerIds.length) {
        throw new BadRequestException('Një nga punëtorët nuk ekziston');
      }
    }
    const blocks = dto.layout?.blocks.map((b) => ({
      name: b.name.trim(),
      rows: b.rows,
      tablesPerRow: b.tablesPerRow ?? null,
      postsPerTable: b.postsPerTable ?? null,
      panelsPerRow: b.panelsPerRow ?? null,
    }));
    if (blocks) {
      const names = blocks.map((b) => b.name.toLowerCase());
      if (new Set(names).size !== names.length) {
        throw new BadRequestException(
          'Emrat e blloqeve duhet të jenë të ndryshëm',
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await this.ensureRows(tx, projectId);
      const plan = await tx.fieldPlan.update({
        where: { projectId },
        data: {
          contractorId: dto.contractorId,
          layout: blocks ? ({ blocks } as Prisma.InputJsonValue) : undefined,
          siteLat: dto.siteLat,
          siteLng: dto.siteLng,
          panelLengthM: dto.panelLengthM,
          tiltDeg: dto.tiltDeg,
        },
      });
      await this.applyLayoutTotals(tx, projectId, blocksOf(plan.layout));
      if (workerIds) {
        await tx.fieldAssignment.deleteMany({
          where: {
            projectId,
            userId: { notIn: workerIds },
            user: { kind: UserKind.FIELD_WORKER },
          },
        });
        await tx.fieldAssignment.createMany({
          data: workerIds.map((id) => ({ userId: id, projectId })),
          skipDuplicates: true,
        });
      }
      await logActivity(
        tx,
        projectId,
        userId,
        'U përditësua plani i punës në terren',
      );
    });
    this.events.emit({ type: 'plan.updated', projectId });
    return this.detail(projectId);
  }

  // ---------- Phases, sub-phases, checks ----------

  async updatePhase(
    projectId: number,
    phase: FieldPhaseKey,
    dto: UpdatePhaseDto,
    userId: number,
  ) {
    const t = FIELD_PHASE_BY_KEY[phase];
    if (dto.done === true) assertConfirmed(dto.confirm);
    if (dto.done && dto.status) {
      throw new BadRequestException(
        'Zgjidhni ose fillimin ose përfundimin e fazës',
      );
    }
    const reason = dto.reason?.trim() ?? '';
    let statusChanged = false;

    await this.prisma.$transaction(async (tx) => {
      await this.ensureRows(tx, projectId);
      const row = await tx.fieldPhase.findUniqueOrThrow({
        where: { projectId_phase: { projectId, phase } },
      });
      const data: Prisma.FieldPhaseUncheckedUpdateInput = {};
      const log: string[] = [];

      if (dto.plannedStart !== undefined)
        data.plannedStart = dto.plannedStart ? toDbDay(dto.plannedStart) : null;
      if (dto.plannedEnd !== undefined)
        data.plannedEnd = dto.plannedEnd ? toDbDay(dto.plannedEnd) : null;
      const start =
        dto.plannedStart !== undefined
          ? dto.plannedStart
          : day(row.plannedStart);
      const end =
        dto.plannedEnd !== undefined ? dto.plannedEnd : day(row.plannedEnd);
      if (start && end && start > end) {
        throw new BadRequestException(
          'Fillimi i planifikuar duhet të jetë para përfundimit',
        );
      }
      if (dto.plannedStart !== undefined || dto.plannedEnd !== undefined) {
        log.push(
          `Afatet e fazës ${t.number} (${t.short}): ${start ?? '—'} → ${end ?? '—'}`,
        );
      }

      if (dto.total !== undefined) {
        if (t.progress.unit === null) {
          throw new BadRequestException(
            `Faza ${t.number} matet me nënfaza dhe kontrolle, jo me sasi`,
          );
        }
        if (dto.total === null) {
          const plan = await tx.fieldPlan.findUniqueOrThrow({
            where: { projectId },
          });
          const totals = layoutTotals(blocksOf(plan.layout));
          data.total = (LAYOUT_PHASES as readonly string[]).includes(phase)
            ? totals[phase as (typeof LAYOUT_PHASES)[number]]
            : null;
          data.totalManual = false;
        } else {
          data.total = dto.total;
          data.totalManual = true;
          log.push(
            `Gjithsej për fazën ${t.number} (${t.short}): ${dto.total} ${t.progress.unit}`,
          );
        }
      }

      if (dto.status === 'IN_PROGRESS') {
        if (row.status === FieldPhaseStatus.IN_PROGRESS) {
          throw new ConflictException(`Faza ${t.number} është tashmë në punë`);
        }
        data.status = FieldPhaseStatus.IN_PROGRESS;
        data.startedAt = row.startedAt ?? new Date();
        data.doneAt = null;
        data.doneById = null;
        data.doneReason = null;
        log.push(
          row.status === FieldPhaseStatus.DONE
            ? `Faza ${t.number} (${t.title}) u rihap`
            : `Filloi faza ${t.number} (${t.title})`,
        );
        statusChanged = true;
      }

      if (dto.done) {
        if (row.status === FieldPhaseStatus.DONE) {
          throw new ConflictException(
            `Faza ${t.number} është shënuar tashmë e kryer`,
          );
        }
        const [checksDone, subsDone] = await Promise.all([
          tx.fieldCheck.count({ where: { projectId, phase, done: true } }),
          tx.fieldSubphase.count({ where: { projectId, phase, done: true } }),
        ]);
        if (checksDone < t.checks.length) {
          throw new ConflictException(
            `Kontrollet e inxhinierit nuk janë plotësuar (${checksDone} nga ${t.checks.length}).`,
          );
        }
        let forced = false;
        if (subsDone < t.subphases.length) {
          if (!dto.force) {
            throw new ConflictException(
              `Nënfazat nuk janë plotësuar (${subsDone} nga ${t.subphases.length}).`,
            );
          }
          if (!reason) {
            throw new BadRequestException(
              'Shkruani arsyen pse e mbyllni fazën pa i kryer të gjitha nënfazat',
            );
          }
          forced = true;
        }
        data.status = FieldPhaseStatus.DONE;
        data.startedAt = row.startedAt ?? new Date();
        data.doneAt = new Date();
        data.doneById = userId;
        data.doneReason = forced ? reason : null;
        log.push(`Faza ${t.number} (${t.title}) u shënua e kryer`);
        if (forced)
          log.push(
            `Faza ${t.number} u mbyll pa i kryer të gjitha nënfazat: ${reason}`,
          );
        statusChanged = true;
      }

      if (Object.keys(data).length === 0) {
        throw new BadRequestException('Asgjë për të ndryshuar');
      }
      await tx.fieldPhase.update({
        where: { projectId_phase: { projectId, phase } },
        data,
      });
      for (const text of log) await logActivity(tx, projectId, userId, text);
      await syncChecklistFromField(tx, projectId, userId);
    });

    if (statusChanged) await this.syncCommercialStage(projectId, userId);
    this.events.emit({ type: 'phase.updated', projectId, phase });
    return this.detail(projectId);
  }

  async tickSubphase(
    projectId: number,
    code: string,
    dto: TickDto,
    userId: number,
  ) {
    const t = FIELD_PROCESS.find((p) =>
      p.subphases.some((s) => s.code === code),
    );
    if (!t) throw new NotFoundException(`Nënfaza ${code} nuk ekziston`);
    const sub = t.subphases.find((s) => s.code === code)!;
    await this.prisma.$transaction(async (tx) => {
      await this.ensureRows(tx, projectId);
      await this.assertEditable(tx, projectId, t, dto.done);
      const row = await tx.fieldSubphase.findUniqueOrThrow({
        where: { projectId_code: { projectId, code } },
      });
      await tx.fieldSubphase.update({
        where: { id: row.id },
        data: {
          done: dto.done,
          doneAt: dto.done ? (row.done ? row.doneAt : new Date()) : null,
          doneById: dto.done ? (row.done ? row.doneById : userId) : null,
          note: dto.note === undefined ? undefined : dto.note?.trim() || null,
        },
      });
      if (row.done !== dto.done) {
        await logActivity(
          tx,
          projectId,
          userId,
          `${dto.done ? 'U krye' : 'U rihap'} nënfaza ${code} ${sub.title}`,
        );
      }
      await syncChecklistFromField(tx, projectId, userId);
    });
    this.events.emit({ type: 'phase.updated', projectId, phase: t.key });
    return this.detail(projectId);
  }

  async tickCheck(
    projectId: number,
    phase: FieldPhaseKey,
    index: number,
    dto: TickDto,
    userId: number,
  ) {
    const t = FIELD_PHASE_BY_KEY[phase];
    const label = t.checks[index];
    if (label === undefined) {
      throw new NotFoundException(
        `Kontrolli ${index} i fazës ${t.number} nuk ekziston`,
      );
    }
    await this.prisma.$transaction(async (tx) => {
      await this.ensureRows(tx, projectId);
      await this.assertEditable(tx, projectId, t, dto.done);
      const row = await tx.fieldCheck.findUniqueOrThrow({
        where: { projectId_phase_index: { projectId, phase, index } },
      });
      await tx.fieldCheck.update({
        where: { id: row.id },
        data: {
          done: dto.done,
          doneAt: dto.done ? (row.done ? row.doneAt : new Date()) : null,
          doneById: dto.done ? (row.done ? row.doneById : userId) : null,
          note: dto.note === undefined ? undefined : dto.note?.trim() || null,
        },
      });
      if (row.done !== dto.done) {
        await logActivity(
          tx,
          projectId,
          userId,
          `Kontrolli i fazës ${t.number} ${dto.done ? 'u plotësua' : 'u hoq'}: ${label}`,
        );
      }
    });
    this.events.emit({ type: 'phase.updated', projectId, phase });
    return this.detail(projectId);
  }

  /** A DONE phase keeps its ticks: reopen it first to untick. */
  private async assertEditable(
    tx: Tx,
    projectId: number,
    t: FieldPhaseTemplate,
    done: boolean,
  ) {
    if (done) return;
    const row = await tx.fieldPhase.findUniqueOrThrow({
      where: { projectId_phase: { projectId, phase: t.key } },
      select: { status: true },
    });
    if (row.status === FieldPhaseStatus.DONE) {
      throw new ConflictException(
        `Faza ${t.number} është shënuar e kryer. Rihapeni fazën për ta ndryshuar.`,
      );
    }
  }

  /** First approved report of a phase: NOT_STARTED -> IN_PROGRESS. */
  async autoStart(
    tx: Tx,
    projectId: number,
    phase: FieldPhaseKey,
    userId: number,
  ) {
    const { count } = await tx.fieldPhase.updateMany({
      where: { projectId, phase, status: FieldPhaseStatus.NOT_STARTED },
      data: { status: FieldPhaseStatus.IN_PROGRESS, startedAt: new Date() },
    });
    if (count > 0) {
      const t = FIELD_PHASE_BY_KEY[phase];
      await logActivity(
        tx,
        projectId,
        userId,
        `Filloi faza ${t.number} (${t.title}) me raportin e parë të pranuar`,
      );
    }
    return count > 0;
  }

  // ---------- Commercial stage (one way, forward only) ----------

  /**
   * Moves the project's stage forward when the field work is ahead of it,
   * through ProjectsService.changeStage (history, outcome WON at WARRANTY).
   * Never moves it back. A failure is logged, never fails the field change.
   */
  async syncCommercialStage(projectId: number, userId: number) {
    try {
      const phases = await this.prisma.fieldPhase.findMany({
        where: { projectId },
        select: { phase: true, status: true },
      });
      const target = syncStageFor(
        phases.map((p) => ({
          key: p.phase,
          number: FIELD_PHASE_BY_KEY[p.phase].number,
          status: p.status,
        })),
      );
      if (!target) return null;
      const project = await this.prisma.project.findUnique({
        where: { id: projectId },
        select: { stage: true },
      });
      if (!project) return null;
      const to = STAGE_BY_KEY[target as ProjectStage];
      if (to.number <= STAGE_BY_KEY[project.stage].number) return null;
      const reason = `Sinkronizuar nga puna në terren (${to.label})`;
      await this.projects.changeStage(
        projectId,
        { stage: to.key, force: true, reason },
        userId,
        { fromField: true },
      );
      await this.prisma.projectActivity.create({
        data: {
          projectId,
          userId,
          text: `Faza tregtare kaloi automatikisht te "${to.label}" sipas punës në terren`,
        },
      });
      return to.key;
    } catch (error) {
      this.logger.warn(
        `Sinkronizimi i fazës për projektin ${projectId} dështoi: ${(error as Error).message}`,
      );
      return null;
    }
  }
}
