import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  FinanceContractType,
  FinanceCreditDirection,
  FinanceReceiptSource,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { CancelDto } from './dto/contracts.dto';
import {
  CreateLooseReceiptDto,
  CreateReceiptDto,
  CreateSalesInvoiceDto,
  SetProdataNoDto,
} from './dto/invoices.dto';
import { CreditNoteDto } from './dto/money-out.dto';
import { linkDocument } from './finance-bills.service';
import {
  billArithmeticOk,
  daysBetween,
  fromCents,
  overInvoicedCents,
  toCents,
} from './engine';
import { financeAudit } from './finance-audit';
import { FinanceUser } from './finance-v2.access';
import {
  dayDate,
  installmentView,
  invoiceView,
  invoiceWithPayments,
  isoDay,
} from './finance-v2.money';

export const INVOICE_NOT_FOUND = 'Fatura nuk u gjet';

const listInclude = {
  ...invoiceWithPayments,
  partner: { select: { id: true, name: true } },
  project: {
    select: {
      id: true,
      title: true,
      code: true,
      partner: { select: { id: true, name: true } },
    },
  },
  installment: {
    select: {
      id: true,
      no: true,
      label: true,
      shareBp: true,
      expectedOn: true,
      contract: { select: { id: true, number: true } },
    },
  },
} satisfies Prisma.InvoiceInclude;

type ListRow = Prisma.InvoiceGetPayload<{ include: typeof listInclude }>;

export interface SaveWarning {
  kind: 'over_installment' | 'over_contract' | 'totals' | 'lines';
  cents?: number;
}

@Injectable()
export class FinanceInvoicesService {
  constructor(private readonly prisma: PrismaService) {}

  row(i: ListRow) {
    const partner = i.partner ?? i.project?.partner ?? null;
    return {
      id: i.id,
      prodataNo: i.prodataNo,
      /** Migrated from the live Financa without a Pro-Data number. */
      missingProdataNo: i.prodataNo == null,
      issuedOn: isoDay(i.issuedAt),
      description: i.description,
      partner,
      project: i.project
        ? { id: i.project.id, title: i.project.title, code: i.project.code }
        : null,
      installment: i.installment
        ? {
            id: i.installment.id,
            no: i.installment.no,
            label: i.installment.label,
            shareBp: i.installment.shareBp,
            contract: i.installment.contract,
          }
        : null,
      /** "Pritet": the invoice's expected date, else its këst's. */
      expectedOn: isoDay(i.expectedOn ?? i.installment?.expectedOn ?? null),
      netCents: i.netEur != null ? toCents(i.netEur) : null,
      vatCents: i.vatEur != null ? toCents(i.vatEur) : null,
      cancelledAt: i.cancelledAt,
      cancelNote: i.cancelNote,
      payments: i.payments.map((p) => ({
        id: p.id,
        paidOn: isoDay(p.paidAt),
        amountCents: toCents(p.amountEur),
        source: p.source,
        note: p.note,
      })),
      ...invoiceView(i),
    };
  }

  async list() {
    const rows = await this.prisma.invoice.findMany({
      include: listInclude,
      orderBy: [{ issuedAt: 'desc' }, { id: 'desc' }],
    });
    return rows.map((i) => this.row(i));
  }

  async get(id: number) {
    const i = await this.prisma.invoice.findUnique({
      where: { id },
      include: listInclude,
    });
    if (!i) throw new NotFoundException(INVOICE_NOT_FOUND);
    return this.row(i);
  }

