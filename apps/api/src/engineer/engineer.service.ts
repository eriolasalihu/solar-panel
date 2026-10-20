import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ChecklistState,
  DealOutcome,
  DependencyType,
  Prisma,
  ProjectEventKind,
  ProjectFileKind,
  StockRequestStatus,
} from '@prisma/client';
import { format, subDays } from 'date-fns';
import { STAGE_BY_KEY } from '../common/phases';
import { PrismaService } from '../prisma/prisma.service';
import { byTime } from '../projects/project-insights';
import {
  MAX_REPORT_PHOTOS,
  ProjectFilesStorage,
  StoredFile,
} from '../projects/project-files.storage';
import { ProjectWorkService } from '../projects/project-work.service';
import { logActivity, ProjectsService } from '../projects/projects.service';
import { day, qty, toDay, today } from '../stock/stock.utils';
import { CreateAgendaItemDto } from './dto/agenda.dto';
import { CreateFieldReportDto } from './dto/report.dto';
import { UpdateEngineerTaskDto } from './dto/task.dto';
import {
  AGENDA_KIND,
  AgendaKind,
  DEADLINE_WORD,
  ENGINEER_PHASE_LABELS,
  ENGINEER_PHASE_ORDER,
  EngineerPhase,
  EngineerProjectStatus,
  engineerPhase,
  engineerStatus,
  EVENT_KIND_WORD,
  isFinished,
  NEXT_STAGE,
  phaseTasks,
} from './engineer-phases';
import { decimalText, firstName } from './engineer.format';

/** Finished projects stay in the workspace this long after their last change. */
const FINISHED_VISIBLE_DAYS = 30;

const REPORT_EMPTY_MESSAGE = 'Shto një foto, një mesazh me zë ose një shënim.';

// Everything one engineer project card needs, in one query per list.
const projectInclude = (todayStr: string) =>
  ({
    partner: { select: { name: true, phone: true, city: true } },
    checklistItems: { orderBy: [{ position: 'asc' }, { id: 'asc' }] },
    events: { where: { date: toDay(todayStr) }, select: { kind: true } },
    dependencies: {
      where: { resolvedAt: null, type: DependencyType.EXTERNAL },
      orderBy: { since: 'asc' },
      take: 1,
      select: { waitingFor: true },
    },
    reports: {
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        createdAt: true,
        text: true,
        voiceSeconds: true,
        engineerPhase: true,
        _count: {
          select: { files: { where: { kind: ProjectFileKind.PHOTO } } },
        },
      },
    },
  }) satisfies Prisma.ProjectInclude;

type ProjectRow = Prisma.ProjectGetPayload<{
  include: ReturnType<typeof projectInclude>;
}>;
type ChecklistRow = ProjectRow['checklistItems'][number];

const toTask = (i: ChecklistRow) => ({
  id: i.id,
  label: i.label,
  done: i.state === ChecklistState.DONE,
  target: i.target?.toNumber() ?? null,
  progress: i.progress?.toNumber() ?? null,
  unit: i.unit,
});

const isPhase = (value: string | null): value is EngineerPhase =>
  value !== null && (ENGINEER_PHASE_ORDER as string[]).includes(value);

