import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ChecklistState,
  IssueStatus,
  Prisma,
  ProjectEventStatus,
  ProjectFileKind,
  ProjectStage,
  StockRequestStatus,
  StockRole,
  TerreniReportStatus,
} from '@prisma/client';
import { format } from 'date-fns';
import { trimToNull } from '../../common/normalize';
import {
  parseStageMove,
  phaseName,
  STAGE_BY_KEY,
  HANDOVER_STEP,
  STAGE_MOVE_PREFIX,
} from '../../common/phases';
import { PrismaService } from '../../database/prisma.service';
import { fazatHistory } from '../terreni/terreni-fazat-history';
import { day, qty, toDay } from '../stock/stock.utils';
import {
  CreateChecklistItemDto,
  CreateStageNoteDto,
  UpdateChecklistItemDto,
} from './dto/checklist.dto';
import { CreateProjectEventDto, UpdateProjectEventDto } from './dto/event.dto';
import { CreateProjectIssueDto, UpdateProjectIssueDto } from './dto/issue.dto';
import { CreateProjectReportDto, UploadProjectFileDto } from './dto/upload.dto';
import { syncOutcomeFromHandover } from './project-outcome';
import { buildStagePdf, stagePdfFileName } from './stage-pdf';
import {
  MAX_REPORT_PHOTOS,
  ProjectFilesStorage,
  StoredFile,
} from '../../integrations/storage/project-files.storage';
import { FinanceContractsService } from '../finance/v2/finance-contracts.service';
import {
  checklistInclude,
  dmy,
  issueInclude,
  logActivity,
  person,
  stageNoteInclude,
  toChecklistItem,
  toEvent,
  toIssue,
  toStageNote,
} from './projects.service';

const fileInclude = {
  uploadedBy: person,
} satisfies Prisma.ProjectFileInclude;

type FileRow = Prisma.ProjectFileGetPayload<{ include: typeof fileInclude }>;

const reportInclude = {
  author: person,
  files: { orderBy: { id: 'asc' }, include: fileInclude },
} satisfies Prisma.ProjectReportInclude;

type ReportRow = Prisma.ProjectReportGetPayload<{
  include: typeof reportInclude;
}>;

/** "1 500,00 €" */
const euro = (amount: Prisma.Decimal) =>
  `${amount
    .toNumber()
    .toLocaleString('de-DE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
    .replace(/\./g, ' ')} €`;

/** One thing that happened, in a stage's summary. */
type StageLine = {
  /** ISO time, or 'yyyy-MM-dd' for things that only have a day. */
  date: string;
  text: string;
  detail: string | null;
  person: { id: number; fullName: string } | null;
  tone: 'success' | 'warning' | 'danger' | null;
  /** Only on "field" lines: an engineer's field report or a quick report. */
  source?: 'FIELD_REPORT' | 'REPORT';
};

/** When the project was in one stage; `to` null = still there. */
type StagePeriod = { from: Date; to: Date | null };

const REQUEST_STATUS: Record<
  StockRequestStatus,
  { label: string; tone: StageLine['tone'] }
> = {
  PENDING: { label: 'Në pritje të miratimit', tone: 'warning' },
  APPROVED: { label: 'E rezervuar', tone: null },
  REJECTED: { label: 'U refuzua', tone: 'danger' },
  ISSUED: { label: 'Doli nga depoja', tone: 'success' },
  CANCELLED: { label: 'U anulua', tone: null },
};

const FIELD_STATUS: Record<
  TerreniReportStatus,
  { label: string; tone: StageLine['tone'] }
> = {
  SENT: { label: 'Në shqyrtim', tone: 'warning' },
  APPROVED: { label: 'Miratuar', tone: 'success' },
  REJECTED: { label: 'Refuzuar', tone: 'danger' },
};

const EVENT_STATUS: Record<ProjectEventStatus, StageLine['tone']> = {
  PLANNED: null,
  DONE: 'success',
  PROBLEM: 'danger',
};

const SERVE_INLINE = /^(image\/|audio\/|application\/pdf$)/;

