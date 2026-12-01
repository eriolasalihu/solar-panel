import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FinanceDocumentType, Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { ProjectFilesStorage } from '../../../integrations/storage/project-files.storage';
import { UrlSigner } from '../../../integrations/storage/url-signer';
import { CancelDto } from './dto/contracts.dto';
import { fromCents, toCents } from './engine';
import { financeAudit } from './finance-audit';
import { FinanceUser } from './finance-v2.access';
import { dayDate, isoDay } from './finance-v2.money';

// Dokumentet (8.11): every finance file stored once, linked to its records,
// served only through signed, expiring links. Nothing is removed: a wrong
// upload is cancelled with a note (the file stays).

const URL_PURPOSE = 'finance-document';
const URL_TTL_SECONDS = 12 * 60 * 60;
const SERVE_INLINE = /^(application\/pdf|image\/)/;
const DIR = 'finance/documents';

export interface UploadMeta {
  type: FinanceDocumentType;
  docDate?: string | null;
  partnerId?: number | null;
  projectId?: number | null;
  amountCents?: number | null;
}

const docInclude = { links: true } satisfies Prisma.FinanceDocumentInclude;
type DocRow = Prisma.FinanceDocumentGetPayload<{ include: typeof docInclude }>;

@Injectable()
export class FinanceDocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: ProjectFilesStorage,
    private readonly signer: UrlSigner,
  ) {}

  view(d: DocRow) {
    const exp = this.signer.expiry(URL_TTL_SECONDS);
    const url = `/finance/v2/documents/${d.id}/content?${this.signer.query(URL_PURPOSE, d.id, exp)}`;
    return {
      id: d.id,
      type: d.type,
      fileName: d.fileName,
      mimeType: d.fileMime,
      size: d.fileSize,
      docDate: isoDay(d.docDate),
      partnerId: d.partnerId,
      projectId: d.projectId,
      amountCents: d.amountEur != null ? toCents(d.amountEur) : null,
      uploadedById: d.uploadedById,
      createdAt: d.createdAt,
      cancelledAt: d.cancelledAt,
      cancelNote: d.cancelNote,
      links: d.links.map((l) => ({
        recordType: l.recordType,
        recordId: l.recordId,
      })),
      url,
      downloadUrl: `${url}&download=1`,
    };
  }

  async upload(
    file: Express.Multer.File,
    meta: UploadMeta,
    actor: FinanceUser,
  ) {
    if (!Object.values(FinanceDocumentType).includes(meta.type)) {
      await this.files.discardUploads([file]);
      throw new BadRequestException('Lloji i dokumentit nuk njihet');
    }
    const stored = await this.files.storeIn(DIR, file, 'document');
    try {
      const doc = await this.prisma.$transaction(async (tx) => {
        const d = await tx.financeDocument.create({
          data: {
            type: meta.type,
            storagePath: stored.storagePath,
            fileName: stored.name,
            fileMime: stored.mimeType,
            fileSize: stored.size,
            docDate: dayDate(meta.docDate),
            partnerId: meta.partnerId ?? null,
            projectId: meta.projectId ?? null,
            amountEur:
              meta.amountCents != null ? fromCents(meta.amountCents) : null,
            uploadedById: actor.id,
          },
          include: docInclude,
        });
        await financeAudit(tx, {
          tableName: 'FinanceDocument',
          rowId: d.id,
          action: 'document.uploaded',
          actorId: actor.id,
          projectId: d.projectId,
          after: { type: d.type, fileName: d.fileName, size: d.fileSize },
        });
        return d;
      });
      return this.view(doc);
    } catch (error) {
      await this.files.remove(stored.storagePath).catch(() => undefined);
      throw error;
    }
  }

  async link(
    documentId: number,
    recordType: string,
    recordId: number,
    actor: FinanceUser,
  ) {
    const doc = await this.prisma.financeDocument.findFirst({
      where: { id: documentId, cancelledAt: null },
    });
    if (!doc) throw new NotFoundException('Dokumenti nuk u gjet');
    await this.prisma.$transaction(async (tx) => {
      await tx.financeDocumentLink.upsert({
        where: {
          documentId_recordType_recordId: { documentId, recordType, recordId },
        },
        create: { documentId, recordType, recordId },
        update: {},
      });
      await financeAudit(tx, {
        tableName: 'FinanceDocumentLink',
        rowId: `${documentId}:${recordType}:${recordId}`,
        action: 'document.linked',
        actorId: actor.id,
      });
    });
    return this.get(documentId);
  }

  async get(id: number) {
    const d = await this.prisma.financeDocument.findUnique({
      where: { id },
      include: docInclude,
    });
    if (!d) throw new NotFoundException('Dokumenti nuk u gjet');
    return this.view(d);
  }

  async list(type?: FinanceDocumentType) {
    const rows = await this.prisma.financeDocument.findMany({
      where: { cancelledAt: null, ...(type ? { type } : {}) },
      include: docInclude,
      orderBy: { createdAt: 'desc' },
    });
    return this.withNames(rows);
  }

  /**
   * The list's names (page 17): the project, who uploaded it and each linked
   * record by its number (KT-2026-004, PD-2601, …) instead of "1 lidhje".
   */
  private async withNames(rows: DocRow[]) {
    const ids = (type: string) => [
      ...new Set(
        rows.flatMap((d) =>
          d.links.filter((l) => l.recordType === type).map((l) => l.recordId),
        ),
      ),
    ];
    const projectIds = [
      ...new Set(rows.map((d) => d.projectId).filter((x) => x != null)),
    ];
    const userIds = [
      ...new Set(rows.map((d) => d.uploadedById).filter((x) => x != null)),
    ];
    const [projects, users, contracts, invoices, bills, loans, suppliers] =
      await Promise.all([
        this.prisma.project.findMany({
          where: { id: { in: projectIds } },
          select: { id: true, title: true },
        }),
        this.prisma.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true, fullName: true },
        }),
        this.prisma.financeContract.findMany({
          where: { id: { in: ids('FinanceContract') } },
          select: { id: true, number: true, projectId: true },
        }),
        this.prisma.invoice.findMany({
          where: { id: { in: ids('Invoice') } },
          select: { id: true, prodataNo: true, projectId: true },
        }),
        this.prisma.financeBill.findMany({
          where: { id: { in: ids('FinanceBill') } },
          select: { id: true, supplierNo: true, projectId: true },
        }),
        this.prisma.financeLoan.findMany({
          where: { id: { in: ids('FinanceLoan') } },
          select: { id: true, bank: true },
        }),
        this.prisma.supplier.findMany({
          where: { id: { in: ids('Supplier') } },
          select: { id: true, name: true },
        }),
      ]);
    const byId = <T extends { id: number }>(list: T[]) =>
      new Map(list.map((x) => [x.id, x]));
    const P = byId(projects);
    const U = byId(users);
    const C = byId(contracts);
    const I = byId(invoices);
    const B = byId(bills);
    const L = byId(loans);
    const S = byId(suppliers);
    const record = (type: string, id: number) => {
      if (type === 'FinanceContract') {
        const c = C.get(id);
        return c ? { label: c.number, projectId: c.projectId } : null;
      }
      if (type === 'Invoice') {
        const i = I.get(id);
        return i
          ? {
              label: i.prodataNo ?? 'pa numër të Pro-Data-s',
              projectId: i.projectId,
            }
          : null;
      }
      if (type === 'FinanceBill') {
        const b = B.get(id);
        return b ? { label: b.supplierNo, projectId: b.projectId } : null;
      }
      if (type === 'FinanceLoan') {
        const l = L.get(id);
        return l ? { label: `Kredia · ${l.bank}`, projectId: null } : null;
      }
      if (type === 'Supplier') {
        const s = S.get(id);
        return s ? { label: s.name, projectId: null } : null;
      }
      if (type === 'FinanceBankImport')
        return { label: 'Importi i bankës', projectId: null };
      return null;
    };
    return rows.map((d) => {
      const links = d.links.map((l) => ({
        recordType: l.recordType,
        recordId: l.recordId,
        label: record(l.recordType, l.recordId)?.label ?? null,
      }));
      // A file with no project of its own takes its record's project.
      const projectId =
        d.projectId ??
        d.links
          .map((l) => record(l.recordType, l.recordId)?.projectId ?? null)
          .find((x) => x != null) ??
        null;
      return {
        ...this.view(d),
        links,
        projectId,
        projectTitle:
          projectId != null ? (P.get(projectId)?.title ?? null) : null,
        uploadedByName:
          d.uploadedById != null
            ? (U.get(d.uploadedById)?.fullName ?? null)
            : null,
      };
    });
  }

  /** The files linked to one record (an invoice, a contract, …). */
  async forRecord(recordType: string, recordId: number) {
    const rows = await this.prisma.financeDocument.findMany({
      where: { cancelledAt: null, links: { some: { recordType, recordId } } },
      include: docInclude,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((d) => this.view(d));
  }

  async cancel(id: number, dto: CancelDto, actor: FinanceUser) {
    const d = await this.prisma.financeDocument.findFirst({
      where: { id, cancelledAt: null },
    });
    if (!d) throw new NotFoundException('Dokumenti nuk u gjet');
    await this.prisma.$transaction(async (tx) => {
      await tx.financeDocument.update({
        where: { id },
        data: {
          cancelledAt: new Date(),
          cancelledById: actor.id,
          cancelNote: dto.note.trim(),
        },
      });
      await financeAudit(tx, {
        tableName: 'FinanceDocument',
        rowId: id,
        action: 'document.cancelled',
        actorId: actor.id,
        note: dto.note,
      });
    });
  }

  /**
   * "Mungojnë" (8.11): records that should have a file and do not. Phase 1:
   * client invoices and active contracts; bills and the loan come later.
   */
  async missing() {
    const linked = (recordType: string) =>
      this.prisma.financeDocumentLink
        .findMany({
          where: { recordType, document: { cancelledAt: null } },
          select: { recordId: true },
        })
        .then((rows) => new Set(rows.map((r) => r.recordId)));
    const [
      invoiceIds,
      contractIds,
      billIds,
      loanIds,
      invoices,
      contracts,
      bills,
      loans,
    ] = await Promise.all([
      linked('Invoice'),
      linked('FinanceContract'),
      linked('FinanceBill'),
      linked('FinanceLoan'),
      this.prisma.invoice.findMany({
        where: { cancelledAt: null },
        select: {
          id: true,
          prodataNo: true,
          number: true,
          amountEur: true,
          project: { select: { title: true } },
        },
      }),
      this.prisma.financeContract.findMany({
        where: { cancelledAt: null, status: 'ACTIVE' },
        select: {
          id: true,
          number: true,
          project: { select: { title: true } },
        },
      }),
      this.prisma.financeBill.findMany({
        where: { cancelledAt: null },
        select: {
          id: true,
          supplierNo: true,
          grossEur: true,
          legacyParty: true,
          supplier: { select: { name: true } },
        },
      }),
      this.prisma.financeLoan.findMany({
        where: { cancelledAt: null, active: true },
        select: { id: true, bank: true },
      }),
    ]);
    return [
      ...invoices
        .filter((i) => !invoiceIds.has(i.id))
        .map((i) => ({
          kind: 'client_invoice' as const,
          recordType: 'Invoice',
          recordId: i.id,
          title: `Faturë klienti pa PDF · ${i.prodataNo ?? 'pa numër të Pro-Data-s'}`,
          detail: i.project?.title ?? null,
          amountCents: toCents(i.amountEur),
        })),
      ...contracts
        .filter((c) => !contractIds.has(c.id))
        .map((c) => ({
          kind: 'contract' as const,
          recordType: 'FinanceContract',
          recordId: c.id,
          title: 'Kontratë pa skedarin e nënshkruar',
          detail: `${c.number}${c.project ? ` · ${c.project.title}` : ''}`,
          amountCents: null as number | null,
        })),
      ...bills
        .filter((b) => !billIds.has(b.id))
        .map((b) => ({
          kind: 'bill' as const,
          recordType: 'FinanceBill',
          recordId: b.id,
          title: `Faturë e marrë pa skedar · ${b.supplierNo}`,
          detail: b.supplier?.name ?? b.legacyParty ?? null,
          amountCents: toCents(b.grossEur) as number | null,
        })),
      ...loans
        .filter((l) => !loanIds.has(l.id))
        .map((l) => ({
          kind: 'loan' as const,
          recordType: 'FinanceLoan',
          recordId: l.id,
          title: 'Kredi pa planin e amortizimit',
          detail: l.bank,
          amountCents: null as number | null,
        })),
    ];
  }

  verify(id: number, exp?: string, sig?: string) {
    return this.signer.verify(URL_PURPOSE, id, exp, sig);
  }

  async content(id: number, download: boolean) {
    const row = await this.prisma.financeDocument.findUnique({
      where: { id },
      select: { storagePath: true, fileMime: true, fileName: true },
    });
    if (!row) throw new NotFoundException('Dokumenti nuk u gjet');
    const { stream, size } = await this.files.open(row.storagePath);
    const inline = !download && SERVE_INLINE.test(row.fileMime);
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

  /** The stored bytes, for the assistant to read. */
  async bytes(id: number): Promise<{ data: Buffer; mimeType: string }> {
    const row = await this.prisma.financeDocument.findUnique({
      where: { id },
      select: { storagePath: true, fileMime: true },
    });
    if (!row) throw new NotFoundException('Dokumenti nuk u gjet');
    const { stream } = await this.files.open(row.storagePath);
    const chunks: Buffer[] = [];
    for await (const chunk of stream as AsyncIterable<Buffer | string>)
      chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
    return { data: Buffer.concat(chunks), mimeType: row.fileMime };
  }
}