/** IEngineerProject (the frontend's src/interfaces/engineer.ts). */
export function toEngineerProject(row: ProjectRow, todayStr: string) {
  const phase = engineerPhase(row.stage, row.checklistItems);
  const finished = isFinished(row.stage, row.outcome);
  const todayKinds = row.events.map((e) => e.kind);
  const { status, lateReason } = engineerStatus(
    {
      finished,
      phase,
      stage: row.stage,
      stageDueAt: row.stageDueAt ? day(row.stageDueAt) : null,
      todayKinds,
      externalWait: row.dependencies[0]?.waitingFor ?? null,
    },
    todayStr,
  );
  return {
    id: row.id,
    name: row.title,
    client: row.partner.name,
    phone: row.contactPhone ?? row.partner.phone ?? null,
    city: row.location ?? row.partner.city ?? '',
    siteType: row.siteType,
    kwp: row.capacityKw?.toNumber() ?? null,
    phase,
    finished,
    status,
    lateReason,
    today: todayKinds.length > 0,
    tasks: phaseTasks(phase, row.stage, row.checklistItems).map(toTask),
    reports: row.reports.map((r) => ({
      id: r.id,
      createdAt: r.createdAt,
      // Reports written in the Projects workspace have no phase of their own.
      phase: isPhase(r.engineerPhase) ? r.engineerPhase : phase,
      note: r.text,
      photoCount: r._count.files,
      voiceSeconds: r.voiceSeconds ?? 0,
      // Filled once the voice message is transcribed (Claude, later).
      bullets: [] as string[],
    })),
  };
}

export type EngineerProject = ReturnType<typeof toEngineerProject>;

/** Late first, then today's, then the furthest along; finished last. */
const compareEngineerProjects = (
  a: EngineerProject & { stageNumber: number },
  b: EngineerProject & { stageNumber: number },
) => {
  const rank = (p: EngineerProject) =>
    p.finished
      ? 3
      : p.status === EngineerProjectStatus.LATE
        ? 0
        : p.today
          ? 1
          : 2;
  return rank(a) - rank(b) || b.stageNumber - a.stageNumber || b.id - a.id;
};

