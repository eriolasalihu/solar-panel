import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { assertConfirmed } from '../../common/confirm';
import {
  ChecklistState,
  DealOutcome,
  DealPhase,
  GridConnection,
  IssueStatus,
  PartnerType,
  Prisma,
  ProjectEventKind,
  ProjectFileKind,
  ProjectStage,
  SiteType,
  StockRequestStatus,
  StockRole,
} from '@prisma/client';
import { differenceInCalendarDays, subDays } from 'date-fns';
import { toDate, trimToNull } from '../../common/normalize';
import {
  HANDOVER_STEP,
  PHASE_TO_STAGE,
  STAGE_BY_KEY,
  STAGE_TO_PHASE,
  STAGES,
  STEP_BY_CODE,
} from '../../common/phases';
import { terreniSourceLabel } from '../terreni/terreni-stage-links';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../../database/prisma.service';
import { heldQuantities } from '../stock/stock-quantities';
import {
  day,
  DAY,
  DAY_MESSAGE,
  freeQuantity,
  qty,
  shortName,
  toDay,
  today,
} from '../stock/stock.utils';
import { CreateProjectDto, NewClientDto } from './dto/create-project.dto';
import { ChangeStageDto } from './dto/project-stage.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { syncOutcomeFromHandover } from './project-outcome';
import { ProjectFilesStorage } from '../../integrations/storage/project-files.storage';
import {
  byTime,
  compareProjects,
  eventTone,
  isExternal,
  projectAlerts,
  ProjectStatus,
  projectStatus,
  publicWait,
  sortAlerts,
  Tone,
  WaitItem,
  WEEKDAY_LABELS,
} from './project-insights';

type Tx = Prisma.TransactionClient;

export const person = { select: { id: true, fullName: true } };

// Sent with every project in a list. The counts are subqueries in the same
// SQL, so a list is a fixed number of queries however many projects it has.
const listInclude = {
  partner: { select: { id: true, name: true, type: true, city: true } },
  manager: person,
  // When it entered its current phase (older pages show "days in phase").
  phaseChanges: {
    orderBy: { changedAt: 'desc' },
    take: 1,
    select: { changedAt: true },
  },
  _count: {
    select: {
      tasks: { where: { doneAt: null } },
      dependencies: { where: { resolvedAt: null } },
      stockRequests: { where: { status: StockRequestStatus.PENDING } },
    },
  },
} satisfies Prisma.ProjectInclude;

type ProjectRow = Prisma.ProjectGetPayload<{ include: typeof listInclude }>;

export const checklistInclude = {
  doneBy: person,
} satisfies Prisma.ProjectChecklistItemInclude;

type ChecklistRow = Prisma.ProjectChecklistItemGetPayload<{
  include: typeof checklistInclude;
}>;

export const toChecklistItem = (i: ChecklistRow) => {
  // The stage's step ("3.2"): what it covers and who does it.
  const step = i.code ? STEP_BY_CODE.get(i.code) : undefined;
  return {
    id: i.id,
    stage: i.stage,
    code: i.code,
    label: i.label,
    description: step?.description ?? null,
    owner: step?.owner ?? null,
    // "Terreni faza 8.3 · Montimi i konstruksionit" when a Terreni phase
    // ticks this step (terreni-stage-links.ts).
    fieldSource: terreniSourceLabel(i.code),
    position: i.position,
    state: i.state,
    note: i.note,
    // Measured work (set from the engineer workspace).
    target: i.target?.toNumber() ?? null,
    progress: i.progress?.toNumber() ?? null,
    unit: i.unit,
    doneAt: i.doneAt,
    doneBy: i.doneBy,
  };
};

export const stageNoteInclude = {
  author: person,
} satisfies Prisma.ProjectStageNoteInclude;

export const toStageNote = (
  n: Prisma.ProjectStageNoteGetPayload<{ include: typeof stageNoteInclude }>,
) => ({
  id: n.id,
  stage: n.stage,
  text: n.text,
  author: n.author,
  createdAt: n.createdAt,
});

export const toEvent = (e: Prisma.ProjectEventGetPayload<object>) => ({
  id: e.id,
  projectId: e.projectId,
  date: day(e.date),
  time: e.time,
  title: e.title,
  note: e.note,
  kind: e.kind,
  status: e.status,
});

export const issueInclude = {
  createdBy: person,
  resolvedBy: person,
} satisfies Prisma.ProjectIssueInclude;

export const toIssue = (
  i: Prisma.ProjectIssueGetPayload<{ include: typeof issueInclude }>,
) => ({
  id: i.id,
  title: i.title,
  detail: i.detail,
  status: i.status,
  resolution: i.resolution,
  createdBy: i.createdBy,
  resolvedBy: i.resolvedBy,
  resolvedAt: i.resolvedAt,
  createdAt: i.createdAt,
});

/** One line in the project's history. */
export const logActivity = (
  db: Tx,
  projectId: number,
  userId: number | null,
  text: string,
) => db.projectActivity.create({ data: { projectId, userId, text } });

/** "2026-10-06" -> "06.10.2026" */
export const dmy = (yyyyMmDd: string) =>
  yyyyMmDd.split('-').reverse().join('.');