  /**
   * Saves an invoice that Pro-Data issued (rule A-1: the app never issues
   * one). Over-invoicing and arithmetic problems are warnings, never blocks.
   */
  async create(dto: CreateSalesInvoiceDto, actor: FinanceUser) {
    const warnings: SaveWarning[] = [];
    const arithmetic = billArithmeticOk({
      netCents: dto.netCents,
      vatCents: dto.grossCents - dto.netCents,
      grossCents: dto.grossCents,
      lineNetsCents: dto.lines?.map((l) => l.netCents),
    });
    const expectedVat = Math.round((dto.netCents * dto.vatBp) / 10_000);
    if (Math.abs(dto.grossCents - dto.netCents - expectedVat) > 1)
      warnings.push({ kind: 'totals' });
    if (!arithmetic.lines) warnings.push({ kind: 'lines' });

    let partnerId = dto.partnerId ?? null;
    let projectId = dto.projectId ?? null;
    if (dto.installmentId != null) {
      const k = await this.prisma.financeInstallment.findFirst({
        where: {
          id: dto.installmentId,
          cancelledAt: null,
          contract: { cancelledAt: null },
        },
        include: {
          invoices: { include: invoiceWithPayments },
          contract: {
            include: {
              annexes: { where: { cancelledAt: null } },
              installments: {
                where: { cancelledAt: null },
                include: { invoices: { include: invoiceWithPayments } },
              },
            },
          },
        },
      });
      if (!k) throw new NotFoundException('Kësti nuk u gjet');
      if (k.contract.type !== FinanceContractType.CLIENT)
        throw new BadRequestException(
          'Kësti nuk është i një kontrate me klientin',
        );
      partnerId = k.contract.partnerId;
      projectId = k.contract.projectId;
      const kView = installmentView(k);
      const overK = overInvoicedCents(
        kView.amountGrossCents,
        kView.invoicedGrossCents + dto.grossCents,
      );
      if (overK > 0) warnings.push({ kind: 'over_installment', cents: overK });
      const contractGross =
        toCents(k.contract.grossEur) +
        k.contract.annexes.reduce(
          (a, x) =>
            a +
            Math.round(
              (toCents(x.netChangeEur) * (10_000 + k.contract.vatBp)) / 10_000,
            ),
          0,
        );
      const contractInvoiced = k.contract.installments.reduce(
        (a, x) => a + installmentView(x).invoicedGrossCents,
        0,
      );
      const overC = overInvoicedCents(
        contractGross,
        contractInvoiced + dto.grossCents,
      );
      if (overC > 0) warnings.push({ kind: 'over_contract', cents: overC });
    }
    if (partnerId == null && projectId != null) {
      const p = await this.prisma.project.findUnique({
        where: { id: projectId },
        select: { partnerId: true },
      });
      partnerId = p?.partnerId ?? null;
    }
    if (partnerId == null) throw new BadRequestException('Zgjidh klientin');

    const id = await this.prisma.$transaction(async (tx) => {
      const prodataNo = dto.prodataNo.trim();
      const created = await tx.invoice
        .create({
          data: {
            number: `PD-${prodataNo}`,
            prodataNo,
            issuedAt: dayDate(dto.issuedOn) as Date,
            // Stored as printed (or the issue day); Financa v2 never uses it.
            dueDate: dayDate(dto.prodataDueOn ?? dto.issuedOn) as Date,
            amountEur: fromCents(dto.grossCents),
            netEur: fromCents(dto.netCents),
            vatEur: fromCents(dto.grossCents - dto.netCents),
            vatBp: dto.vatBp,
            description: dto.description?.trim() || null,
            expectedOn: dayDate(dto.expectedOn),
            installmentId: dto.installmentId ?? null,
            partnerId,
            projectId,
            createdById: actor.id,
            lines: {
              create: (dto.lines ?? []).map((l, n) => ({
                no: n + 1,
                description: l.description.trim(),
                qty: new Prisma.Decimal(l.qty),
                unit: l.unit?.trim() || null,
                unitPriceEur: new Prisma.Decimal(l.unitPriceCents).div(100),
                discountBp: l.discountBp ?? 0,
                netEur: fromCents(l.netCents),
              })),
            },
          },
        })
        .catch((e: unknown) => {
          if (
            e instanceof Prisma.PrismaClientKnownRequestError &&
            e.code === 'P2002'
          )
            throw new ConflictException(
              `Fatura ${prodataNo} e Pro-Data-s është shtuar më parë`,
            );
          throw e;
        });
      if (dto.documentId != null)
        await this.linkDocument(tx, dto.documentId, 'Invoice', created.id);
      await financeAudit(tx, {
        tableName: 'Invoice',
        rowId: created.id,
        action: 'invoice.created',
        actorId: actor.id,
        projectId,
        after: dto,
        note: warnings.length ? JSON.stringify(warnings) : null,
      });
      return created.id;
    });
    return { invoice: await this.get(id), warnings };
  }

