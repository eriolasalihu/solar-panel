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
  StockRequestStatus,
  StockRole,
} from '@prisma/client';
import { trimToNull } from '../common/normalize';
import { phaseName, STAGE_BY_KEY } from '../common/phases';
import { PrismaService } from '../prisma/prisma.service';
import { qty, toDay } from '../stock/stock.utils';
import {
  CreateChecklistItemDto,
  UpdateChecklistItemDto,
} from './dto/checklist.dto';
import { CreateProjectEventDto, UpdateProjectEventDto } from './dto/event.dto';
import { CreateProjectIssueDto, UpdateProjectIssueDto } from './dto/issue.dto';
import { CreateProjectReportDto, UploadProjectFileDto } from './dto/upload.dto';
import {
  MAX_REPORT_PHOTOS,
  ProjectFilesStorage,
  StoredFile,
} from './project-files.storage';
import {
  checklistInclude,
  dmy,
  issueInclude,
  logActivity,
  person,
  toChecklistItem,
  toEvent,
  toIssue,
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

const SERVE_INLINE = /^(image\/|audio\/|application\/pdf$)/;

// Everything that happens inside one project: checklists, the plan
// (events), problems, field reports with photos, documents and history.
// Every change also writes a ProjectActivity line.
@Injectable()
export class ProjectWorkService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: ProjectFilesStorage,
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
          `U shënua: ${updated.label}`,
        );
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
    const [activities, requests, payments, phaseChanges] = await Promise.all([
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

    return entries.sort((a, b) => b.date.getTime() - a.date.getTime());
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
