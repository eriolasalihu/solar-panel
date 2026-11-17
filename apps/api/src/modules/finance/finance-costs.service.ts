import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FinanceCostKind, Prisma } from '@prisma/client';
import { trimToNull } from '../../common/normalize';
import { PrismaService } from '../../database/prisma.service';
import { ProjectFilesStorage } from '../../integrations/storage/project-files.storage';
import { UrlSigner } from '../../integrations/storage/url-signer';
import { CreateCostDto, UpdateCostDto } from './dto/cost.dto';

const URL_PURPOSE = 'finance-cost-file';
const URL_TTL_SECONDS = 12 * 60 * 60; // like the project files
/** Shown in the browser; anything else (Word, Excel) downloads. */
const SERVE_INLINE = /^(application\/pdf|image\/(jpeg|png|webp))$/;

const include = {
  project: { select: { id: true, title: true } },
  createdBy: { select: { id: true, fullName: true } },
} as const;

type CostRow = Prisma.FinanceCostGetPayload<{ include: typeof include }>;

const day = (date: Date | null) =>
  date ? date.toISOString().slice(0, 10) : null;
const toDay = (value: string) => new Date(`${value}T00:00:00Z`);
/** undefined = leave, null = clear, a day = set. */
const dayField = (value?: string | null) =>
  value === undefined ? undefined : value === null ? null : toDay(value);
const sum = (rows: CostRow[]) =>
  Math.round(rows.reduce((total, r) => total + Number(r.amountEur), 0) * 100) /
  100;

/** "finance/costs/12": the paper of one cost. */
const fileDir = (id: number) => `finance/costs/${id}`;

