import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FinanceContractType, FinanceTaxStatus } from '@prisma/client';
import { kosovoDay } from '../../../common/kosovo-time';
import { PrismaService } from '../../../database/prisma.service';
import {
  KartelaCompareDto,
  PlannedPaymentDto,
  TaxDeadlineDto,
} from './dto/bank.dto';
import { CancelDto } from './dto/contracts.dto';
import {
  addDays,
  buildForecast,
  dayOfMonth,
  fromCents,
  invoiceLeft,
  lastDayOfMonth,
  supplierDebtBeside,
  toCents,
} from './engine';
import { financeAudit } from './finance-audit';
import { FinanceBankService } from './finance-bank.service';
import { linkDocument } from './finance-bills.service';
import { FinanceContractsService } from './finance-contracts.service';
import { FinanceDocumentsService } from './finance-documents.service';
import { FinanceSettingsService } from './finance-settings.service';
import { loadSupplierInputs, supplierMoneyRow } from './finance-supplier-money';
import { FinanceUser } from './finance-v2.access';
import {
  dayDate,
  invoiceWithPayments,
  isoDay,
  toInvoiceMoney,
} from './finance-v2.money';
import { readFirstSheet } from './imports/excel';
import { parseKartelaRows } from './imports/kartela';

const MONTHS = [
  'janar',
  'shkurt',
  'mars',
  'prill',
  'maj',
  'qershor',
  'korrik',
  'gusht',
  'shtator',
  'tetor',
  'nëntor',
  'dhjetor',
];

/** Lines that are salaries, taxes or bank costs, by Pro-Data's words. */
const SALARY = /pag[ae]|rrog/i;
const TAX = /\batk\b|tatim|trust|kontribut/i;
const FEES = /interes|provizion|komision|tarif|mir[eë]mbajtj/i;

const monthKey = (iso: string) => iso.slice(0, 7);
const firstOfMonth = (iso: string) => `${iso.slice(0, 7)}-01`;
const prevMonthStart = (iso: string) =>
  firstOfMonth(addDays(firstOfMonth(iso), -1));

/**
 * Planned payments (8.6), the tax calendar (8.9), the 13-week forecast
 * (6.7) and "Krahaso me Pro-Data" (7.4).
 */
