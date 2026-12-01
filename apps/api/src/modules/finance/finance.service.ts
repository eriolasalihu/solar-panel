import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DealOutcome, PaymentMethod, Prisma } from '@prisma/client';
import { differenceInCalendarDays, format, subMonths } from 'date-fns';
import { trimToNull } from '../../common/normalize';
import { PrismaService } from '../../database/prisma.service';
import { CreateInvoiceDto, UpdateInvoiceDto } from './dto/invoice.dto';
import { CreatePaymentDto } from './dto/payment.dto';

/** Worked out from payments, due date and cancelledAt; never stored. */
export const InvoiceStatus = {
  OPEN: 'OPEN',
  PARTIAL: 'PARTIAL',
  PAID: 'PAID',
  OVERDUE: 'OVERDUE',
  CANCELLED: 'CANCELLED',
} as const;
export type InvoiceStatus = (typeof InvoiceStatus)[keyof typeof InvoiceStatus];

const include = {
  project: {
    select: {
      id: true,
      title: true,
      partner: { select: { id: true, name: true } },
    },
  },
  createdBy: { select: { id: true, fullName: true } },
  payments: { orderBy: [{ paidAt: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.InvoiceInclude;

type InvoiceRow = Prisma.InvoiceGetPayload<{ include: typeof include }>;

interface InvoiceFilters {
  status?: InvoiceStatus;
  projectId?: number;
}

// Money is added up in whole cents so 0.1 + 0.2 never becomes 0.30000000004.
const cents = (d: Prisma.Decimal | number) =>
  Math.round((typeof d === 'number' ? d : d.toNumber()) * 100);
const eur = (c: number) => c / 100;
const formatEur = (c: number) =>
  `€${(c / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// DATE columns come back as UTC midnight; read them back as UTC.
const day = (d: Date) => d.toISOString().slice(0, 10);
// "Today" on Kosovo time (main.ts sets TZ).
const today = () => format(new Date(), 'yyyy-MM-dd');
const toDay = (value: string) => new Date(`${value}T00:00:00Z`);

@Injectable()
export class FinanceService {
  constructor(private prisma: PrismaService) {}

  // ---------- Overview ----------

  async summary() {
    const [invoices, wonProjects] = await Promise.all([
      this.prisma.invoice.findMany({ include }),
      this.prisma.project.findMany({
        where: { outcome: DealOutcome.WON },
        select: { id: true, valueEur: true },
      }),
    ]);
    const rows = invoices.map(toResponse);
    const active = rows.filter((i) => i.status !== InvoiceStatus.CANCELLED);
    const sum = (list: typeof rows, pick: (i: (typeof rows)[0]) => number) =>
      list.reduce((total, i) => total + cents(pick(i)), 0);
    const overdue = active.filter((i) => i.status === InvoiceStatus.OVERDUE);

    // Invoiced per WON deal (cancelled invoices don't count).
    const invoicedByProject = new Map<number, number>();
    for (const i of active) {
      // Live invoices always have a project; v2 may add some without one.
      if (i.projectId == null) continue;
      invoicedByProject.set(
        i.projectId,
        (invoicedByProject.get(i.projectId) ?? 0) + cents(i.amountEur),
      );
    }
    let wonValue = 0;
    let uninvoicedWon = 0;
    for (const p of wonProjects) {
      const value = p.valueEur ? cents(p.valueEur) : 0;
      wonValue += value;
      uninvoicedWon += Math.max(0, value - (invoicedByProject.get(p.id) ?? 0));
    }

    // Last 12 months, oldest first; this month included.
    const months = Array.from({ length: 12 }, (_, k) =>
      format(subMonths(new Date(), 11 - k), 'yyyy-MM'),
    );
    const byMonth = new Map(months.map((m) => [m, { invoiced: 0, paid: 0 }]));
    for (const i of active) {
      const m = byMonth.get(i.issuedAt.slice(0, 7));
      if (m) m.invoiced += cents(i.amountEur);
      for (const p of i.payments) {
        const pm = byMonth.get(p.paidAt.slice(0, 7));
        if (pm) pm.paid += cents(p.amountEur);
      }
    }

    return {
      invoicedEur: eur(sum(active, (i) => i.amountEur)),
      paidEur: eur(sum(active, (i) => i.paidEur)),
      outstandingEur: eur(sum(active, (i) => i.balanceEur)),
      overdueEur: eur(sum(overdue, (i) => i.balanceEur)),
      overdueCount: overdue.length,
      openInvoiceCount: active.filter((i) => i.balanceEur > 0).length,
      wonValueEur: eur(wonValue),
      uninvoicedWonEur: eur(uninvoicedWon),
      byMonth: months.map((month) => ({
        month,
        invoicedEur: eur(byMonth.get(month)!.invoiced),
        paidEur: eur(byMonth.get(month)!.paid),
      })),
    };
  }

  // ---------- Invoices ----------

  async findInvoices(filters: InvoiceFilters = {}) {
    const invoices = await this.prisma.invoice.findMany({
      where: { projectId: filters.projectId },
      orderBy: [{ issuedAt: 'desc' }, { id: 'desc' }],
      include,
    });
    const rows = invoices.map(toResponse);
    return filters.status
      ? rows.filter((i) => i.status === filters.status)
      : rows;
  }

  async findInvoice(id: number) {
    return toResponse(await this.getInvoice(id));
  }

  /** One deal's invoices and totals (for the deal drawer). */
  async projectFinance(projectId: number) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        title: true,
        outcome: true,
        valueEur: true,
        partner: { select: { id: true, name: true } },
      },
    });
    if (!project) throw new NotFoundException('Projekti nuk u gjet');
    const invoices = await this.findInvoices({ projectId });
    const active = invoices.filter((i) => i.status !== InvoiceStatus.CANCELLED);
    const invoiced = active.reduce((t, i) => t + cents(i.amountEur), 0);
    const paid = active.reduce((t, i) => t + cents(i.paidEur), 0);
    const value = project.valueEur ? cents(project.valueEur) : null;
    return {
      project: { ...project, valueEur: project.valueEur?.toNumber() ?? null },
      invoices,
      totals: {
        invoicedEur: eur(invoiced),
        paidEur: eur(paid),
        balanceEur: eur(invoiced - paid),
        overdueEur: eur(
          active
            .filter((i) => i.status === InvoiceStatus.OVERDUE)
            .reduce((t, i) => t + cents(i.balanceEur), 0),
        ),
        uninvoicedEur:
          value === null ? null : eur(Math.max(0, value - invoiced)),
      },
    };
  }

  async createInvoice(dto: CreateInvoiceDto, userId: number) {
    await this.assertProjectExists(dto.projectId);
    this.assertDueAfterIssue(dto.issuedAt, dto.dueDate);
    const data = {
      projectId: dto.projectId,
      issuedAt: toDay(dto.issuedAt),
      dueDate: toDay(dto.dueDate),
      amountEur: dto.amountEur,
      description: trimToNull(dto.description) ?? null,
      createdById: userId,
    };

    const given = dto.number?.trim();
    if (given) {
      await this.assertNumberFree(given);
      return toResponse(
        await this.prisma.invoice.create({
          data: { ...data, number: given },
          include,
        }),
      );
    }
    // Next number of the year. Two invoices created at the same moment could
    // pick the same one; the unique index catches it and we try the next.
    for (let attempt = 0; ; attempt++) {
      const number = await this.nextNumber(dto.issuedAt.slice(0, 4));
      try {
        return toResponse(
          await this.prisma.invoice.create({
            data: { ...data, number },
            include,
          }),
        );
      } catch (e) {
        const duplicate =
          e instanceof Prisma.PrismaClientKnownRequestError &&
          e.code === 'P2002';
        if (!duplicate || attempt >= 4) throw e;
      }
    }
  }

  async updateInvoice(id: number, dto: UpdateInvoiceDto) {
    const existing = toResponse(await this.getInvoice(id));
    if (existing.status === InvoiceStatus.CANCELLED) {
      throw new BadRequestException(
        'Fatura e anuluar nuk mund të ndryshohet. Rihape më parë.',
      );
    }
    if (dto.projectId != null && dto.projectId !== existing.projectId) {
      await this.assertProjectExists(dto.projectId);
    }
    this.assertDueAfterIssue(
      dto.issuedAt ?? existing.issuedAt,
      dto.dueDate ?? existing.dueDate,
    );
    if (
      dto.amountEur != null &&
      cents(dto.amountEur) < cents(existing.paidEur)
    ) {
      throw new BadRequestException(
        `Shuma e faturës nuk mund të jetë më e vogël se sa është paguar (${formatEur(cents(existing.paidEur))})`,
      );
    }
    const number = dto.number?.trim();
    if (number && number !== existing.number) {
      await this.assertNumberFree(number);
    }

    return toResponse(
      await this.prisma.invoice.update({
        where: { id },
        data: {
          ...(dto.projectId != null && { projectId: dto.projectId }),
          ...(number && { number }),
          ...(dto.issuedAt != null && { issuedAt: toDay(dto.issuedAt) }),
          ...(dto.dueDate != null && { dueDate: toDay(dto.dueDate) }),
          ...(dto.amountEur != null && { amountEur: dto.amountEur }),
          description: trimToNull(dto.description),
        },
        include,
      }),
    );
  }

  async removeInvoice(id: number) {
    const invoice = await this.getInvoice(id);
    if (invoice.payments.length > 0) {
      throw new ConflictException(
        'Fatura ka pagesa dhe nuk mund të fshihet. Anuloje në vend të saj.',
      );
    }
    return toResponse(
      await this.prisma.invoice.delete({ where: { id }, include }),
    );
  }

  async cancelInvoice(id: number) {
    const invoice = await this.getInvoice(id);
    if (invoice.cancelledAt) {
      throw new BadRequestException('Fatura është tashmë e anuluar');
    }
    return toResponse(
      await this.prisma.invoice.update({
        where: { id },
        data: { cancelledAt: new Date() },
        include,
      }),
    );
  }

  async reopenInvoice(id: number) {
    const invoice = await this.getInvoice(id);
    if (!invoice.cancelledAt) {
      throw new BadRequestException('Fatura nuk është e anuluar');
    }
    return toResponse(
      await this.prisma.invoice.update({
        where: { id },
        data: { cancelledAt: null },
        include,
      }),
    );
  }

  // ---------- Payments ----------

  /** Records a payment; returns the updated invoice. */
  async addPayment(invoiceId: number, dto: CreatePaymentDto) {
    await this.prisma.$transaction(async (tx) => {
      // Lock the invoice so two payments at once can't both pass the check.
      await tx.$queryRaw`SELECT id FROM "Invoice" WHERE id = ${invoiceId} FOR UPDATE`;
      const invoice = await tx.invoice.findUnique({
        where: { id: invoiceId },
        include: { payments: { select: { amountEur: true } } },
      });
      if (!invoice) throw new NotFoundException('Fatura nuk u gjet');
      if (invoice.cancelledAt) {
        throw new BadRequestException(
          'Nuk mund të regjistrohet pagesë në një faturë të anuluar',
        );
      }
      const paid = invoice.payments.reduce((t, p) => t + cents(p.amountEur), 0);
      const remaining = cents(invoice.amountEur) - paid;
      if (remaining <= 0) {
        throw new BadRequestException('Fatura është paguar plotësisht');
      }
      if (cents(dto.amountEur) > remaining) {
        throw new BadRequestException(
          `Pagesa e kalon shumën e mbetur të faturës (${formatEur(remaining)})`,
        );
      }
      await tx.payment.create({
        data: {
          invoiceId,
          amountEur: dto.amountEur,
          paidAt: toDay(dto.paidAt),
          method: dto.method ?? PaymentMethod.BANK_TRANSFER,
          note: trimToNull(dto.note) ?? null,
        },
      });
    });
    return this.findInvoice(invoiceId);
  }

  /** Deletes a payment; returns the updated invoice. */
  async removePayment(id: number) {
    const payment = await this.prisma.payment.findUnique({ where: { id } });
    // Live payments always have an invoice; v2 receipts without one are
    // cancelled, never deleted, so this route does not see them.
    if (!payment || payment.invoiceId == null)
      throw new NotFoundException('Pagesa nuk u gjet');
    await this.prisma.payment.delete({ where: { id } });
    return this.findInvoice(payment.invoiceId);
  }

  // ---------- Helpers ----------

  private async getInvoice(id: number): Promise<InvoiceRow> {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include,
    });
    if (!invoice) throw new NotFoundException('Fatura nuk u gjet');
    return invoice;
  }

  private async assertProjectExists(projectId: number) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true },
    });
    if (!project) {
      throw new BadRequestException(`Projekti ${projectId} nuk ekziston`);
    }
  }

  private async assertNumberFree(number: string) {
    const taken = await this.prisma.invoice.findUnique({ where: { number } });
    if (taken) {
      throw new ConflictException(`Numri i faturës ${number} ekziston tashmë`);
    }
  }

  private assertDueAfterIssue(issuedAt: string, dueDate: string) {
    if (dueDate < issuedAt) {
      throw new BadRequestException(
        'Afati i pagesës nuk mund të jetë para datës së lëshimit',
      );
    }
  }

  /** "2026" -> "2026-0008" when the highest number this year is 2026-0007. */
  private async nextNumber(year: string) {
    const prefix = `${year}-`;
    const existing = await this.prisma.invoice.findMany({
      where: { number: { startsWith: prefix } },
      select: { number: true },
    });
    const highest = existing.reduce((max, { number }) => {
      const match = number.slice(prefix.length).match(/^\d+$/);
      return match ? Math.max(max, Number(match[0])) : max;
    }, 0);
    return `${prefix}${String(highest + 1).padStart(4, '0')}`;
  }
}

// Decimals -> numbers, DATE columns -> "yyyy-MM-dd", plus the money totals
// and status the app shows.
function toResponse(invoice: InvoiceRow) {
  const amount = cents(invoice.amountEur);
  const paid = invoice.payments.reduce((t, p) => t + cents(p.amountEur), 0);
  const balance = Math.max(0, amount - paid);
  const dueDate = day(invoice.dueDate);
  const now = today();

  let status: InvoiceStatus;
  if (invoice.cancelledAt) status = InvoiceStatus.CANCELLED;
  else if (balance === 0) status = InvoiceStatus.PAID;
  else if (dueDate < now) status = InvoiceStatus.OVERDUE;
  else if (paid > 0) status = InvoiceStatus.PARTIAL;
  else status = InvoiceStatus.OPEN;

  return {
    ...invoice,
    issuedAt: day(invoice.issuedAt),
    dueDate,
    amountEur: eur(amount),
    payments: invoice.payments.map((p) => ({
      ...p,
      amountEur: eur(cents(p.amountEur)),
      paidAt: day(p.paidAt),
    })),
    paidEur: eur(paid),
    balanceEur: eur(balance),
    status,
    daysOverdue:
      status === InvoiceStatus.OVERDUE
        ? differenceInCalendarDays(toDay(now), invoice.dueDate)
        : 0,
  };
}