// Money ACE pays out: the bills it receives ("faturat e marra") and its
// expenses ("shpenzimet"), each with its paper (PDF, photo) when there is
// one. Financa and the admins only (FinanceAccessGuard).
@Injectable()
export class FinanceCostsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: ProjectFilesStorage,
    private readonly signer: UrlSigner,
  ) {}

  /** One kind, newest first, with the totals of what is listed. */
  async list(kind: FinanceCostKind, from?: string, to?: string) {
    const rows = await this.prisma.financeCost.findMany({
      where: {
        kind,
        date: {
          ...(from && { gte: toDay(from) }),
          ...(to && { lte: toDay(to) }),
        },
      },
      include,
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
    });
    const unpaid = rows.filter((r) => r.paidAt === null);
    return {
      items: rows.map((r) => this.view(r)),
      totals: {
        count: rows.length,
        totalEur: sum(rows),
        // Only bills can wait to be paid.
        unpaidEur: kind === FinanceCostKind.BILL ? sum(unpaid) : 0,
        unpaidCount: kind === FinanceCostKind.BILL ? unpaid.length : 0,
      },
    };
  }

  async create(dto: CreateCostDto, userId: number) {
    await this.checkProject(dto.projectId);
    const bill = dto.kind === FinanceCostKind.BILL;
    const row = await this.prisma.financeCost.create({
      data: {
        kind: dto.kind,
        date: toDay(dto.date),
        amountEur: dto.amountEur,
        category: dto.category,
        party: trimToNull(dto.party) ?? null,
        documentNumber: trimToNull(dto.documentNumber) ?? null,
        description: trimToNull(dto.description) ?? null,
        dueDate: bill && dto.dueDate ? toDay(dto.dueDate) : null,
        // An expense is paid the day it is made.
        paidAt: bill
          ? dto.paidAt
            ? toDay(dto.paidAt)
            : null
          : toDay(dto.date),
        projectId: dto.projectId ?? null,
        createdById: userId,
      },
      include,
    });
    return this.view(row);
  }

  async update(id: number, dto: UpdateCostDto) {
    const before = await this.find(id);
    await this.checkProject(dto.projectId);
    const bill = before.kind === FinanceCostKind.BILL;
    const row = await this.prisma.financeCost.update({
      where: { id },
      data: {
        date: dto.date ? toDay(dto.date) : undefined,
        amountEur: dto.amountEur,
        category: dto.category,
        party: trimToNull(dto.party),
        documentNumber: trimToNull(dto.documentNumber),
        description: trimToNull(dto.description),
        dueDate: bill ? dayField(dto.dueDate) : undefined,
        paidAt: bill
          ? dayField(dto.paidAt)
          : dto.date
            ? toDay(dto.date)
            : undefined,
        projectId: dto.projectId,
      },
      include,
    });
    return this.view(row);
  }

  /** Deletes the cost; its paper goes to the trash (undo brings it back). */
  async remove(id: number) {
    const row = await this.find(id);
    await this.prisma.financeCost.delete({ where: { id } });
    if (row.storagePath) await this.files.remove(row.storagePath);
    return { id };
  }

  /** Keeps the paper (PDF, image, Word, Excel) on the cost, replacing one. */
  async attach(id: number, file: Express.Multer.File) {
    const before = await this.prisma.financeCost.findUnique({ where: { id } });
    if (!before) {
      await this.files.discardUploads([file]);
      throw new NotFoundException('Regjistrimi nuk u gjet');
    }
    const stored = await this.files.storeIn(fileDir(id), file, 'document');
    try {
      const row = await this.prisma.financeCost.update({
        where: { id },
        data: {
          fileName: stored.name,
          storagePath: stored.storagePath,
          fileMime: stored.mimeType,
          fileSize: stored.size,
        },
        include,
      });
      if (before.storagePath) await this.files.remove(before.storagePath);
      return this.view(row);
    } catch (error) {
      await this.files.remove(stored.storagePath).catch(() => undefined);
      throw error;
    }
  }

  async detach(id: number) {
    const before = await this.find(id);
    const row = await this.prisma.financeCost.update({
      where: { id },
      data: {
        fileName: null,
        storagePath: null,
        fileMime: null,
        fileSize: null,
      },
      include,
    });
    if (before.storagePath) await this.files.remove(before.storagePath);
    return this.view(row);
  }

  verify(id: number, exp?: string, sig?: string) {
    return this.signer.verify(URL_PURPOSE, id, exp, sig);
  }

  /** The paper; PDF and images open in the browser unless `download`. */
  async content(id: number, download: boolean) {
    const row = await this.prisma.financeCost.findUnique({
      where: { id },
      select: { storagePath: true, fileMime: true, fileName: true },
    });
    if (!row?.storagePath || !row.fileMime || !row.fileName) {
      throw new NotFoundException('Dokumenti nuk u gjet');
    }
    const { stream, size } = await this.files.open(row.storagePath);
    const inline = !download && SERVE_INLINE.test(row.fileMime);
    // ASCII fallback plus the real (UTF-8) name, per RFC 6266.
    const ascii = row.fileName
      .replace(/[^\x20-\x7e]/g, '_')
      .replace(/["\\]/g, '');
    return {
      stream,
      size,
      mimeType: row.fileMime,
      disposition: `${inline ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(row.fileName)}`,
    };
  }

  private async find(id: number) {
    const row = await this.prisma.financeCost.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Regjistrimi nuk u gjet');
    return row;
  }

  private async checkProject(projectId?: number | null) {
    if (projectId == null) return;
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true },
    });
    if (!project) throw new BadRequestException('Projekti nuk u gjet');
  }

  private view(r: CostRow) {
    let file: {
      name: string;
      mimeType: string | null;
      size: number | null;
      url: string;
      downloadUrl: string;
    } | null = null;
    if (r.storagePath && r.fileName) {
      const exp = this.signer.expiry(URL_TTL_SECONDS);
      const url = `/finance/costs/${r.id}/file/content?${this.signer.query(URL_PURPOSE, r.id, exp)}`;
      file = {
        name: r.fileName,
        mimeType: r.fileMime,
        size: r.fileSize,
        url,
        downloadUrl: `${url}&download=1`,
      };
    }
    return {
      id: r.id,
      kind: r.kind,
      date: day(r.date) as string,
      amountEur: Number(r.amountEur),
      category: r.category,
      party: r.party,
      documentNumber: r.documentNumber,
      description: r.description,
      dueDate: day(r.dueDate),
      paidAt: day(r.paidAt),
      project: r.project,
      createdBy: r.createdBy,
      createdAt: r.createdAt,
      file,
    };
  }
}