  /** A migrated invoice gets its Pro-Data number. */
  async setProdataNo(id: number, dto: SetProdataNoDto, actor: FinanceUser) {
    const inv = await this.prisma.invoice.findUnique({ where: { id } });
    if (!inv) throw new NotFoundException(INVOICE_NOT_FOUND);
    await this.prisma.$transaction(async (tx) => {
      await tx.invoice
        .update({
          where: { id },
          data: { prodataNo: dto.prodataNo.trim(), updatedById: actor.id },
        })
        .catch((e: unknown) => {
          if (
            e instanceof Prisma.PrismaClientKnownRequestError &&
            e.code === 'P2002'
          )
            throw new ConflictException('Ky numër i Pro-Data-s ekziston');
          throw e;
        });
      await financeAudit(tx, {
        tableName: 'Invoice',
        rowId: id,
        action: 'invoice.prodata_no',
        actorId: actor.id,
        projectId: inv.projectId,
        before: { prodataNo: inv.prodataNo },
        after: dto,
      });
    });
    return this.get(id);
  }

  /**
   * A credit note issued in Pro-Data against this invoice (spec 6.1 step
   * 9): it lowers what is left to collect. Never more than is left.
   */
  async addCreditNote(id: number, dto: CreditNoteDto, actor: FinanceUser) {
    const inv = await this.prisma.invoice.findUnique({
      where: { id },
      include: invoiceWithPayments,
    });
    if (!inv) throw new NotFoundException(INVOICE_NOT_FOUND);
    if (inv.cancelledAt) throw new ConflictException('Fatura është anuluar');
    const left = invoiceView(inv).leftCents;
    if (dto.grossCents > left)
      throw new BadRequestException(
        `Nota kreditore e kalon të mbeturën e faturës (${fromCents(left)} €)`,
      );
    await this.prisma.$transaction(async (tx) => {
      const note = await tx.financeCreditNote.create({
        data: {
          direction: FinanceCreditDirection.TO_CLIENT,
          number: dto.number.trim(),
          invoiceId: id,
          partnerId: inv.partnerId,
          issuedOn: dayDate(dto.issuedOn)!,
          grossEur: fromCents(dto.grossCents),
          netEur: dto.netCents != null ? fromCents(dto.netCents) : null,
          note: dto.note?.trim() || null,
          createdById: actor.id,
        },
      });
      if (dto.documentId)
        await linkDocument(tx, dto.documentId, 'FinanceCreditNote', note.id);
      await financeAudit(tx, {
        tableName: 'FinanceCreditNote',
        rowId: note.id,
        action: 'credit_note.created',
        actorId: actor.id,
        projectId: inv.projectId,
        after: { ...dto, invoiceId: id },
      });
    });
    return this.get(id);
  }

  async cancel(id: number, dto: CancelDto, actor: FinanceUser) {
    const inv = await this.prisma.invoice.findUnique({
      where: { id },
      include: invoiceWithPayments,
    });
    if (!inv) throw new NotFoundException(INVOICE_NOT_FOUND);
    if (inv.cancelledAt)
      throw new ConflictException('Fatura është anuluar më parë');
    if (inv.payments.length > 0)
      throw new ConflictException('Fatura ka pagesa: anuloni më parë pagesat');
    await this.prisma.$transaction(async (tx) => {
      await tx.invoice.update({
        where: { id },
        data: {
          cancelledAt: new Date(),
          cancelledById: actor.id,
          cancelNote: dto.note.trim(),
        },
      });
      await financeAudit(tx, {
        tableName: 'Invoice',
        rowId: id,
        action: 'invoice.cancelled',
        actorId: actor.id,
        projectId: inv.projectId,
        note: dto.note,
      });
    });
    return this.get(id);
  }

  // ---------- Receipts ----------