// The engineer's workspace ("Inxhinieri"): the day, the projects as 7
// phases, measured checklist work, advancing a phase, field reports and
// the agenda. Stage moves go through ProjectsService.changeStage, so the
// Projects workspace sees the same history.
@Injectable()
export class EngineerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
    private readonly work: ProjectWorkService,
    private readonly storage: ProjectFilesStorage,
  ) {}

  // ---------- Projects ----------

  /** Open projects, plus finished ones changed in the last 30 days. */
  private scope(): Prisma.ProjectWhereInput {
    return {
      OR: [
        { outcome: DealOutcome.OPEN },
        { updatedAt: { gte: subDays(new Date(), FINISHED_VISIBLE_DAYS) } },
      ],
    };
  }

  private async loadProjects(where: Prisma.ProjectWhereInput) {
    const todayStr = today();
    const rows = await this.prisma.project.findMany({
      where,
      include: projectInclude(todayStr),
    });
    return rows
      .map((row) => ({
        ...toEngineerProject(row, todayStr),
        stageNumber: STAGE_BY_KEY[row.stage].number,
        outcome: row.outcome,
        stageDueAt: row.stageDueAt ? day(row.stageDueAt) : null,
        stageLabel: STAGE_BY_KEY[row.stage].label,
      }))
      .sort(compareEngineerProjects);
  }

  private publicProject(p: Awaited<ReturnType<typeof this.loadProjects>>[0]) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { stageNumber, outcome, stageDueAt, stageLabel, ...rest } = p;
    return rest;
  }

  async findProjects() {
    const projects = await this.loadProjects(this.scope());
    return projects.map((p) => this.publicProject(p));
  }

  async findProject(id: number) {
    const [project] = await this.loadProjects({ id });
    if (!project) throw new NotFoundException(`Projekti ${id} nuk u gjet`);
    return this.publicProject(project);
  }

  // ---------- Today ----------

  async today(userId: number) {
    const todayStr = today();
    const projects = await this.loadProjects(this.scope());
    const ids = projects.map((p) => p.id);
    const [events, user] = await Promise.all([
      this.prisma.projectEvent.findMany({
        where: { date: toDay(todayStr), projectId: { in: ids } },
        orderBy: { id: 'asc' },
        include: { project: { select: { title: true } } },
      }),
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { employeeId: true },
      }),
    ]);

    const agenda: AgendaItem[] = events.map((e) =>
      toAgendaItem(e, e.project.title),
    );
    for (const p of projects) {
      if (!p.finished && p.stageDueAt === todayStr) {
        agenda.push({
          id: -p.id,
          time: null,
          kind: AgendaKind.DEADLINE,
          title: `${DEADLINE_WORD} – ${p.name}`,
          detail: `Afati i fazës «${p.stageLabel}»`,
          projectId: p.id,
        });
      }
    }

    const open = projects.filter(
      (p) => p.outcome === DealOutcome.OPEN && !p.finished,
    );
    return {
      agenda: byTime(agenda),
      waiting: await this.waiting(userId, user?.employeeId ?? null, todayStr),
      activeCount: open.length,
      lateCount: open.filter((p) => p.status === EngineerProjectStatus.LATE)
        .length,
    };
  }

  /** What others wait for from this user: pickups to confirm, open tasks. */
  private async waiting(
    userId: number,
    employeeId: number | null,
    todayStr: string,
  ) {
    const [requests, tasks] = await Promise.all([
      this.prisma.stockRequest.findMany({
        where: {
          requestedById: userId,
          status: StockRequestStatus.APPROVED,
          projectId: { not: null },
        },
        orderBy: [{ decidedAt: 'asc' }, { id: 'asc' }],
        include: {
          product: { select: { name: true, unit: true } },
          project: { select: { title: true } },
          decidedBy: { select: { fullName: true } },
        },
      }),
      employeeId === null
        ? []
        : this.prisma.task.findMany({
            where: {
              assigneeId: employeeId,
              doneAt: null,
              projectId: { not: null },
            },
            orderBy: [
              { dueDate: { sort: 'asc', nulls: 'last' } },
              { id: 'asc' },
            ],
            include: {
              project: {
                select: {
                  title: true,
                  stage: true,
                  checklistItems: {
                    select: {
                      id: true,
                      stage: true,
                      label: true,
                      position: true,
                      state: true,
                    },
                  },
                },
              },
              meeting: {
                select: { createdBy: { select: { fullName: true } } },
              },
              createdBy: { select: { fullName: true } },
            },
          }),
    ]);

    const items = requests.map((r) => ({
      id: r.id,
      from: r.decidedBy ? firstName(r.decidedBy.fullName) : 'Stoku',
      title: `konfirmo shkarkimin e ${r.product.name.toLowerCase()}`,
      detail: `${r.project!.title} · ${qty(r.quantity, r.product.unit)}`,
      action: WaitingAction.CONFIRM_PICKUP as WaitingAction,
      projectId: r.projectId!,
      requestId: r.id as number | null,
    }));
    for (const t of tasks) {
      const project = t.project!;
      const phase = engineerPhase(project.stage, project.checklistItems);
      items.push({
        // Negative, so it never collides with a request's id.
        id: -t.id,
        // Who gave it; else who held the meeting it came from.
        from: t.createdBy
          ? firstName(t.createdBy.fullName)
          : t.meeting?.createdBy
            ? firstName(t.meeting.createdBy.fullName)
            : 'Ekipi',
        title: t.title,
        detail: [project.title, t.dueDate && dueText(t.dueDate, todayStr)]
          .filter(Boolean)
          .join(' · '),
        action:
          phase === EngineerPhase.DESIGN || phase === EngineerPhase.OFFER
            ? WaitingAction.OPEN_OFFER
            : WaitingAction.OPEN_PROJECT,
        projectId: t.projectId!,
        requestId: null,
      });
    }
    return items;
  }

  // ---------- Checklist ----------

  async updateTask(
    projectId: number,
    taskId: number,
    dto: UpdateEngineerTaskDto,
    userId: number,
  ) {
    const item = await this.prisma.projectChecklistItem.findFirst({
      where: { id: taskId, projectId },
    });
    if (!item) throw new NotFoundException('Pika e listës nuk u gjet');

    const target =
      dto.target === undefined ? (item.target?.toNumber() ?? null) : dto.target;
    const unit = dto.unit === undefined ? item.unit : dto.unit?.trim() || null;
    let progress = target === null ? null : (item.progress?.toNumber() ?? null);
    let state = item.state;

    if (dto.progress !== undefined) {
      if (target === null) {
        throw new BadRequestException(
          'Vendosni fillimisht sasinë e plotë të punës.',
        );
      }
      progress = dto.progress;
    } else if (dto.done !== undefined) {
      state = dto.done ? ChecklistState.DONE : ChecklistState.TODO;
      if (target !== null) progress = dto.done ? target : 0;
    }
    // Measured work: the amount decides the state.
    if (target !== null && progress !== null) {
      state =
        progress >= target
          ? ChecklistState.DONE
          : progress > 0
            ? ChecklistState.PARTIAL
            : ChecklistState.TODO;
    }
    const note =
      state === ChecklistState.PARTIAL && target !== null && progress !== null
        ? `${amount(progress, unit)} nga ${amount(target, unit)}`
        : target !== null || dto.done !== undefined
          ? null
          : item.note;

    const becameDone =
      state === ChecklistState.DONE && item.state !== ChecklistState.DONE;
    const leftDone =
      state !== ChecklistState.DONE && item.state === ChecklistState.DONE;
    const progressMoved =
      state === ChecklistState.PARTIAL &&
      progress !== (item.progress?.toNumber() ?? null);

    await this.prisma.$transaction(async (tx) => {
      await tx.projectChecklistItem.update({
        where: { id: taskId },
        data: {
          state,
          note,
          target,
          progress,
          unit,
          ...(becameDone && { doneAt: new Date(), doneById: userId }),
          ...(leftDone && { doneAt: null, doneById: null }),
        },
      });
      if (becameDone) {
        await logActivity(tx, projectId, userId, `U shënua: ${item.label}`);
      } else if (progressMoved) {
        await logActivity(
          tx,
          projectId,
          userId,
          `Përparim te «${item.label}»: ${note}`,
        );
      }
      await tx.project.update({
        where: { id: projectId },
        data: { updatedAt: new Date() },
      });
    });
    return this.findProject(projectId);
  }

  // ---------- Advance ----------

  async advance(projectId: number, userId: number) {
    const [project] = await this.loadProjects({ id: projectId });
    if (!project) {
      throw new NotFoundException(`Projekti ${projectId} nuk u gjet`);
    }
    if (project.finished) {
      throw new BadRequestException('Projekti ka përfunduar.');
    }
    if (project.phase === EngineerPhase.DESIGN) {
      throw new BadRequestException('Ruaj një kalkulim për këtë projekt.');
    }
    const left = project.tasks.filter((t) => !t.done).length;
    if (left > 0) {
      throw new ConflictException(
        `Mbeten ${left} pika te «${ENGINEER_PHASE_LABELS[project.phase]}».`,
      );
    }
    // The same stage move as the Projects workspace: activity, PhaseChange,
    // phase sync, WON on warranty.
    await this.projects.changeStage(
      projectId,
      { stage: NEXT_STAGE[project.phase]! },
      userId,
    );
    return this.findProject(projectId);
  }

  // ---------- Field reports ----------

  async addReport(
    projectId: number,
    dto: CreateFieldReportDto,
    photos: Express.Multer.File[],
    voice: Express.Multer.File | undefined,
    userId: number,
  ) {
    try {
      const [project] = await this.loadProjects({ id: projectId });
      if (!project) {
        throw new NotFoundException(`Projekti ${projectId} nuk u gjet`);
      }
      const note = dto.note?.trim() ?? '';
      if (!note && photos.length === 0 && !voice) {
        throw new BadRequestException(REPORT_EMPTY_MESSAGE);
      }
      if (photos.length > MAX_REPORT_PHOTOS) {
        throw new BadRequestException(
          `Mund të ngarkoni deri në ${MAX_REPORT_PHOTOS} foto`,
        );
      }

      const stored: (StoredFile & { kind: ProjectFileKind })[] = [];
      try {
        for (const photo of photos) {
          stored.push({
            ...(await this.storage.store(projectId, photo, true)),
            kind: ProjectFileKind.PHOTO,
          });
        }
        if (voice) {
          stored.push({
            ...(await this.storage.storeVoice(projectId, voice)),
            kind: ProjectFileKind.VOICE,
          });
        }
        await this.prisma.$transaction(async (tx) => {
          await tx.projectReport.create({
            data: {
              projectId,
              authorId: userId,
              text: note,
              voiceSeconds: voice ? Number(dto.voiceSeconds ?? 0) : null,
              engineerPhase: project.phase,
              files: {
                create: stored.map((f) => ({
                  ...f,
                  projectId,
                  uploadedById: userId,
                })),
              },
            },
          });
          await logActivity(
            tx,
            projectId,
            userId,
            reportActivity(photos.length, Boolean(voice)),
          );
        });
      } catch (error) {
        await Promise.all(
          stored.map((f) => this.storage.remove(f.storagePath)),
        );
        throw error;
      }
      return this.findProject(projectId);
    } finally {
      await this.storage.discardUploads(voice ? [...photos, voice] : photos);
    }
  }

  // ---------- Agenda ----------

  async addAgendaItem(dto: CreateAgendaItemDto, userId: number) {
    const project = await this.prisma.project.findUnique({
      where: { id: dto.projectId },
      select: { title: true },
    });
    if (!project) {
      throw new BadRequestException(`Projekti ${dto.projectId} nuk ekziston`);
    }
    const kind =
      dto.kind === undefined || dto.kind === 'WORK'
        ? ProjectEventKind.OTHER
        : dto.kind;
    const event = await this.work.addEvent(
      dto.projectId,
      {
        date: dto.date ?? today(),
        time: dto.time || null,
        title: dto.title,
        note: dto.detail,
        kind,
      },
      userId,
    );
    return toAgendaItem(event, project.title);
  }
}