// Everything that happens inside one project: checklists, the plan
// (events), problems, field reports with photos, documents and history.
// Every change also writes a ProjectActivity line.
@Injectable()
export class ProjectWorkService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: ProjectFilesStorage,
    private readonly financeContracts: FinanceContractsService,
  ) {}

  // ---------- Checklist ----------

  async addChecklistItem(
    projectId: number,
    dto: CreateChecklistItemDto,
    userId: number,
  ) {
    await this.assertProject(projectId);
    const label = this.required(dto.label, 'Shkruani përshkrimin e pikës');
    const item = await this.prisma.$transaction(async (tx) => {
      const last = await tx.projectChecklistItem.aggregate({
        where: { projectId, stage: dto.stage },
        _max: { position: true },
      });
      const created = await tx.projectChecklistItem.create({
        data: {
          projectId,
          stage: dto.stage,
          label,
          position: (last._max.position ?? -1) + 1,
        },
        include: checklistInclude,
      });
      await logActivity(
        tx,
        projectId,
        userId,
        `U shtua në listën e fazës "${STAGE_BY_KEY[dto.stage].label}": ${label}`,
      );
      return created;
    });
    return toChecklistItem(item);
  }

  async updateChecklistItem(
    id: number,
    dto: UpdateChecklistItemDto,
    userId: number,
  ) {
    const existing = await this.prisma.projectChecklistItem.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Pika e listës nuk u gjet');
    const label =
      dto.label === undefined
        ? undefined
        : this.required(dto.label, 'Shkruani përshkrimin e pikës');
    const becameDone =
      dto.state === ChecklistState.DONE &&
      existing.state !== ChecklistState.DONE;
    const leftDone =
      dto.state !== undefined &&
      dto.state !== ChecklistState.DONE &&
      existing.state === ChecklistState.DONE;

    const item = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.projectChecklistItem.update({
        where: { id },
        data: {
          label,
          state: dto.state,
          note: trimToNull(dto.note),
          ...(becameDone && { doneAt: new Date(), doneById: userId }),
          ...(leftDone && { doneAt: null, doneById: null }),
        },
        include: checklistInclude,
      });
      if (becameDone) {
        await logActivity(
          tx,
          existing.projectId,
          userId,
          `U shënua: ${[updated.code, updated.label].filter(Boolean).join(' ')}`,
        );
      }
      // A këst waiting on this step becomes "gati" (Financa v2 signal).
      if (becameDone && existing.code) {
        await this.financeContracts.onPhaseDone(
          tx,
          existing.projectId,
          `checklist:${existing.code}`,
          userId,
        );
      }
      // 5.3 Dorëzimi ticked (or unticked): the deal is won (or reopened).
      if ((becameDone || leftDone) && existing.code === HANDOVER_STEP) {
        await syncOutcomeFromHandover(tx, existing.projectId, userId);
      }
      // Touch the project so lists sorted by "updated" see the progress.
      await tx.project.update({
        where: { id: existing.projectId },
        data: { updatedAt: new Date() },
      });
      return updated;
    });
    return toChecklistItem(item);
  }

  async removeChecklistItem(id: number) {
    const existing = await this.prisma.projectChecklistItem.findUnique({
      where: { id },
      include: checklistInclude,
    });
    if (!existing) throw new NotFoundException('Pika e listës nuk u gjet');
    await this.prisma.projectChecklistItem.delete({ where: { id } });
    return toChecklistItem(existing);
  }

  // ---------- Stage notes ----------

  async addStageNote(
    projectId: number,
    dto: CreateStageNoteDto,
    userId: number,
  ) {
    await this.assertProject(projectId);
    const text = this.required(dto.text, 'Shkruani çfarë ndodhi');
    const note = await this.prisma.$transaction(async (tx) => {
      const created = await tx.projectStageNote.create({
        data: { projectId, stage: dto.stage, text, authorId: userId },
        include: stageNoteInclude,
      });
      await logActivity(
        tx,
        projectId,
        userId,
        `Shënim te faza "${STAGE_BY_KEY[dto.stage].label}": ${text}`,
      );
      return created;
    });
    return toStageNote(note);
  }

  // Only its author or a stock ADMIN, like a report.
  async removeStageNote(id: number, userId: number) {
    const note = await this.prisma.projectStageNote.findUnique({
      where: { id },
      include: stageNoteInclude,
    });
    if (!note) throw new NotFoundException('Shënimi nuk u gjet');
    if (note.authorId !== userId) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { stockRole: true },
      });
      if (user?.stockRole !== StockRole.ADMIN) {
        throw new ForbiddenException('Nuk keni leje për këtë veprim');
      }
    }
    await this.prisma.projectStageNote.delete({ where: { id } });
    return toStageNote(note);
  }

  // ---------- Events (the plan) ----------

  async addEvent(
    projectId: number,
    dto: CreateProjectEventDto,
    userId: number,
  ) {
    await this.assertProject(projectId);
    const title = this.required(dto.title, 'Shkruani titullin');
    const event = await this.prisma.$transaction(async (tx) => {
      const created = await tx.projectEvent.create({
        data: {
          projectId,
          date: toDay(dto.date),
          time: dto.time ?? null,
          title,
          note: trimToNull(dto.note) ?? null,
          kind: dto.kind,
          createdById: userId,
        },
      });
      await logActivity(
        tx,
        projectId,
        userId,
        `U planifikua: ${title} (${dmy(dto.date)}${dto.time ? `, ${dto.time}` : ''})`,
      );
      return created;
    });
    return toEvent(event);
  }

  async updateEvent(id: number, dto: UpdateProjectEventDto, userId: number) {
    const existing = await this.prisma.projectEvent.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Ngjarja nuk u gjet');
    const title =
      dto.title === undefined
        ? undefined
        : this.required(dto.title, 'Shkruani titullin');
    const statusChanged =
      dto.status !== undefined && dto.status !== existing.status;

    const event = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.projectEvent.update({
        where: { id },
        data: {
          date: dto.date === undefined ? undefined : toDay(dto.date),
          time: dto.time,
          title,
          note: trimToNull(dto.note),
          kind: dto.kind,
          status: dto.status,
        },
      });
      if (statusChanged && dto.status === ProjectEventStatus.DONE) {
        await logActivity(
          tx,
          existing.projectId,
          userId,
          `U krye: ${updated.title}`,
        );
      } else if (statusChanged && dto.status === ProjectEventStatus.PROBLEM) {
        await logActivity(
          tx,
          existing.projectId,
          userId,
          `Problem me: ${updated.title}`,
        );
      }
      return updated;
    });
    return toEvent(event);
  }

  async removeEvent(id: number) {
    const existing = await this.prisma.projectEvent.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Ngjarja nuk u gjet');
    await this.prisma.projectEvent.delete({ where: { id } });
    return toEvent(existing);
  }

  // ---------- Issues ----------

  async findIssues(status?: IssueStatus) {
    const issues = await this.prisma.projectIssue.findMany({
      where: { status },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }],
      include: {
        ...issueInclude,
        project: { select: { id: true, title: true } },
      },
    });
    return issues.map((i) => ({ ...toIssue(i), project: i.project }));
  }

  async addIssue(
    projectId: number,
    dto: CreateProjectIssueDto,
    userId: number,
  ) {
    await this.assertProject(projectId);
    const title = this.required(dto.title, 'Shkruani problemin');
    const issue = await this.prisma.$transaction(async (tx) => {
      const created = await tx.projectIssue.create({
        data: {
          projectId,
          title,
          detail: trimToNull(dto.detail) ?? null,
          createdById: userId,
        },
        include: issueInclude,
      });
      await logActivity(tx, projectId, userId, `U hap problemi: ${title}`);
      return created;
    });
    return toIssue(issue);
  }

  async updateIssue(id: number, dto: UpdateProjectIssueDto, userId: number) {
    const existing = await this.prisma.projectIssue.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Problemi nuk u gjet');
    const title =
      dto.title === undefined
        ? undefined
        : this.required(dto.title, 'Shkruani problemin');
    const resolution = trimToNull(dto.resolution);
    const resolving =
      dto.status === IssueStatus.RESOLVED &&
      existing.status !== IssueStatus.RESOLVED;
    const reopening =
      dto.status === IssueStatus.OPEN &&
      existing.status === IssueStatus.RESOLVED;
    if (
      dto.status === IssueStatus.RESOLVED &&
      !(resolution === undefined ? existing.resolution : resolution)
    ) {
      throw new BadRequestException('Shkruani si u zgjidh problemi');
    }

    const issue = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.projectIssue.update({
        where: { id },
        data: {
          title,
          detail: trimToNull(dto.detail),
          status: dto.status,
          resolution,
          ...(resolving && { resolvedAt: new Date(), resolvedById: userId }),
          ...(reopening && { resolvedAt: null, resolvedById: null }),
        },
        include: issueInclude,
      });
      if (resolving) {
        await logActivity(
          tx,
          existing.projectId,
          userId,
          `U zgjidh problemi: ${updated.title}`,
        );
      } else if (reopening) {
        await logActivity(
          tx,
          existing.projectId,
          userId,
          `U rihap problemi: ${updated.title}`,
        );
      }
      return updated;
    });
    return toIssue(issue);
  }

  // ---------- Reports (text + photos) ----------

  async findReports(projectId: number) {
    await this.assertProject(projectId);
    const reports = await this.prisma.projectReport.findMany({
      where: { projectId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: reportInclude,
    });
    return reports.map((r) => this.toReport(r));
  }

  async addReport(
    projectId: number,
    dto: CreateProjectReportDto,
    photos: Express.Multer.File[],
    userId: number,
  ) {
    try {
      await this.assertProject(projectId);
      const text = this.required(dto.text, 'Shkruani tekstin e raportit');
      if (photos.length > MAX_REPORT_PHOTOS) {
        throw new BadRequestException(
          `Mund të ngarkoni deri në ${MAX_REPORT_PHOTOS} foto`,
        );
      }
      const stored = await this.storeAll(projectId, photos, true);
      try {
        const report = await this.prisma.$transaction(async (tx) => {
          const created = await tx.projectReport.create({
            data: {
              projectId,
              authorId: userId,
              text,
              files: {
                create: stored.map((f) => ({
                  ...f,
                  projectId,
                  kind: ProjectFileKind.PHOTO,
                  uploadedById: userId,
                })),
              },
            },
            include: reportInclude,
          });
          await logActivity(
            tx,
            projectId,
            userId,
            stored.length
              ? `U shtua një raport me ${stored.length} foto`
              : 'U shtua një raport',
          );
          return created;
        });
        return this.toReport(report);
      } catch (error) {
        await Promise.all(
          stored.map((f) => this.storage.remove(f.storagePath)),
        );
        throw error;
      }
    } finally {
      await this.storage.discardUploads(photos);
    }
  }

  /** The author, or a stock ADMIN. Its photos go with it. */
  async removeReport(id: number, userId: number) {
    const report = await this.prisma.projectReport.findUnique({
      where: { id },
      include: reportInclude,
    });
    if (!report) throw new NotFoundException('Raporti nuk u gjet');
    if (report.authorId !== userId) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { stockRole: true },
      });
      if (user?.stockRole !== StockRole.ADMIN) {
        throw new ForbiddenException('Nuk keni leje për këtë veprim');
      }
    }
    await this.prisma.projectReport.delete({ where: { id } });
    await Promise.all(
      report.files.map((f) => this.storage.remove(f.storagePath)),
    );
    return this.toReport(report);
  }

  // ---------- Files ----------

  /** Documents: by category, then newest. Photos: newest first. */
  async findFiles(projectId: number, kind?: ProjectFileKind) {
    await this.assertProject(projectId);
    const files = await this.prisma.projectFile.findMany({
      where: { projectId, kind },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: fileInclude,
    });
    const documents = files
      .filter((f) => f.kind === ProjectFileKind.DOCUMENT)
      .sort((a, b) => {
        if (a.category === b.category) return 0; // keeps newest first
        if (a.category === null) return 1;
        if (b.category === null) return -1;
        return a.category.localeCompare(b.category, 'sq');
      });
    const photos = files.filter((f) => f.kind === ProjectFileKind.PHOTO);
    return [...documents, ...photos].map((f) => this.toFile(f));
  }

  async addFile(
    projectId: number,
    dto: UploadProjectFileDto,
    file: Express.Multer.File | undefined,
    userId: number,
  ) {
    try {
      await this.assertProject(projectId);
      if (!file) throw new BadRequestException('Zgjidhni një skedar');
      const [stored] = await this.storeAll(
        projectId,
        [file],
        dto.kind === ProjectFileKind.PHOTO,
      );
      try {
        const created = await this.prisma.$transaction(async (tx) => {
          const row = await tx.projectFile.create({
            data: {
              ...stored,
              projectId,
              kind: dto.kind,
              category: trimToNull(dto.category) ?? null,
              uploadedById: userId,
            },
            include: fileInclude,
          });
          await logActivity(
            tx,
            projectId,
            userId,
            dto.kind === ProjectFileKind.PHOTO
              ? `U ngarkua një foto: ${stored.name}`
              : `U ngarkua dokumenti: ${stored.name}`,
          );
          return row;
        });
        return this.toFile(created);
      } catch (error) {
        await this.storage.remove(stored.storagePath);
        throw error;
      }
    } finally {
      if (file) await this.storage.discardUploads([file]);
    }
  }

  async removeFile(id: number, userId: number) {
    const file = await this.prisma.projectFile.findUnique({
      where: { id },
      include: fileInclude,
    });
    if (!file) throw new NotFoundException('Skedari nuk u gjet');
    await this.prisma.$transaction(async (tx) => {
      await tx.projectFile.delete({ where: { id } });
      await logActivity(
        tx,
        file.projectId,
        userId,
        `U fshi skedari: ${file.name}`,
      );
    });
    await this.storage.remove(file.storagePath);
    return this.toFile(file);
  }

  /** The bytes behind a signed link (checked by the controller). */
  async fileContent(id: number, download: boolean) {
    const file = await this.prisma.projectFile.findUnique({ where: { id } });
    if (!file) throw new NotFoundException('Skedari nuk u gjet');
    const { stream, size } = await this.storage.open(file.storagePath);
    const inline = !download && SERVE_INLINE.test(file.mimeType);
    // ASCII fallback plus the real (UTF-8) name, per RFC 6266.
    const ascii = file.name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '');
    return {
      stream,
      size,
      mimeType: file.mimeType,
      disposition: `${inline ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    };
  }

  // ---------- History ----------

  /**
   * Newest first: the project's own activity, its stock requests, payments
   * on its invoices, and phase moves from before the workspace existed.
   */
  async history(projectId: number) {
    await this.assertProject(projectId);
    const [activities, requests, payments, phaseChanges, fazat] =
      await Promise.all([
        this.prisma.projectActivity.findMany({
          where: { projectId },
          include: { user: person },
        }),
        this.prisma.stockRequest.findMany({
          where: { projectId },
          include: {
            product: { select: { name: true, unit: true } },
            requestedBy: person,
            decidedBy: person,
            issuedBy: person,
          },
        }),
        this.prisma.payment.findMany({
          where: { invoice: { projectId } },
          select: { id: true, amountEur: true, createdAt: true },
        }),
        this.prisma.phaseChange.findMany({
          where: { projectId },
          include: { user: person },
        }),
        // Fazat dhe përgjegjësit: assignments, «E pashë», requests, decisions.
        fazatHistory(this.prisma, projectId),
      ]);

    type Entry = {
      date: Date;
      text: string;
      person: { id: number; fullName: string } | null;
    };
    const entries: Entry[] = activities.map((a) => ({
      date: a.createdAt,
      text: a.text,
      person: a.user,
    }));

    for (const r of requests) {
      const what = `${qty(r.quantity, r.product.unit)} ${r.product.name}`;
      entries.push({
        date: r.createdAt,
        text: `Kërkesë për material: ${what}`,
        person: r.requestedBy,
      });
      if (r.decidedAt && r.status === StockRequestStatus.REJECTED) {
        entries.push({
          date: r.decidedAt,
          text: `Kërkesa për material u refuzua: ${what}${r.rejectReason ? ` (${r.rejectReason})` : ''}`,
          person: r.decidedBy,
        });
      } else if (r.decidedAt) {
        entries.push({
          date: r.decidedAt,
          text: `Materiali u miratua: ${what}`,
          person: r.decidedBy,
        });
      }
      if (r.issuedAt) {
        entries.push({
          date: r.issuedAt,
          text: `Materiali doli nga depoja: ${what}`,
          person: r.issuedBy,
        });
      }
    }

    for (const p of payments) {
      entries.push({
        date: p.createdAt,
        text: `Pagesa u regjistrua: ${euro(p.amountEur)}`,
        person: null,
      });
    }

    // Phase moves are also written as activity since the workspace exists;
    // only the older ones (before the first activity line) are added here.
    const firstActivity = activities.reduce<Date | null>(
      (min, a) => (!min || a.createdAt < min ? a.createdAt : min),
      null,
    );
    for (const c of phaseChanges) {
      if (firstActivity && c.changedAt >= firstActivity) continue;
      entries.push({
        date: c.changedAt,
        text: c.fromPhase
          ? `Faza: ${phaseName(c.fromPhase)} → ${phaseName(c.toPhase)}`
          : `Projekti filloi në fazën ${phaseName(c.toPhase)}`,
        person: c.user,
      });
    }

    entries.push(...fazat);

    return entries.sort((a, b) => b.date.getTime() - a.date.getTime());
  }

  // ---------- One stage, everything in it ----------

  /**
   * What happened while the project was in `stage`: field reports,
   * material, documents, money, problems, the plan and every history
   * line, oldest first. The stage's time comes from the "Faza u
   * ndryshua" history lines (a stage visited twice has two periods); a
   * stage the project never reached has none, so nothing is listed.
   */
  async stageSummary(projectId: number, stage: ProjectStage) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { createdAt: true, stage: true, stageChangedAt: true },
    });
    if (!project)
      throw new NotFoundException(`Projekti ${projectId} nuk u gjet`);

    const moves = await this.prisma.projectActivity.findMany({
      where: { projectId, text: { startsWith: STAGE_MOVE_PREFIX } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { text: true, createdAt: true },
    });
    const periods = this.stagePeriods(project, moves).filter(
      (p) => p.stage === stage,
    );
    const empty = {
      field: [] as StageLine[],
      material: [] as StageLine[],
      documents: [] as StageLine[],
      money: [] as StageLine[],
      issues: [] as StageLine[],
      plan: [] as StageLine[],
      history: [] as StageLine[],
    };
    const result = {
      stage,
      periods: periods.map(({ from, to }) => ({ from, to })),
      sections: empty,
    };
    if (periods.length === 0) return result;

    // Timestamps fall in a period exactly; day-only things (a field
    // report's date, a payment day) count on the days at both ends.
    const inTime = (d: Date | null | undefined) =>
      !!d && periods.some((p) => d >= p.from && (!p.to || d < p.to));
    const inDays = (d: Date | null | undefined) => {
      if (!d) return false;
      const value = day(d);
      return periods.some(
        (p) =>
          value >= format(p.from, 'yyyy-MM-dd') &&
          (!p.to || value <= format(p.to, 'yyyy-MM-dd')),
      );
    };

    const [
      reports,
      fieldReports,
      requests,
      files,
      invoices,
      issues,
      events,
      activities,
    ] = await Promise.all([
      this.prisma.projectReport.findMany({
        where: { projectId },
        include: { author: person, _count: { select: { files: true } } },
      }),
      this.prisma.terreniReport.findMany({
        where: { projectId, deletedAt: null },
        include: {
          reporter: person,
          projectPhase: {
            select: {
              templatePhase: { select: { nr: true, shortTitle: true } },
            },
          },
        },
      }),
      this.prisma.stockRequest.findMany({
        where: { projectId },
        include: {
          product: { select: { name: true, unit: true } },
          requestedBy: person,
        },
      }),
      this.prisma.projectFile.findMany({
        where: {
          projectId,
          reportId: null,
          kind: { not: ProjectFileKind.VOICE },
        },
        include: fileInclude,
      }),
      this.prisma.invoice.findMany({
        where: { projectId },
        include: { payments: true, createdBy: person },
      }),
      this.prisma.projectIssue.findMany({
        where: { projectId },
        include: issueInclude,
      }),
      this.prisma.projectEvent.findMany({
        where: { projectId },
        include: { createdBy: person },
      }),
      this.prisma.projectActivity.findMany({
        where: { projectId },
        include: { user: person },
      }),
    ]);

    const s = result.sections;
    for (const r of reports.filter((r) => inTime(r.createdAt))) {
      s.field.push({
        date: r.createdAt.toISOString(),
        text: r.text,
        detail:
          r._count.files > 0
            ? `Raport nga terreni · ${r._count.files} skedarë`
            : 'Raport nga terreni',
        person: r.author,
        tone: null,
        source: 'REPORT',
      });
    }
    for (const r of fieldReports.filter((r) => inDays(r.reportDate))) {
      const status = FIELD_STATUS[r.status];
      const phase = r.projectPhase.templatePhase;
      const problem = r.hasProblem ? r.problemText?.trim() || 'po' : null;
      s.field.push({
        date: day(r.reportDate),
        text: r.note?.trim() || `Raport nga terreni · faza ${phase.nr}`,
        detail: `Faza ${phase.nr} ${phase.shortTitle} · ${status.label}${problem ? ` · Problem: ${problem}` : ''}`,
        person: r.reporter,
        tone: problem ? 'danger' : status.tone,
        source: 'FIELD_REPORT',
      });
    }
    for (const r of requests.filter(
      (r) => inTime(r.createdAt) || inTime(r.decidedAt) || inTime(r.issuedAt),
    )) {
      const status = REQUEST_STATUS[r.status];
      s.material.push({
        date: r.createdAt.toISOString(),
        text: `${qty(r.quantity, r.product.unit)} ${r.product.name}`,
        detail:
          r.status === StockRequestStatus.REJECTED && r.rejectReason
            ? `${status.label}: ${r.rejectReason}`
            : status.label,
        person: r.requestedBy,
        tone: status.tone,
      });
    }
    for (const f of files.filter((f) => inTime(f.createdAt))) {
      s.documents.push({
        date: f.createdAt.toISOString(),
        text: f.name,
        detail:
          f.category ??
          (f.kind === ProjectFileKind.PHOTO ? 'Foto' : 'Dokument'),
        person: f.uploadedBy,
        tone: null,
      });
    }
    for (const inv of invoices) {
      if (!inv.cancelledAt && inDays(inv.issuedAt)) {
        s.money.push({
          date: day(inv.issuedAt),
          text: `Fatura ${inv.number}: ${euro(inv.amountEur)}`,
          detail: inv.description,
          person: inv.createdBy,
          tone: null,
        });
      }
      for (const p of inv.payments.filter((p) => inDays(p.paidAt))) {
        s.money.push({
          date: day(p.paidAt),
          text: `Pagesë: ${euro(p.amountEur)}`,
          detail: p.note ?? `Për faturën ${inv.number}`,
          person: null,
          tone: 'success',
        });
      }
    }
    for (const i of issues.filter(
      (i) => inTime(i.createdAt) || inTime(i.resolvedAt),
    )) {
      const resolved = i.status === IssueStatus.RESOLVED;
      s.issues.push({
        date: i.createdAt.toISOString(),
        text: i.title,
        detail: resolved
          ? `U zgjidh${i.resolution ? `: ${i.resolution}` : ''}`
          : (i.detail ?? 'Ende e hapur'),
        person: i.createdBy,
        tone: resolved ? 'success' : 'danger',
      });
    }
    for (const e of events.filter((e) => inDays(e.date))) {
      s.plan.push({
        date: day(e.date),
        text: e.time ? `${e.time} · ${e.title}` : e.title,
        detail: e.note,
        person: e.createdBy,
        tone: EVENT_STATUS[e.status],
      });
    }
    for (const a of activities.filter((a) => inTime(a.createdAt))) {
      s.history.push({
        date: a.createdAt.toISOString(),
        text: a.text,
        detail: null,
        person: a.user,
        tone: null,
      });
    }
    for (const lines of Object.values(s)) {
      lines.sort((a, b) => a.date.localeCompare(b.date));
    }
    return result;
  }

  /** The stage as a PDF: checklist, notes and stageSummary's sections. */
  async stagePdf(projectId: number, stage: ProjectStage) {
    const [summary, project, checklist, notes] = await Promise.all([
      this.stageSummary(projectId, stage),
      this.prisma.project.findUniqueOrThrow({
        where: { id: projectId },
        select: {
          code: true,
          title: true,
          stage: true,
          location: true,
          partner: { select: { name: true } },
          manager: { select: { fullName: true } },
        },
      }),
      this.prisma.projectChecklistItem.findMany({
        where: { projectId, stage },
        orderBy: [{ position: 'asc' }, { id: 'asc' }],
        include: checklistInclude,
      }),
      this.prisma.projectStageNote.findMany({
        where: { projectId, stage },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        include: stageNoteInclude,
      }),
    ]);
    const meta = STAGE_BY_KEY[stage];
    const current = STAGE_BY_KEY[project.stage].number;
    const s = summary.sections;
    const data = {
      project: {
        code: project.code,
        title: project.title,
        client: project.partner.name,
        location: project.location,
        manager: project.manager?.fullName ?? null,
      },
      stage: {
        number: meta.number,
        label: meta.label,
        total: Object.keys(STAGE_BY_KEY).length,
      },
      // For the 9-stage strip at the top.
      stages: Object.values(STAGE_BY_KEY)
        .sort((a, b) => a.number - b.number)
        .map((m) => m.label),
      currentNumber: current,
      state:
        meta.number < current
          ? ('done' as const)
          : meta.number === current
            ? ('current' as const)
            : ('future' as const),
      periods: summary.periods,
      checklist: checklist.map((c) => ({
        label: c.label,
        state: c.state,
        note: c.note,
        doneAt: c.doneAt,
        doneBy: c.doneBy,
      })),
      notes: notes.map((n) => ({
        text: n.text,
        author: n.author,
        createdAt: n.createdAt,
      })),
      sections: [
        { title: 'Terreni', lines: s.field },
        { title: 'Materiali', lines: s.material },
        { title: 'Dokumentet', lines: s.documents },
        { title: 'Paratë', lines: s.money },
        { title: 'Problemet', lines: s.issues },
        { title: 'Plani', lines: s.plan },
      ],
    };
    return {
      buffer: await buildStagePdf(data),
      filename: stagePdfFileName(data),
    };
  }

  /**
   * Every stretch of time in one stage, read from the stage-move lines:
   * it starts in the first move's "from" stage when the project was
   * created and ends in the current stage, still open.
   */
  private stagePeriods(
    project: { createdAt: Date; stage: ProjectStage; stageChangedAt: Date },
    moves: { text: string; createdAt: Date }[],
  ) {
    const parsed = moves
      .map((m) => ({ at: m.createdAt, move: parseStageMove(m.text) }))
      .filter((m) => m.move !== null);
    const periods: (StagePeriod & { stage: ProjectStage })[] = [];
    let stage = parsed[0]?.move?.from ?? project.stage;
    let from = project.createdAt;
    for (const { at, move } of parsed) {
      periods.push({ stage, from, to: at });
      stage = move!.to;
      from = at;
    }
    if (stage !== project.stage) {
      // The lines miss the last move (older data): it happened at
      // stageChangedAt.
      periods.push({ stage, from, to: project.stageChangedAt });
      stage = project.stage;
      from = project.stageChangedAt;
    }
    periods.push({ stage, from, to: null });
    return periods;
  }

  // ---------- Helpers ----------

  private async storeAll(
    projectId: number,
    files: Express.Multer.File[],
    imagesOnly: boolean,
  ) {
    const stored: StoredFile[] = [];
    try {
      for (const f of files) {
        stored.push(await this.storage.store(projectId, f, imagesOnly));
      }
      return stored;
    } catch (error) {
      await Promise.all(stored.map((f) => this.storage.remove(f.storagePath)));
      throw error;
    }
  }

  private toFile(f: FileRow) {
    return {
      id: f.id,
      kind: f.kind,
      category: f.category,
      name: f.name,
      mimeType: f.mimeType,
      size: f.size,
      ...this.storage.signedUrls(f.id),
      uploadedBy: f.uploadedBy,
      reportId: f.reportId,
      createdAt: f.createdAt,
    };
  }

  private toReport(r: ReportRow) {
    const voice = r.files.find((f) => f.kind === ProjectFileKind.VOICE);
    return {
      id: r.id,
      text: r.text,
      author: r.author,
      createdAt: r.createdAt,
      photos: r.files
        .filter((f) => f.kind === ProjectFileKind.PHOTO)
        .map((f) => this.toFile(f)),
      // From the engineer's field report ("Terreni"), if one was recorded.
      voice: voice ? this.toFile(voice) : null,
      voiceSeconds: r.voiceSeconds,
    };
  }

  private async assertProject(id: number) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!project) throw new NotFoundException(`Projekti ${id} nuk u gjet`);
  }

  private required(value: string, message: string) {
    const trimmed = value.trim();
    if (!trimmed) throw new BadRequestException(message);
    return trimmed;
  }
}