  /** "Shëno të paguar": a receipt on one invoice, at most what is left. */
  async markPaid(invoiceId: number, dto: CreateReceiptDto, actor: FinanceUser) {
    const inv = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: invoiceWithPayments,
    });
    if (!inv) throw new NotFoundException(INVOICE_NOT_FOUND);
    const view = invoiceView(inv);
    if (view.status === 'e_anuluar')
      throw new ConflictException('Fatura është anuluar');
    if (dto.amountCents > view.leftCents)
      throw new BadRequestException(
        `Shuma është më e madhe se sa mbetet (${fromCents(view.leftCents)} €). Pjesa tjetër shënohet si arkëtim pa faturë.`,
      );
    await this.prisma.$transaction(async (tx) => {
      const p = await tx.payment.create({
        data: {
          invoiceId,
          partnerId: inv.partnerId,
          amountEur: fromCents(dto.amountCents),
          paidAt: dayDate(dto.paidOn) as Date,
          note: dto.note?.trim() || null,
          source: FinanceReceiptSource.MANUAL,
          createdById: actor.id,
        },
      });
      await financeAudit(tx, {
        tableName: 'Payment',
        rowId: p.id,
        action: 'receipt.created',
        actorId: actor.id,
        projectId: inv.projectId,
        after: { invoiceId, ...dto },
      });
    });
    return this.get(invoiceId);
  }

  /** Money from a client with no invoice yet ("arkëtim pa faturë"). */
  async looseReceipt(dto: CreateLooseReceiptDto, actor: FinanceUser) {
    const partner = await this.prisma.partner.findUnique({
      where: { id: dto.partnerId },
      select: { id: true },
    });
    if (!partner) throw new NotFoundException('Klienti nuk u gjet');
    return this.prisma.$transaction(async (tx) => {
      const p = await tx.payment.create({
        data: {
          invoiceId: null,
          partnerId: dto.partnerId,
          amountEur: fromCents(dto.amountCents),
          paidAt: dayDate(dto.paidOn) as Date,
          note: dto.note?.trim() || null,
          source: FinanceReceiptSource.MANUAL,
          createdById: actor.id,
        },
      });
      await financeAudit(tx, {
        tableName: 'Payment',
        rowId: p.id,
        action: 'receipt.loose',
        actorId: actor.id,
        after: dto,
      });
      return { id: p.id };
    });
  }

  async cancelReceipt(paymentId: number, dto: CancelDto, actor: FinanceUser) {
    const p = await this.prisma.payment.findUnique({
      where: { id: paymentId },
    });
    if (!p || p.cancelledAt) throw new NotFoundException('Pagesa nuk u gjet');
    await this.prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: paymentId },
        data: {
          cancelledAt: new Date(),
          cancelledById: actor.id,
          cancelNote: dto.note.trim(),
        },
      });
      await financeAudit(tx, {
        tableName: 'Payment',
        rowId: paymentId,
        action: 'receipt.cancelled',
        actorId: actor.id,
        note: dto.note,
      });
    });
  }

  /** Receipts with no invoice, still open ("arkëtim pa faturë"). */
  async looseReceipts() {
    const rows = await this.prisma.payment.findMany({
      where: { invoiceId: null, cancelledAt: null },
      include: { partner: { select: { id: true, name: true } } },
      orderBy: { paidAt: 'desc' },
    });
    return rows.map((p) => ({
      id: p.id,
      partner: p.partner,
      paidOn: isoDay(p.paidAt),
      amountCents: toCents(p.amountEur),
      note: p.note,
    }));
  }

  // ---------- Helpers ----------

  async linkDocument(
    tx: Prisma.TransactionClient,
    documentId: number,
    recordType: string,
    recordId: number,
  ) {
    const doc = await tx.financeDocument.findFirst({
      where: { id: documentId, cancelledAt: null },
    });
    if (!doc) throw new NotFoundException('Dokumenti nuk u gjet');
    await tx.financeDocumentLink.upsert({
      where: {
        documentId_recordType_recordId: { documentId, recordType, recordId },
      },
      create: { documentId, recordType, recordId },
      update: {},
    });
  }
}

/** "Sa kohë presin" (8.2): the bucket of an open invoice by days since issue. */
export const waitingBucket = (issuedOn: string, today: string) => {
  const days = daysBetween(issuedOn, today);
  if (days <= 30) return '0_30';
  if (days <= 60) return '31_60';
  if (days <= 90) return '61_90';
  return 'over_90';
};