// ---------- Shapes and words ----------

export const WaitingAction = {
  CONFIRM_PICKUP: 'CONFIRM_PICKUP',
  OPEN_OFFER: 'OPEN_OFFER',
  OPEN_PROJECT: 'OPEN_PROJECT',
} as const;
export type WaitingAction = (typeof WaitingAction)[keyof typeof WaitingAction];

/** IAgendaItem; time is null for deadlines and events without a time. */
export interface AgendaItem {
  id: number;
  time: string | null;
  kind: AgendaKind;
  title: string;
  detail: string;
  projectId: number | null;
}

const toAgendaItem = (
  e: {
    id: number;
    projectId: number;
    time: string | null;
    title: string;
    note: string | null;
    kind: ProjectEventKind;
  },
  projectTitle: string,
): AgendaItem => ({
  id: e.id,
  time: e.time,
  kind: AGENDA_KIND[e.kind],
  title: `${EVENT_KIND_WORD[e.kind]} – ${projectTitle}`,
  detail: [e.title, e.note].filter(Boolean).join(' · '),
  projectId: e.projectId,
});

/** "40 m" / "40" (no unit). */
const amount = (n: number, unit: string | null) =>
  unit ? `${decimalText(n)} ${unit}` : decimalText(n);

/** A task's due date: "Para orës 14:00" today with a time, else "Sot" / "09.10.2026". */
const dueText = (due: Date, todayStr: string) => {
  if (format(due, 'yyyy-MM-dd') !== todayStr) return format(due, 'dd.MM.yyyy');
  const time = format(due, 'HH:mm');
  return time === '00:00' ? 'Sot' : `Para orës ${time}`;
};

const reportActivity = (photos: number, voice: boolean) => {
  const parts = [
    photos === 1 ? '1 foto' : photos > 1 ? `${photos} foto` : null,
    voice ? 'një mesazh me zë' : null,
  ].filter(Boolean);
  return parts.length
    ? `U shtua një raport nga terreni me ${parts.join(' dhe ')}`
    : 'U shtua një raport nga terreni';
};