@Injectable()
export class FinancePlanningService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: FinanceSettingsService,
    private readonly bank: FinanceBankService,
    private readonly contracts: FinanceContractsService,
    private readonly documents: FinanceDocumentsService,
  ) {}

  private today() {
    return kosovoDay(new Date());
  }

  // ---------- Pagesat e planifikuara ----------

  async planned() {
    const since = addDays(this.today(), -30);
    const rows = await this.prisma.financePlannedPayment.findMany({
      where: {
        cancelledAt: null,
        OR: [{ doneAt: null }, { doneAt: { gte: dayDate(since)! } }],
      },
      orderBy: [{ plannedOn: 'asc' }, { id: 'asc' }],
      include: { supplier: { select: { id: true, name: true } } },
    });
    const view = rows.map((p) => ({
      id: p.id,
      plannedOn: isoDay(p.plannedOn),
      monthOnly: p.monthOnly,
      amountCents: toCents(p.amountEur),
      whatFor: p.whatFor,
      supplier: p.supplier,
      done: p.doneAt != null,
      doneAt: p.doneAt,
    }));
    return {
      rows: view,
      openCents: view
        .filter((p) => !p.done)
        .reduce((a, p) => a + p.amountCents, 0),
    };
  }

  async addPlanned(dto: PlannedPaymentDto, actor: FinanceUser) {
    if (dto.supplierId) {
      const s = await this.prisma.supplier.findUnique({
        where: { id: dto.supplierId },
      });
      if (!s) throw new BadRequestException('Furnitori nuk u gjet');
    }
    // "Vetëm muaji": the last day of that month.
    const on = dto.monthOnly ? lastDayOfMonth(dto.plannedOn) : dto.plannedOn;
    await this.prisma.$transaction(async (tx) => {
      const p = await tx.financePlannedPayment.create({
        data: {
          plannedOn: dayDate(on) as Date,
          monthOnly: dto.monthOnly ?? false,
          amountEur: fromCents(dto.amountCents),
          whatFor: dto.whatFor.trim(),
          supplierId: dto.supplierId ?? null,
          createdById: actor.id,
        },
      });
      await financeAudit(tx, {
        tableName: 'FinancePlannedPayment',
        rowId: p.id,
        action: 'planned_payment.created',
        actorId: actor.id,
        after: { ...dto, plannedOn: on },
      });
    });
    return this.planned();
  }

  /** "Kryer": the payment was made (the bank import shows the money). */
  async donePlanned(id: number, actor: FinanceUser) {
    const p = await this.prisma.financePlannedPayment.findUnique({
      where: { id },
    });
    if (!p || p.cancelledAt) throw new NotFoundException('Pagesa nuk u gjet');
    if (p.doneAt) throw new ConflictException('Kjo pagesë është kryer.');
    await this.prisma.$transaction(async (tx) => {
      await tx.financePlannedPayment.update({
        where: { id },
        data: { doneAt: new Date(), doneById: actor.id },
      });
      await financeAudit(tx, {
        tableName: 'FinancePlannedPayment',
        rowId: id,
        action: 'planned_payment.done',
        actorId: actor.id,
      });
    });
    return this.planned();
  }

  async cancelPlanned(id: number, dto: CancelDto, actor: FinanceUser) {
    const p = await this.prisma.financePlannedPayment.findUnique({
      where: { id },
    });
    if (!p || p.cancelledAt) throw new NotFoundException('Pagesa nuk u gjet');
    await this.prisma.$transaction(async (tx) => {
      await tx.financePlannedPayment.update({
        where: { id },
        data: {
          cancelledAt: new Date(),
          cancelledById: actor.id,
          cancelNote: dto.note.trim(),
        },
      });
      await financeAudit(tx, {
        tableName: 'FinancePlannedPayment',
        rowId: id,
        action: 'planned_payment.cancelled',
        actorId: actor.id,
        note: dto.note,
      });
    });
    return this.planned();
  }

  // ---------- Kalendari tatimor (8.9) ----------

  /**
   * The seed of spec 11 for this month and the next three, added once per
   * row (by kind and label, so a date the accountant corrected stays).
   */
  private async seedTaxes() {
    const today = this.today();
    const [taxDay, vatDay] = await Promise.all([
      this.settings.get('tax_pay_day'),
      this.settings.get('vat_pay_day'),
    ]);
    const wanted: { kind: string; dueOn: string; label: string }[] = [];
    let month = firstOfMonth(today);
    for (let i = 0; i < 4; i++) {
      const prev = prevMonthStart(month);
      const prevName = `${MONTHS[Number(prev.slice(5, 7)) - 1]} ${prev.slice(0, 4)}`;
      wanted.push({
        kind: 'payroll',
        dueOn: dayOfMonth(month, taxDay),
        label: `Tatimi në paga dhe kontributet pensionale · ${prevName}`,
      });
      wanted.push({
        kind: 'vat',
        dueOn: dayOfMonth(month, vatDay),
        label: `TVSH · ${prevName}`,
      });
      const m = Number(month.slice(5, 7));
      const y = month.slice(0, 4);
      if ([1, 4, 7, 10].includes(m))
        wanted.push({
          kind: 'cit_advance',
          dueOn: `${y}-${month.slice(5, 7)}-15`,
          label: `Paradhënie e tatimit në fitim · TM${m === 1 ? 4 : (m - 1) / 3} ${m === 1 ? Number(y) - 1 : y}`,
        });
      if (m === 3)
        wanted.push({
          kind: 'annual_return',
          dueOn: `${y}-03-31`,
          label: `Deklarata vjetore e tatimit në fitim · ${Number(y) - 1}`,
        });
      month = addDays(lastDayOfMonth(month), 1);
    }
    const existing = await this.prisma.financeTaxDeadline.findMany({
      where: { label: { in: wanted.map((w) => w.label) } },
      select: { kind: true, label: true },
    });
    const has = new Set(existing.map((e) => `${e.kind}|${e.label}`));
    const missing = wanted.filter((w) => !has.has(`${w.kind}|${w.label}`));
    if (missing.length)
      await this.prisma.financeTaxDeadline.createMany({
        data: missing.map((w) => ({
          kind: w.kind,
          dueOn: dayDate(w.dueOn) as Date,
          label: w.label,
        })),
        skipDuplicates: true,
      });
  }

  /** Open deadlines from a week ago and those done in the last 30 days;
   *  each with the days left (green / amber / red on the page). */
  async taxes() {
    await this.seedTaxes();
    const today = this.today();
    const rows = await this.prisma.financeTaxDeadline.findMany({
      where: {
        OR: [
          { status: FinanceTaxStatus.OPEN },
          { doneAt: { gte: dayDate(addDays(today, -30))! } },
        ],
        dueOn: { lte: dayDate(addDays(today, 120))! },
      },
      orderBy: [{ dueOn: 'asc' }, { id: 'asc' }],
    });
    return rows.map((t) => {
      const due = isoDay(t.dueOn)!;
      return {
        id: t.id,
        kind: t.kind,
        label: t.label,
        dueOn: due,
        done: t.status === FinanceTaxStatus.DONE,
        doneAt: t.doneAt,
        daysLeft: Math.round(
          (Date.parse(due) - Date.parse(today)) / 86_400_000,
        ),
      };
    });
  }

  async setTaxDone(id: number, done: boolean, actor: FinanceUser) {
    const t = await this.prisma.financeTaxDeadline.findUnique({
      where: { id },
    });
    if (!t) throw new NotFoundException('Afati nuk u gjet');
    await this.prisma.$transaction(async (tx) => {
      await tx.financeTaxDeadline.update({
        where: { id },
        data: done
          ? {
              status: FinanceTaxStatus.DONE,
              doneAt: new Date(),
              doneById: actor.id,
            }
          : { status: FinanceTaxStatus.OPEN, doneAt: null, doneById: null },
      });
      await financeAudit(tx, {
        tableName: 'FinanceTaxDeadline',
        rowId: id,
        action: done ? 'tax.done' : 'tax.reopened',
        actorId: actor.id,
        after: { label: t.label },
      });
    });
    return this.taxes();
  }

  async updateTax(id: number, dto: TaxDeadlineDto, actor: FinanceUser) {
    const t = await this.prisma.financeTaxDeadline.findUnique({
      where: { id },
    });
    if (!t) throw new NotFoundException('Afati nuk u gjet');
    await this.prisma.$transaction(async (tx) => {
      await tx.financeTaxDeadline.update({
        where: { id },
        data: {
          dueOn: dto.dueOn ? (dayDate(dto.dueOn) as Date) : undefined,
          label: dto.label?.trim() || undefined,
        },
      });
      await financeAudit(tx, {
        tableName: 'FinanceTaxDeadline',
        rowId: id,
        action: 'tax.updated',
        actorId: actor.id,
        before: { dueOn: isoDay(t.dueOn), label: t.label },
        after: dto,
      });
    });
    return this.taxes();
  }

  // ---------- Parashikimi i parave · 13 javë (6.7) ----------

  async forecast() {
    const today = this.today();
    const [bank, s, contracts, invoices, loans, planned, bankLines, suppliers] =
      await Promise.all([
        this.bank.accounts(),
        this.settings.all(),
        this.contracts.list(FinanceContractType.CLIENT),
        this.prisma.invoice.findMany({
          where: { cancelledAt: null, installmentId: null },
          include: invoiceWithPayments,
        }),
        this.prisma.financeLoan.findMany({
          where: { active: true, cancelledAt: null },
          select: { id: true, planVersion: true },
        }),
        this.prisma.financePlannedPayment.findMany({
          where: { cancelledAt: null, doneAt: null },
        }),
        // Six months of out-going lines, for salaries, taxes and fees.
        this.prisma.financeBankLine.findMany({
          where: {
            outEur: { gt: 0 },
            valueOn: { gte: dayDate(addDays(today, -200))! },
          },
          select: {
            valueOn: true,
            outEur: true,
            subject: true,
            accountName: true,
            employee: true,
          },
        }),
        loadSupplierInputs(this.prisma),
      ]);
    const loanLines = loans.length
      ? await this.prisma.financeLoanLine.findMany({
          where: {
            paidOn: null,
            OR: loans.map((l) => ({
              loanId: l.id,
              planVersion: l.planVersion,
            })),
          },
        })
      : [];

    const startOn = bank.dataUntil ?? today;
    const installments = contracts.flatMap((c) =>
      c.installments
        .filter((k) => k.expectedOn && k.leftCents > 0 && k.status !== 'paguar')
        .map((k) => ({
          expectedOn: k.expectedOn as string,
          leftCents: k.leftCents,
        })),
    );
    // Invoices with no këst can carry a "Data e pritur" too.
    const looseInvoices = invoices
      .map((i) => ({ i, left: invoiceLeft(toInvoiceMoney(i)) }))
      .filter((x) => x.left > 0);
    for (const x of looseInvoices)
      if (x.i.expectedOn)
        installments.push({
          expectedOn: isoDay(x.i.expectedOn)!,
          leftCents: x.left,
        });
    // Invoiced këste with no expected date are missing from the forecast
    // (spec 6.7: këste only; an invoice without a këst is not counted).
    const noDateCents = contracts
      .flatMap((c) => c.installments)
      .filter(
        (k) =>
          !k.expectedOn &&
          k.leftCents > 0 &&
          (k.status === 'faturuar' || k.status === 'pjeserisht'),
      )
      .reduce((a, k) => a + k.leftCents, 0);

    const lines = bankLines.map((l) => ({
      on: isoDay(l.valueOn)!,
      cents: toCents(l.outEur),
      text: `${l.subject ?? ''} ${l.accountName ?? ''}`,
      employee: Boolean(l.employee),
    }));
    const thisMonth = monthKey(today);
    const salaryLines = lines.filter((l) => l.employee || SALARY.test(l.text));
    const lastSalaryMonth = salaryLines
      .map((l) => monthKey(l.on))
      .sort()
      .pop();
    const fromBankSalaries = lastSalaryMonth
      ? salaryLines
          .filter((l) => monthKey(l.on) === lastSalaryMonth)
          .reduce((a, l) => a + l.cents, 0)
      : 0;
    const last3 = new Set<string>();
    let m = prevMonthStart(today);
    for (let i = 0; i < 3; i++) {
      last3.add(monthKey(m));
      m = prevMonthStart(m);
    }
    const fromBankTaxes = Math.round(
      lines
        .filter((l) => last3.has(monthKey(l.on)) && TAX.test(l.text))
        .reduce((a, l) => a + l.cents, 0) / 3,
    );
    const lastMonth = monthKey(prevMonthStart(today));
    const feesFromBank = lines
      .filter((l) => monthKey(l.on) === lastMonth && FEES.test(l.text))
      .reduce((a, l) => a + l.cents, 0);

    const salaries = s.monthly_salaries_cents ?? fromBankSalaries;
    const taxes = s.monthly_taxes_cents ?? fromBankTaxes;
    const fees = s.monthly_fees_cents ?? feesFromBank;
    const plannedIn = planned.map((p) => ({
      plannedOn: isoDay(p.plannedOn)!,
      amountCents: toCents(p.amountEur),
      partnerId: p.supplierId,
    }));
    const overdraftFree = bank.accounts.reduce(
      (a, x) => a + (x.overdraft?.freeCents ?? 0),
      0,
    );
    const f = buildForecast({
      startOn,
      startBalanceCents: bank.totalCents,
      installments,
      loanLines: loanLines.map((l) => ({
        dueOn: isoDay(l.dueOn)!,
        paymentCents: toCents(l.paymentEur),
      })),
      monthlySalariesCents: salaries,
      salaryPayDay: s.salary_pay_day,
      monthlyTaxesCents: taxes,
      taxPayDay: s.tax_pay_day,
      monthlyFeesCents: fees,
      planned: plannedIn,
      safetyCents: s.safety_cents,
      overdraftFreeCents: overdraftFree,
    });
    const beside = supplierDebtBeside(
      f.lowest.balanceCents,
      [...suppliers.entries()].map(([id, i]) => ({
        partnerId: id,
        balanceCents: supplierMoneyRow(id, i).balanceCents,
      })),
      plannedIn,
    );
    return {
      ...f,
      bankKnown: bank.dataUntil != null,
      startBalanceCents: bank.totalCents,
      safetyCents: s.safety_cents,
      overdraftFreeCents: overdraftFree,
      inputs: {
        salariesCents: salaries,
        salariesFrom:
          s.monthly_salaries_cents != null ? 'setting' : ('bank' as const),
        taxesCents: taxes,
        taxesFrom:
          s.monthly_taxes_cents != null ? 'setting' : ('bank' as const),
        feesCents: fees,
        loanLines: loanLines.length,
        planned: plannedIn.length,
        thisMonth,
      },
      noExpectedDateCents: noDateCents,
      supplierDebt: beside,
    };
  }

  // ---------- Krahaso me Pro-Data (7.4) ----------

  /**
   * The kartela Excel of one supplier next to the app's ledger. Writes
   * nothing except the stored file and its link to the supplier.
   */
  async compareKartela(
    supplierId: number,
    dto: KartelaCompareDto,
    actor: FinanceUser,
  ) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: supplierId },
      select: { id: true, name: true },
    });
    if (!supplier) throw new NotFoundException('Furnitori nuk u gjet');
    const { data, mimeType } = await this.documents.bytes(dto.documentId);
    const rows = await readFirstSheet(data, mimeType);
    if (!rows)
      throw new BadRequestException('Ngarko kartelën si Excel (.xlsx).');
    const headers = await this.settings.get('kartela_excel_headers');
    const parsed = parseKartelaRows(
      rows,
      headers as Parameters<typeof parseKartelaRows>[1],
    );
    if (!parsed.ok)
      throw new BadRequestException(
        `Nuk gjenden kolonat e kartelës (${parsed.missing.join(', ')}).`,
      );
    await this.prisma.$transaction(async (tx) => {
      await linkDocument(tx, dto.documentId, 'Supplier', supplierId);
      await financeAudit(tx, {
        tableName: 'Supplier',
        rowId: supplierId,
        action: 'kartela.compared',
        actorId: actor.id,
        after: { documentId: dto.documentId, lines: parsed.lines.length },
      });
    });
    const inputs = await loadSupplierInputs(this.prisma, [supplierId]);
    const app = supplierMoneyRow(supplierId, inputs.get(supplierId));
    // For a supplier Pro-Data writes bills on "Kredi" and payments on "Debi".
    const prodataCents = parsed.creditCents - parsed.debitCents;
    return {
      supplier,
      app: {
        balanceCents: app.balanceCents,
        billsCents: app.billsCents,
        creditNotesCents: app.creditNotesCents,
        paymentsCents: app.paymentsCents,
      },
      prodata: {
        balanceCents: prodataCents,
        lastBalanceCents: parsed.lastBalanceCents,
        creditCents: parsed.creditCents,
        debitCents: parsed.debitCents,
        lines: parsed.lines,
        badRows: parsed.badRows,
      },
      differenceCents: app.balanceCents - prodataCents,
    };
  }
}