// What a lead's partner type suggests for the site.
const SITE_FOR_PARTNER: Record<PartnerType, SiteType> = {
  RESIDENTIAL: SiteType.HOME,
  BUSINESS: SiteType.BUSINESS,
  PUBLIC_INSTITUTION: SiteType.PUBLIC,
  RESELLER: SiteType.BUSINESS,
};
export const siteTypeFor = (type: PartnerType) => SITE_FOR_PARTNER[type];

/** Everything a new project can start with (the API form, or a lead). */
export interface NewProjectInput {
  title: string;
  partnerId: number;
  siteType?: SiteType;
  siteDescription?: string | null;
  location?: string | null;
  capacityKw?: number | Prisma.Decimal | null;
  batteryKwh?: number | null;
  valueEur?: number | null;
  managerId?: number | null;
  stageDueAt?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  monthlyConsumptionKwh?: number | null;
  notes?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  roofDescription?: string | null;
  panels?: string | null;
  inverter?: string | null;
  connection?: GridConnection;
  installer?: string | null;
  outcome?: DealOutcome;
  phase?: DealPhase; // older pages only
}

interface ListFilters {
  stage?: ProjectStage;
  status?: ProjectStatus;
  q?: string;
  // Older pages
  phase?: DealPhase;
  outcome?: DealOutcome;
  partnerId?: number;
  managerId?: number;
}

/** Per-project numbers loaded in batch for a list. */
interface ListContext {
  today: string;
  now: Date;
  checklist: Map<string, { done: number; total: number }>; // "id:STAGE"
  firstOpen: Map<number, string>; // first not-DONE item of the current stage
  /** Fazat: the current phase of the plan and who holds it. */
  currentPhase: Map<number, CurrentPhase>;
  /** Fazat: everyone who holds a phase, helps on one or brings a need. */
  phaseHolders: Map<number, number[]>;
}

export interface CurrentPhase {
  nr: string;
  title: string;
  person: { id: number; fullName: string } | null;
}

export type ProjectListItem = Awaited<
  ReturnType<ProjectsService['toListItems']>
>[number];
type Insights = Awaited<ReturnType<ProjectsService['loadInsights']>>;

const PHOTO_WINDOW_DAYS = 30;
const MAX_WAITS = 10;
const MAX_ALERTS = 6;
const CLIENT_MESSAGE = 'Zgjidhni klientin ose shkruani emrin e klientit të ri';

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly storage: ProjectFilesStorage,
  ) {}

  // ---------- Reference data ----------

  stages() {
    return {
      stages: STAGES.map(({ key, number, label, description, isKey }) => ({
        key,
        number,
        label,
        description,
        isKey,
      })),
      // One column per stage on the board.
      columns: STAGES.map((s) => ({
        key: s.key,
        label: s.label,
        stages: [s.key],
      })),
      defaultChecklist: Object.fromEntries(
        STAGES.map((s) => [s.key, s.checklist]),
      ),
    };
  }

  // ---------- Create ----------

  async create(dto: CreateProjectDto, userId: number) {
    const hasPartner = dto.partnerId != null;
    const hasNewClient = dto.newClient != null;
    if (hasPartner === hasNewClient) {
      throw new BadRequestException(CLIENT_MESSAGE);
    }
    if (hasPartner) await this.assertPartnerExists(dto.partnerId!);
    if (dto.managerId != null) await this.assertEmployeeExists(dto.managerId);
    this.assertDateOrder(toDate(dto.startDate), toDate(dto.endDate));

    const id = await this.prisma.$transaction(async (tx) => {
      const partnerId = hasNewClient
        ? (await this.createClient(tx, dto.newClient!, dto.location)).id
        : dto.partnerId!;
      const project = await this.createInTx(tx, { ...dto, partnerId }, userId);
      return project.id;
    });
    return this.findOne(id);
  }

  /**
   * The one way a project is born (POST /projects and lead conversion):
   * a code, stage REQUEST, the 9 default checklists, the first history
   * entries, and a notification to the admins. Runs inside the caller's
   * transaction.
   */
  async createInTx(tx: Tx, input: NewProjectInput, userId: number) {
    const title = input.title.trim();
    const code = await this.nextCode(tx);
    // Older pages may create a deal straight in a later phase.
    const phase = input.phase ?? STAGE_TO_PHASE[ProjectStage.REQUEST];
    const stage = input.phase
      ? PHASE_TO_STAGE[input.phase]
      : ProjectStage.REQUEST;
    const outcome = input.outcome;

    const project = await tx.project.create({
      data: {
        code,
        title,
        partnerId: input.partnerId,
        stage,
        phase,
        stageDueAt: input.stageDueAt ? toDay(input.stageDueAt) : null,
        siteType: input.siteType ?? SiteType.HOME,
        siteDescription: trimToNull(input.siteDescription),
        location: trimToNull(input.location),
        capacityKw: input.capacityKw ?? null,
        batteryKwh: input.batteryKwh ?? null,
        valueEur: input.valueEur ?? null,
        managerId: input.managerId ?? null,
        contactName: trimToNull(input.contactName),
        contactPhone: trimToNull(input.contactPhone),
        monthlyConsumptionKwh: input.monthlyConsumptionKwh ?? null,
        notes: trimToNull(input.notes),
        startDate: toDate(input.startDate),
        endDate: toDate(input.endDate),
        roofDescription: trimToNull(input.roofDescription),
        panels: trimToNull(input.panels),
        inverter: trimToNull(input.inverter),
        ...(input.connection && { connection: input.connection }),
        installer: trimToNull(input.installer),
        ...this.outcomeFields(outcome),
        checklistItems: {
          create: STAGES.flatMap((s) =>
            s.checklist.map((step, position) => ({
              stage: s.key,
              code: step.code,
              label: step.label,
              position,
            })),
          ),
        },
        // The first history entries: the deal starts in its phase now.
        phaseChanges: { create: { toPhase: phase, userId } },
        activities: { create: { userId, text: 'Projekti u krijua' } },
      },
      include: { partner: { select: { name: true } } },
    });

    const admins = await tx.user.findMany({
      where: { stockRole: StockRole.ADMIN, NOT: { id: userId } },
      select: { id: true },
    });
    await this.notifications.notify(
      tx,
      admins.map((u) => u.id),
      {
        type: 'PROJECT_NEW',
        title: `Projekt i ri: ${title}`,
        body: `${code} · ${project.partner.name}`,
        link: `/projects/${project.id}`,
      },
    );
    return project;
  }

  // "PRJ-2026-007": the next number of this year (Kosovo time). The advisory
  // lock makes two projects created at the same moment wait for each other
  // instead of taking the same number.
  private async nextCode(tx: Tx) {
    const year = today().slice(0, 4);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('project_code'))`;
    const [row] = await tx.$queryRaw<{ max: number | null }[]>`
      SELECT MAX(CAST(split_part("code", '-', 3) AS INTEGER)) AS "max"
      FROM "Project"
      WHERE "code" ~ ${`^PRJ-${year}-[0-9]+$`}`;
    const next = (row?.max ?? 0) + 1;
    return `PRJ-${year}-${String(next).padStart(3, '0')}`;
  }

  private createClient(tx: Tx, client: NewClientDto, location?: string | null) {
    return tx.partner.create({
      data: {
        name: client.name.trim(),
        type: client.type,
        phone: trimToNull(client.phone) ?? null,
        email: trimToNull(client.email) ?? null,
        city: trimToNull(location) ?? null,
      },
    });
  }

  // ---------- Read ----------

  async findAll(filters: ListFilters = {}) {
    const q = filters.q?.trim();
    const rows = await this.prisma.project.findMany({
      where: {
        stage: filters.stage,
        phase: filters.phase,
        outcome: filters.outcome,
        partnerId: filters.partnerId,
        managerId: filters.managerId,
        ...(q && {
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { code: { contains: q, mode: 'insensitive' } },
            { location: { contains: q, mode: 'insensitive' } },
            { siteDescription: { contains: q, mode: 'insensitive' } },
            { partner: { name: { contains: q, mode: 'insensitive' } } },
          ],
        }),
      },
      include: listInclude,
    });
    const items = await this.toListItems(rows);
    return filters.status
      ? items.filter((p) => p.status === filters.status)
      : items;
  }

  /** The project page: list fields plus details, checklists, plan, problems. */
  async findOne(id: number) {
    const row = await this.findRow(id);
    const [
      [item],
      insights,
      checklist,
      stageNotes,
      events,
      issues,
      phaseHistory,
      tasks,
      dependencies,
    ] = await Promise.all([
      this.toListItems([row]),
      this.loadInsights([row]),
      this.prisma.projectChecklistItem.findMany({
        where: { projectId: id },
        orderBy: [{ position: 'asc' }, { id: 'asc' }],
        include: checklistInclude,
      }),
      this.prisma.projectStageNote.findMany({
        where: { projectId: id },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        include: stageNoteInclude,
      }),
      this.prisma.projectEvent.findMany({
        where: { projectId: id },
        orderBy: [
          { date: 'asc' },
          { time: { sort: 'asc', nulls: 'last' } },
          { id: 'asc' },
        ],
      }),
      this.prisma.projectIssue.findMany({
        where: { projectId: id },
        // OPEN sorts before RESOLVED (enum order).
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }],
        include: issueInclude,
      }),
      // Kept for older pages (the deal drawer).
      this.prisma.phaseChange.findMany({
        where: { projectId: id },
        orderBy: { changedAt: 'asc' },
        include: { user: person },
      }),
      this.prisma.task.findMany({
        where: { projectId: id },
        orderBy: [{ doneAt: 'asc' }, { dueDate: 'asc' }],
        include: { assignee: person },
      }),
      this.prisma.dependency.findMany({
        where: { projectId: id, resolvedAt: null },
        orderBy: { since: 'asc' },
      }),
    ]);

    const byStage = Object.fromEntries(
      STAGES.map((s) => [s.key, [] as ReturnType<typeof toChecklistItem>[]]),
    ) as Record<ProjectStage, ReturnType<typeof toChecklistItem>[]>;
    for (const c of checklist) byStage[c.stage].push(toChecklistItem(c));
    const notesByStage = Object.fromEntries(
      STAGES.map((s) => [s.key, [] as ReturnType<typeof toStageNote>[]]),
    ) as Record<ProjectStage, ReturnType<typeof toStageNote>[]>;
    for (const n of stageNotes) notesByStage[n.stage].push(toStageNote(n));

    return {
      ...item,
      // The list's { done, total } of the current stage, since `checklist`
      // here holds the full lists.
      checklistProgress: item.checklist,
      contactName: row.contactName,
      contactPhone: row.contactPhone,
      roofDescription: row.roofDescription,
      panels: row.panels,
      inverter: row.inverter,
      connection: row.connection,
      monthlyConsumptionKwh: row.monthlyConsumptionKwh,
      installer: row.installer,
      stageChangedAt: row.stageChangedAt,
      checklist: byStage,
      // What happened in each stage, oldest first.
      stageNotes: notesByStage,
      events: events.map(toEvent),
      issues: issues.map(toIssue),
      waits: (insights.waits.get(id) ?? []).map(publicWait),
      alerts: this.alertsFor(item, insights),
      // Older pages (deal drawer): phase history, tasks, open dependencies.
      history: phaseHistory,
      tasks,
      dependencies,
    };
  }

  /** The workspace's first page: KPIs, today, waits, alerts, projects, week. */
  async overview(week?: string) {
    if (week !== undefined && week !== '' && !DAY.test(week)) {
      throw new BadRequestException(DAY_MESSAGE);
    }
    const todayStr = today();
    const monday = mondayOf(week || todayStr);
    const sunday = addDaysStr(monday, 6);

    const rows = await this.prisma.project.findMany({ include: listInclude });
    const eventInclude = {
      project: {
        select: {
          id: true,
          title: true,
          location: true,
          partner: { select: { city: true } },
        },
      },
    } satisfies Prisma.ProjectEventInclude;
    const [items, insights, todayEvents, weekEvents] = await Promise.all([
      this.toListItems(rows),
      this.loadInsights(rows),
      this.prisma.projectEvent.findMany({
        where: { date: toDay(todayStr) },
        orderBy: { id: 'asc' },
        include: eventInclude,
      }),
      this.prisma.projectEvent.findMany({
        where: { date: { gte: toDay(monday), lte: toDay(sunday) } },
        orderBy: [{ date: 'asc' }, { id: 'asc' }],
        include: eventInclude,
      }),
    ]);
    const place = (p: (typeof todayEvents)[number]['project']) =>
      p.location ?? p.partner.city ?? null;

    // Today: the day's plan, the deadlines that fall today, the late ones.
    const todayItems: {
      key: string;
      time: string | null;
      title: string;
      detail: string;
      projectId: number | null;
      tone: Tone;
      source: 'EVENT' | 'DEADLINE' | 'LATE';
      /** Only on LATE lines: days past the stage's deadline. */
      daysLate: number | null;
    }[] = todayEvents.map((e) => ({
      key: `event-${e.id}`,
      time: e.time,
      title: e.title,
      detail: [e.project.title, place(e.project)].filter(Boolean).join(' · '),
      projectId: e.projectId,
      tone: eventTone(e.kind, e.status),
      source: 'EVENT',
      daysLate: null,
    }));
    for (const p of items) {
      if (p.status !== ProjectStatus.DONE && p.stageDueAt === todayStr) {
        todayItems.push({
          key: `deadline-${p.id}`,
          time: null,
          title: `Afati sot: ${STAGE_BY_KEY[p.stage].label}`,
          detail: p.title,
          projectId: p.id,
          tone: 'amber',
          source: 'DEADLINE',
          daysLate: null,
        });
      }
    }
    for (const p of items) {
      if (p.status === ProjectStatus.LATE) {
        todayItems.push({
          key: `late-${p.id}`,
          time: null,
          title: p.title,
          detail: `${p.code} · ${STAGE_BY_KEY[p.stage].label}`,
          projectId: p.id,
          tone: 'red',
          source: 'LATE',
          daysLate: p.daysLate,
        });
      }
    }

    const allWaits = [...insights.waits.values()]
      .flat()
      .sort((a, b) => a.since.getTime() - b.since.getTime());
    const alerts = sortAlerts(
      items.flatMap((p) => this.alertsFor(p, insights)),
    ).slice(0, MAX_ALERTS);

    // The week: Monday..Friday shown; installs counted Monday..Sunday.
    const weekDays = Array.from({ length: 5 }, (_, i) => {
      const date = addDaysStr(monday, i);
      const [, mm, dd] = date.split('-');
      return {
        date,
        label: `${WEEKDAY_LABELS[i]} ${dd}.${mm}`,
        isToday: date === todayStr,
        items: byTime(
          weekEvents
            .filter((e) => day(e.date) === date)
            .map((e) => ({
              eventId: e.id,
              projectId: e.projectId,
              title: [e.title, place(e.project)].filter(Boolean).join(' · '),
              time: e.time,
              kind: e.kind,
              status: e.status,
            })),
        ),
      };
    });
    const installs = weekEvents.filter(
      (e) => e.kind === ProjectEventKind.INSTALL,
    );
    const late = items.filter((p) => p.status === ProjectStatus.LATE);

    return {
      kpis: {
        active: items.filter((p) => p.status !== ProjectStatus.DONE).length,
        // Handed over (5.3 done, the deal won) and now in warranty.
        inWarranty: rows.filter(
          (p) =>
            p.stage === ProjectStage.HANDOVER && p.outcome === DealOutcome.WON,
        ).length,
        late: late.length,
        lateTitles: late.map((p) => p.title),
        installsThisWeek: installs.length,
        installPlaces: unique(
          installs.map((e) => place(e.project) ?? e.project.title),
        ),
        waiting: allWaits.length,
        waitingWho: unique(allWaits.map((w) => w.who)),
      },
      today: byTime(todayItems),
      waits: allWaits.slice(0, MAX_WAITS).map(publicWait),
      alerts,
      projects: items,
      week: weekDays,
    };
  }

  // ---------- Update ----------

  async update(id: number, dto: UpdateProjectDto, userId: number) {
    const existing = await this.findRow(id);
    if (
      dto.partnerId === null ||
      (dto.partnerId != null && dto.newClient != null)
    ) {
      throw new BadRequestException(CLIENT_MESSAGE);
    }
    if (dto.partnerId != null) await this.assertPartnerExists(dto.partnerId);
    if (dto.managerId != null) await this.assertEmployeeExists(dto.managerId);
    const startDate = toDate(dto.startDate);
    const endDate = toDate(dto.endDate);
    this.assertDateOrder(
      startDate === undefined ? existing.startDate : startDate,
      endDate === undefined ? existing.endDate : endDate,
    );

    const outcomeChanged =
      dto.outcome !== undefined && dto.outcome !== existing.outcome;
    // Older pages move deals by phase; keep the stage in step with it.
    const phaseMoved = dto.phase !== undefined && dto.phase !== existing.phase;
    const newStage = phaseMoved ? PHASE_TO_STAGE[dto.phase!] : undefined;
    const stageMoved = newStage !== undefined && newStage !== existing.stage;

    const data: Prisma.ProjectUncheckedUpdateInput = {
      ...(dto.title !== undefined && { title: dto.title.trim() }),
      ...(dto.partnerId != null && { partnerId: dto.partnerId }),
      siteType: dto.siteType,
      siteDescription: trimToNull(dto.siteDescription),
      location: trimToNull(dto.location),
      capacityKw: dto.capacityKw,
      batteryKwh: dto.batteryKwh,
      valueEur: dto.valueEur,
      managerId: dto.managerId,
      stageDueAt:
        dto.stageDueAt === undefined
          ? undefined
          : dto.stageDueAt === null
            ? null
            : toDay(dto.stageDueAt),
      contactName: trimToNull(dto.contactName),
      contactPhone: trimToNull(dto.contactPhone),
      monthlyConsumptionKwh: dto.monthlyConsumptionKwh,
      notes: trimToNull(dto.notes),
      startDate,
      endDate,
      roofDescription: trimToNull(dto.roofDescription),
      panels: trimToNull(dto.panels),
      inverter: trimToNull(dto.inverter),
      connection: dto.connection,
      installer: trimToNull(dto.installer),
      nextStep: trimToNull(dto.nextStep),
      ...(outcomeChanged && this.outcomeFields(dto.outcome)),
      ...(phaseMoved && { phase: dto.phase }),
      ...(stageMoved && {
        stage: newStage,
        stageChangedAt: new Date(),
        stageDueAt: null,
      }),
    };
    // Anything besides outcome/phase counts as "details edited".
    const detailsChanged = Object.entries(dto).some(
      ([key, value]) =>
        value !== undefined && key !== 'outcome' && key !== 'phase',
    );

    await this.prisma.$transaction(async (tx) => {
      if (dto.newClient != null) {
        const client = await this.createClient(tx, dto.newClient, dto.location);
        data.partnerId = client.id;
      }
      await tx.project.update({ where: { id }, data });
      if (phaseMoved) {
        await tx.phaseChange.create({
          data: {
            projectId: id,
            fromPhase: existing.phase,
            toPhase: dto.phase!,
            userId,
          },
        });
      }
      if (stageMoved) {
        await logActivity(
          tx,
          id,
          userId,
          `Faza u ndryshua: ${STAGE_BY_KEY[existing.stage].label} → ${STAGE_BY_KEY[newStage].label}`,
        );
      }
      if (outcomeChanged) {
        await logActivity(tx, id, userId, OUTCOME_TEXT[dto.outcome!]);
      }
      if (detailsChanged) {
        await logActivity(tx, id, userId, 'Të dhënat u ndryshuan');
      }
    });
    return this.findOne(id);
  }

  /**
   * Moves the project to another stage. Forward needs the current stage's
   * checklist done (or force + reason); backward is always allowed.
   */
  async changeStage(id: number, dto: ChangeStageDto, userId: number) {
    await this.prisma.$transaction((tx) =>
      this.changeStageIn(tx, id, dto, userId),
    );
    return this.findOne(id);
  }

  /**
   * The stage move inside a running transaction (Terreni moves the project
   * forward in the same transaction that closes the phase).
   */
  async changeStageIn(tx: Tx, id: number, dto: ChangeStageDto, userId: number) {
    const reason = dto.reason?.trim() ?? '';
    {
      // Lock the row: two people moving the same project at once queue up.
      await tx.$queryRaw`SELECT id FROM "Project" WHERE id = ${id} FOR UPDATE`;
      const project = await tx.project.findUnique({ where: { id } });
      if (!project) throw new NotFoundException(`Projekti ${id} nuk u gjet`);

      const from = STAGE_BY_KEY[project.stage];
      const to = STAGE_BY_KEY[dto.stage];
      const dueAt = dto.stageDueAt ? toDay(dto.stageDueAt) : null;

      if (from.key === to.key) {
        // Same stage: only the deadline can change.
        if (dto.stageDueAt === undefined) {
          throw new BadRequestException(
            `Projekti është tashmë në fazën "${to.label}"`,
          );
        }
        await tx.project.update({
          where: { id },
          data: { stageDueAt: dueAt },
        });
        await logActivity(
          tx,
          id,
          userId,
          dto.stageDueAt
            ? `Afati i fazës "${to.label}": ${dmy(dto.stageDueAt)}`
            : `Afati i fazës "${to.label}" u hoq`,
        );
        return;
      }

      let forced = false;
      if (to.number > from.number) {
        const counts = await tx.projectChecklistItem.groupBy({
          by: ['state'],
          where: { projectId: id, stage: from.key },
          _count: { _all: true },
        });
        const total = counts.reduce((n, c) => n + c._count._all, 0);
        const done =
          counts.find((c) => c.state === ChecklistState.DONE)?._count._all ?? 0;
        if (done < total) {
          if (!dto.force) {
            throw new ConflictException(
              `Lista e kontrollit e fazës "${from.label}" nuk është plotësuar (${done} nga ${total}).`,
            );
          }
          if (!reason) {
            throw new BadRequestException(
              'Shkruani arsyen pse kaloni pa plotësuar listën',
            );
          }
          forced = true;
        }
      }

      const phase = STAGE_TO_PHASE[to.key];
      // Moving back out of "Kyçja & dorëzimi" reopens a deal that was won
      // by handing it over (5.3 Dorëzimi ticked, see ProjectWorkService); a
      // deal won by hand without 5.3 stays won.
      const handedOver =
        from.key === ProjectStage.HANDOVER &&
        project.outcome === DealOutcome.WON &&
        (await tx.projectChecklistItem.count({
          where: {
            projectId: id,
            code: HANDOVER_STEP,
            state: ChecklistState.DONE,
          },
        })) > 0;
      const outcome = handedOver ? DealOutcome.OPEN : undefined;

      await tx.project.update({
        where: { id },
        data: {
          stage: to.key,
          stageChangedAt: new Date(),
          stageDueAt: dueAt,
          phase,
          ...this.outcomeFields(outcome),
        },
      });
      if (phase !== project.phase) {
        await tx.phaseChange.create({
          data: {
            projectId: id,
            fromPhase: project.phase,
            toPhase: phase,
            userId,
          },
        });
      }
      await logActivity(
        tx,
        id,
        userId,
        `Faza u ndryshua: ${from.label} → ${to.label}`,
      );
      if (forced) {
        await logActivity(
          tx,
          id,
          userId,
          `Kaloi te ${to.label} pa plotësuar listën: ${reason}`,
        );
      }
      if (outcome) {
        await logActivity(tx, id, userId, OUTCOME_TEXT[outcome]);
      }
      // Back in "Kyçja & dorëzimi" with 5.3 still done: the deal is won again
      // (otherwise it would stay open with the handover already ticked).
      if (to.key === ProjectStage.HANDOVER) {
        await syncOutcomeFromHandover(tx, id, userId);
      }
    }
  }

  // ---------- Delete ----------

  async remove(id: number, confirm?: boolean) {
    assertConfirmed(confirm);
    const row = await this.findRow(id);
    // Invoices are money records: they block the delete (onDelete: Restrict).
    if (await this.prisma.invoice.count({ where: { projectId: id } })) {
      throw new ConflictException(
        'Projekti ka fatura dhe nuk mund të fshihet.',
      );
    }
    // So do shipments sent straight to its site: without the project they
    // would read as goods for the depot.
    if (await this.prisma.shipment.count({ where: { projectId: id } })) {
      throw new ConflictException(
        'Projekti ka mall të dërguar drejt e në terren dhe nuk mund të fshihet.',
      );
    }
    const [item] = await this.toListItems([row]);
    // Items, checklists, plan, reports, files, the Terreni blueprint and
    // history go with it; tasks/meetings/dependencies/stock requests stay,
    // just unlinked.
    await this.prisma.project.delete({ where: { id } });
    await this.storage.removeProjectDir(id);
    // The Terreni report photos live in terreni/{projectId}/.
    await this.storage.removeDir(`terreni/${id}`).catch(() => undefined);
    return item;
  }

  // ---------- Building responses ----------

  private async listContext(rows: ProjectRow[]): Promise<ListContext> {
    const ids = rows.map((r) => r.id);
    const [counts, firstOpen, phases] = ids.length
      ? await Promise.all([
          this.prisma.projectChecklistItem.groupBy({
            by: ['projectId', 'stage', 'state'],
            where: { projectId: { in: ids } },
            _count: { _all: true },
          }),
          this.prisma.$queryRaw<{ projectId: number; label: string }[]>`
            SELECT DISTINCT ON (ci."projectId") ci."projectId", ci."label"
            FROM "ProjectChecklistItem" ci
            JOIN "Project" p ON p."id" = ci."projectId" AND p."stage" = ci."stage"
            WHERE ci."projectId" IN (${Prisma.join(ids)}) AND ci."state" <> 'DONE'
            ORDER BY ci."projectId", ci."position", ci."id"`,
          this.prisma.terreniPhase.findMany({
            where: { projectId: { in: ids }, status: { not: 'NUK_APLIKOHET' } },
            select: {
              projectId: true,
              status: true,
              planStart: true,
              responsibleUserId: true,
              helperUserId: true,
              responsibleUser: { select: { id: true, fullName: true } },
              templatePhase: {
                select: { nr: true, shortTitle: true, sort: true },
              },
              needs: { select: { providerUserId: true } },
            },
          }),
        ])
      : [[], [], []];
    // The current phase: the earliest one in work, else the next not done.
    const currentPhase = new Map<number, CurrentPhase>();
    const phaseHolders = new Map<number, number[]>();
    const byProject = new Map<number, typeof phases>();
    for (const ph of phases) {
      byProject.set(ph.projectId, [...(byProject.get(ph.projectId) ?? []), ph]);
    }
    for (const [projectId, list] of byProject) {
      const ordered = [...list].sort(
        (a, b) =>
          (a.planStart?.getTime() ?? Infinity) -
            (b.planStart?.getTime() ?? Infinity) ||
          a.templatePhase.sort - b.templatePhase.sort,
      );
      const bySort = [...list].sort(
        (a, b) => a.templatePhase.sort - b.templatePhase.sort,
      );
      const current =
        ordered.find((p) => p.status === 'NE_PUNE') ??
        bySort.find((p) => p.status !== 'KRYER');
      if (current) {
        currentPhase.set(projectId, {
          nr: current.templatePhase.nr,
          title: current.templatePhase.shortTitle,
          person: current.responsibleUser,
        });
      }
      const holders = new Set<number>();
      for (const p of list) {
        if (p.responsibleUserId) holders.add(p.responsibleUserId);
        if (p.helperUserId) holders.add(p.helperUserId);
        for (const n of p.needs) {
          if (n.providerUserId) holders.add(n.providerUserId);
        }
      }
      phaseHolders.set(projectId, [...holders]);
    }
    const checklist = new Map<string, { done: number; total: number }>();
    for (const c of counts) {
      const key = `${c.projectId}:${c.stage}`;
      const entry = checklist.get(key) ?? { done: 0, total: 0 };
      entry.total += c._count._all;
      if (c.state === ChecklistState.DONE) entry.done += c._count._all;
      checklist.set(key, entry);
    }
    return {
      today: today(),
      now: new Date(),
      checklist,
      firstOpen: new Map(firstOpen.map((r) => [r.projectId, r.label])),
      currentPhase,
      phaseHolders,
    };
  }

  /** ProjectListItem[], late first (see compareProjects). */
  async toListItems(rows: ProjectRow[]) {
    const ctx = await this.listContext(rows);
    return rows
      .map((row) => {
        const stageDueAt = row.stageDueAt ? day(row.stageDueAt) : null;
        const { status, daysLate } = projectStatus(
          {
            stage: row.stage,
            outcome: row.outcome,
            stageDueAt,
            createdAt: row.createdAt,
            openDependencies: row._count.dependencies,
            pendingStockRequests: row._count.stockRequests,
          },
          ctx.today,
          ctx.now,
        );
        return {
          id: row.id,
          code: row.code,
          title: row.title,
          client: { id: row.partner.id, name: row.partner.name },
          siteType: row.siteType,
          siteDescription: row.siteDescription,
          capacityKw: row.capacityKw?.toNumber() ?? null,
          batteryKwh: row.batteryKwh?.toNumber() ?? null,
          location: row.location,
          stage: row.stage,
          stageNumber: STAGE_BY_KEY[row.stage].number,
          stageDueAt,
          nextStep: row.nextStep ?? ctx.firstOpen.get(row.id) ?? null,
          // Fazat: the phase in work (or next) and the one person on it.
          currentPhase: ctx.currentPhase.get(row.id) ?? null,
          // Fazat: whoever holds a phase, helps on one or brings a need.
          phaseHolders: ctx.phaseHolders.get(row.id) ?? [],
          status,
          daysLate,
          manager: row.manager,
          outcome: row.outcome,
          checklist: ctx.checklist.get(`${row.id}:${row.stage}`) ?? {
            done: 0,
            total: 0,
          },
          updatedAt: row.updatedAt,
          // Also used by older pages (phase board, dashboard, deal drawer).
          valueEur: row.valueEur?.toNumber() ?? null,
          phase: row.phase,
          partner: row.partner,
          partnerId: row.partnerId,
          managerId: row.managerId,
          closedAt: row.closedAt,
          startDate: row.startDate ? day(row.startDate) : null,
          endDate: row.endDate ? day(row.endDate) : null,
          notes: row.notes,
          createdAt: row.createdAt,
          phaseEnteredAt: row.phaseChanges[0]?.changedAt ?? row.createdAt,
          openTasks: row._count.tasks,
          openDependencies: row._count.dependencies,
        };
      })
      .sort(compareProjects);
  }

  /** Waits, stock shortages, open problems and recent photos, in batch. */
  async loadInsights(rows: { id: number; title: string }[]) {
    const result = {
      waits: new Map<number, WaitItem[]>(),
      missing: new Map<number, string[]>(),
      openIssues: new Map<number, number>(),
      recentPhotos: new Map<number, number>(),
    };
    const ids = rows.map((r) => r.id);
    if (ids.length === 0) return result;
    const titles = new Map(rows.map((r) => [r.id, r.title]));
    const now = new Date();

    const [dependencies, requests, issues, photos] = await Promise.all([
      this.prisma.dependency.findMany({
        where: { projectId: { in: ids }, resolvedAt: null },
        orderBy: { since: 'asc' },
        select: {
          id: true,
          waitingFor: true,
          detail: true,
          type: true,
          since: true,
          projectId: true,
        },
      }),
      this.prisma.stockRequest.findMany({
        where: {
          projectId: { in: ids },
          status: {
            in: [StockRequestStatus.PENDING, StockRequestStatus.APPROVED],
          },
        },
        orderBy: { createdAt: 'asc' },
        include: {
          product: {
            select: { id: true, name: true, unit: true, stockQuantity: true },
          },
        },
      }),
      this.prisma.projectIssue.groupBy({
        by: ['projectId'],
        where: { projectId: { in: ids }, status: IssueStatus.OPEN },
        _count: { _all: true },
      }),
      this.prisma.projectFile.groupBy({
        by: ['projectId'],
        where: {
          projectId: { in: ids },
          kind: ProjectFileKind.PHOTO,
          createdAt: { gte: subDays(now, PHOTO_WINDOW_DAYS) },
        },
        _count: { _all: true },
      }),
    ]);

    // Reserved and damaged per product (all approved requests, any project).
    const held = await heldQuantities(
      this.prisma,
      requests.map((r) => r.productId),
    );

    const push = <T>(map: Map<number, T[]>, key: number, value: T) => {
      const list = map.get(key);
      if (list) list.push(value);
      else map.set(key, [value]);
    };

    for (const d of dependencies) {
      const projectId = d.projectId!;
      push(result.waits, projectId, {
        key: `dep-${d.id}`,
        id: d.id,
        who: d.waitingFor,
        what: d.detail ?? 'përgjigje',
        project: { id: projectId, title: titles.get(projectId)! },
        since: d.since,
        days: differenceInCalendarDays(now, d.since),
        source: 'DEPENDENCY',
        external: isExternal(d.type),
      });
    }
    for (const r of requests) {
      const projectId = r.projectId!;
      if (r.status === StockRequestStatus.PENDING) {
        push(result.waits, projectId, {
          key: `stock-${r.id}`,
          id: r.id,
          who: 'Stoku',
          what: `Miratimi i ${qty(r.quantity, r.product.unit)} ${r.product.name}`,
          project: { id: projectId, title: titles.get(projectId)! },
          since: r.createdAt,
          days: differenceInCalendarDays(now, r.createdAt),
          source: 'STOCK_REQUEST',
          external: false,
        });
      }
      // A pending request needs free stock; an approved one is already
      // reserved, so only the usable physical quantity matters (damaged
      // units waiting for a decision can't go out).
      const h = held(r.productId);
      const usable = r.product.stockQuantity - h.damaged;
      const short =
        usable <= 0 ||
        (r.status === StockRequestStatus.PENDING
          ? freeQuantity(r.product.stockQuantity, h) < r.quantity
          : usable < r.quantity);
      const name = shortName(r.product.name);
      if (short && !(result.missing.get(projectId) ?? []).includes(name)) {
        push(result.missing, projectId, name);
      }
    }
    for (const i of issues) result.openIssues.set(i.projectId, i._count._all);
    for (const p of photos) result.recentPhotos.set(p.projectId, p._count._all);
    return result;
  }

  private alertsFor(p: ProjectListItem, insights: Insights) {
    return projectAlerts(
      {
        id: p.id,
        title: p.title,
        stage: p.stage,
        status: p.status,
        daysLate: p.daysLate,
        stageDueAt: p.stageDueAt,
        checklist: p.checklist,
        missingProducts: insights.missing.get(p.id) ?? [],
        waits: insights.waits.get(p.id) ?? [],
        openIssues: insights.openIssues.get(p.id) ?? 0,
        recentPhotos: insights.recentPhotos.get(p.id) ?? 0,
      },
      today(),
    );
  }

  // ---------- Helpers ----------

  private outcomeFields(outcome?: DealOutcome) {
    if (outcome === undefined) return {};
    return {
      outcome,
      closedAt: outcome === DealOutcome.OPEN ? null : new Date(),
    };
  }

  private async findRow(id: number): Promise<ProjectRow> {
    const project = await this.prisma.project.findUnique({
      where: { id },
      include: listInclude,
    });
    if (!project) throw new NotFoundException(`Projekti ${id} nuk u gjet`);
    return project;
  }

  private async assertPartnerExists(partnerId: number) {
    const partner = await this.prisma.partner.findUnique({
      where: { id: partnerId },
      select: { id: true },
    });
    if (!partner) {
      throw new BadRequestException(`Partneri ${partnerId} nuk ekziston`);
    }
  }

  private async assertEmployeeExists(employeeId: number) {
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      select: { id: true },
    });
    if (!employee) {
      throw new BadRequestException(`Punonjësi ${employeeId} nuk ekziston`);
    }
  }

  private assertDateOrder(start?: Date | null, end?: Date | null) {
    if (start && end && end < start) {
      throw new BadRequestException(
        'Data e përfundimit nuk mund të jetë para datës së fillimit',
      );
    }
  }
}

const OUTCOME_TEXT: Record<DealOutcome, string> = {
  OPEN: 'Projekti u rihap',
  WON: 'Projekti u shënua si i fituar',
  LOST: 'Projekti u shënua si i humbur',
};

const unique = (values: string[]) => [...new Set(values)];

/** "yyyy-MM-dd" + n days, on calendar dates (no time zone involved). */
const addDaysStr = (date: string, n: number) =>
  day(new Date(toDay(date).getTime() + n * 24 * 60 * 60 * 1000));

/** The Monday of the week containing `date`. */
const mondayOf = (date: string) => {
  const weekday = toDay(date).getUTCDay(); // 0 = Sunday
  return addDaysStr(date, -((weekday + 6) % 7));
};
