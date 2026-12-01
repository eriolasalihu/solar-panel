import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { kosovoDay } from '../../../common/kosovo-time';
import { PrismaService } from '../../../database/prisma.service';
import {
  CreateLoanDto,
  LoanRowDto,
  MarkLoanLinePaidDto,
  NewLoanPlanDto,
  OverdraftDto,
  ReadLoanPlanDto,
  UpdateLoanDto,
} from './dto/bank.dto';
import { CancelDto } from './dto/contracts.dto';
import {
  checkLoanPlan,
  fromCents,
  LoanLine,
  LoanPlanProblem,
  loanSummary,
  toCents,
  yearOf,
} from './engine';
import { financeAudit } from './finance-audit';
import { linkDocument } from './finance-bills.service';
import { FinanceDocumentsService } from './finance-documents.service';
import { FinanceInvoiceReaderService } from './finance-invoice-reader.service';
import { FinanceSettingsService } from './finance-settings.service';
import { FinanceUser } from './finance-v2.access';
import { dayDate, isoDay } from './finance-v2.money';
import { readFirstSheet } from './imports/excel';
import { LoanRowIn, parseLoanRows } from './imports/loan-plan';

const PROBLEM_TEXT = (p: LoanPlanProblem) => {
  switch (p.kind) {
    case 'row_sum':
      return `Rreshti ${p.no}: interesi + principali nuk japin këstin`;
    case 'balance_step':
      return `Rreshti ${p.no}: bilanci nuk zbret me principalin`;
    case 'not_zero_at_end':
      return 'Bilanci i fundit nuk është zero';
    case 'row_count':
      return `Plani ka ${p.found} rreshta, kredia ${p.expected} muaj`;
  }
};

type LineRow = Prisma.FinanceLoanLineGetPayload<object>;

const toLine = (l: LineRow): LoanLine => ({
  no: l.no,
  dueOn: isoDay(l.dueOn)!,
  paymentCents: toCents(l.paymentEur),
  interestCents: toCents(l.interestEur),
  principalCents: toCents(l.principalEur),
  balanceCents: toCents(l.balanceEur),
  paidOn: isoDay(l.paidOn),
});

/** Kredia (6.6, 7.3, page "Kredia · plani i amortizimit") and the overdraft. */
@Injectable()
export class FinanceLoansService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: FinanceSettingsService,
    private readonly documents: FinanceDocumentsService,
    private readonly reader: FinanceInvoiceReaderService,
  ) {}

  private today() {
    return kosovoDay(new Date());
  }

  // ---------- Reading ----------

  private async current(loanId: number, planVersion: number) {
    return this.prisma.financeLoanLine.findMany({
      where: { loanId, planVersion },
      orderBy: { no: 'asc' },
    });
  }

  private summaryOf(loan: { principalEur: Prisma.Decimal }, lines: LineRow[]) {
    const s = loanSummary(
      toCents(loan.principalEur),
      lines.map(toLine),
      yearOf(this.today()),
    );
    return {
      next: s.next,
      paidSoFarCents: s.paidSoFarCents,
      leftToPayCents: s.leftToPayCents,
      interestPaidInYearCents: s.interestPaidInYearCents,
      monthlyCents: lines[0] ? toCents(lines[0].paymentEur) : 0,
      paidLines: lines.filter((l) => l.paidOn).length,
      lines: lines.length,
    };
  }

  async loans() {
    const loans = await this.prisma.financeLoan.findMany({
      where: { cancelledAt: null, active: true },
      orderBy: { id: 'asc' },
    });
    return Promise.all(
      loans.map(async (l) => ({
        id: l.id,
        bank: l.bank,
        bankSubject: l.bankSubject,
        principalCents: toCents(l.principalEur),
        rateBp: l.rateBp,
        months: l.months,
        firstPaymentOn: isoDay(l.firstPaymentOn),
        planVersion: l.planVersion,
        ...this.summaryOf(l, await this.current(l.id, l.planVersion)),
      })),
    );
  }

  /** The Kredia page: cards, plan lines with their status, documents. */
  async loan(id: number) {
    const l = await this.prisma.financeLoan.findUnique({ where: { id } });
    if (!l || l.cancelledAt) throw new NotFoundException('Kredia nuk u gjet');
    const lines = await this.current(l.id, l.planVersion);
    const summary = this.summaryOf(l, lines);
    return {
      id: l.id,
      bank: l.bank,
      bankSubject: l.bankSubject,
      principalCents: toCents(l.principalEur),
      rateBp: l.rateBp,
      months: l.months,
      firstPaymentOn: isoDay(l.firstPaymentOn),
      planVersion: l.planVersion,
      ...summary,
      plan: lines.map((x) => ({
        id: x.id,
        ...toLine(x),
        status: x.paidOn
          ? ('paguar' as const)
          : summary.next?.no === x.no
            ? ('i_ardhshmi' as const)
            : ('per_tu_paguar' as const),
        fromBank: x.bankLineId != null,
      })),
    };
  }

  // ---------- The plan: upload → rows → confirm ----------

  /** Reads an Excel or PDF plan and checks it; nothing is saved (7.3). */
  async readPlan(dto: ReadLoanPlanDto) {
    const { data, mimeType } = await this.documents.bytes(dto.documentId);
    let rows: LoanRowIn[] | null = null;
    let badRows: number[] = [];
    if (mimeType === 'application/pdf') {
      rows = await this.reader.readLoanPlan(dto.documentId);
      if (!rows)
        throw new BadRequestException(
          'PDF-ja nuk u lexua. Ngarko planin si Excel ose shkruaje me dorë.',
        );
    } else {
      const sheet = await readFirstSheet(data, mimeType);
      if (!sheet)
        throw new BadRequestException(
          'Ngarko planin si Excel (.xlsx) ose PDF nga banka.',
        );
      const headers = await this.settings.get('loan_excel_headers');
      const parsed = parseLoanRows(
        sheet,
        headers as Parameters<typeof parseLoanRows>[1],
      );
      if (!parsed.ok)
        throw new BadRequestException(
          `Nuk gjenden kolonat e planit (${parsed.missing.join(', ')}).`,
        );
      rows = parsed.rows;
      badRows = parsed.badRows;
    }
    if (rows.length === 0)
      throw new BadRequestException('Plani nuk ka asnjë rresht.');
    const sorted = [...rows].sort((a, b) => a.no - b.no);
    const first = sorted[0];
    const principalCents = first.balanceCents + first.principalCents;
    return {
      rows: sorted,
      badRows,
      principalCents,
      months: sorted.length,
      firstPaymentOn: first.dueOn,
      problems: this.problems(principalCents, sorted.length, sorted),
    };
  }

  private problems(principalCents: number, months: number, rows: LoanRowIn[]) {
    return checkLoanPlan(principalCents, months, rows).map(PROBLEM_TEXT);
  }

  private assertPlan(
    principalCents: number,
    months: number,
    rows: LoanRowDto[],
  ) {
    const nos = new Set(rows.map((r) => r.no));
    if (nos.size !== rows.length)
      throw new BadRequestException('Numri i rreshtit përsëritet në plan.');
    const problems = this.problems(principalCents, months, rows);
    if (problems.length)
      throw new BadRequestException(
        `Plani nuk përputhet: ${problems.slice(0, 5).join('; ')}`,
      );
  }

  private lineData(loanId: number, planVersion: number, rows: LoanRowDto[]) {
    return rows.map((r) => ({
      loanId,
      planVersion,
      no: r.no,
      dueOn: dayDate(r.dueOn) as Date,
      paymentEur: fromCents(r.paymentCents),
      interestEur: fromCents(r.interestCents),
      principalEur: fromCents(r.principalCents),
      balanceEur: fromCents(r.balanceCents),
    }));
  }

  async create(dto: CreateLoanDto, actor: FinanceUser) {
    this.assertPlan(dto.principalCents, dto.months, dto.rows);
    const first = [...dto.rows].sort((a, b) => a.no - b.no)[0];
    const id = await this.prisma.$transaction(async (tx) => {
      const loan = await tx.financeLoan.create({
        data: {
          bank: dto.bank.trim(),
          bankSubject: dto.bankSubject?.trim() || null,
          principalEur: fromCents(dto.principalCents),
          rateBp: dto.rateBp,
          months: dto.months,
          firstPaymentOn: dayDate(first.dueOn) as Date,
          createdById: actor.id,
        },
      });
      await tx.financeLoanLine.createMany({
        data: this.lineData(loan.id, 1, dto.rows),
      });
      if (dto.documentId)
        await linkDocument(tx, dto.documentId, 'FinanceLoan', loan.id);
      await financeAudit(tx, {
        tableName: 'FinanceLoan',
        rowId: loan.id,
        action: 'loan.created',
        actorId: actor.id,
        after: {
          bank: dto.bank,
          principalCents: dto.principalCents,
          rateBp: dto.rateBp,
          months: dto.months,
          rows: dto.rows.length,
        },
      });
      return loan.id;
    });
    return this.loan(id);
  }

  /** "Ngarko plan të ri": a new version; the old lines stay. A line of the
   *  new plan with the same date as a paid old line keeps it paid. */
  async newPlan(id: number, dto: NewLoanPlanDto, actor: FinanceUser) {
    const loan = await this.prisma.financeLoan.findUnique({ where: { id } });
    if (!loan || loan.cancelledAt)
      throw new NotFoundException('Kredia nuk u gjet');
    const sorted = [...dto.rows].sort((a, b) => a.no - b.no);
    const principalCents =
      dto.principalCents ?? sorted[0].balanceCents + sorted[0].principalCents;
    this.assertPlan(principalCents, sorted.length, sorted);
    const version = loan.planVersion + 1;
    await this.prisma.$transaction(async (tx) => {
      const old = await tx.financeLoanLine.findMany({
        where: {
          loanId: id,
          planVersion: loan.planVersion,
          paidOn: { not: null },
        },
      });
      await tx.financeLoan.update({
        where: { id },
        data: {
          planVersion: version,
          principalEur: fromCents(principalCents),
          rateBp: dto.rateBp ?? loan.rateBp,
          months: sorted.length,
          firstPaymentOn: dayDate(sorted[0].dueOn) as Date,
          updatedById: actor.id,
        },
      });
      const data = this.lineData(id, version, sorted).map((d) => {
        const paid = old.find(
          (o) => isoDay(o.dueOn) === isoDay(d.dueOn) && o.paidOn,
        );
        return paid
          ? { ...d, paidOn: paid.paidOn, paidById: paid.paidById }
          : d;
      });
      await tx.financeLoanLine.createMany({ data });
      if (dto.documentId)
        await linkDocument(tx, dto.documentId, 'FinanceLoan', id);
      await financeAudit(tx, {
        tableName: 'FinanceLoan',
        rowId: id,
        action: 'loan.new_plan',
        actorId: actor.id,
        after: { planVersion: version, rows: sorted.length, principalCents },
      });
    });
    return this.loan(id);
  }

  async update(id: number, dto: UpdateLoanDto, actor: FinanceUser) {
    const loan = await this.prisma.financeLoan.findUnique({ where: { id } });
    if (!loan || loan.cancelledAt)
      throw new NotFoundException('Kredia nuk u gjet');
    await this.prisma.$transaction(async (tx) => {
      await tx.financeLoan.update({
        where: { id },
        data: {
          bankSubject:
            dto.bankSubject !== undefined
              ? dto.bankSubject?.trim() || null
              : undefined,
          updatedById: actor.id,
        },
      });
      await financeAudit(tx, {
        tableName: 'FinanceLoan',
        rowId: id,
        action: 'loan.updated',
        actorId: actor.id,
        before: { bankSubject: loan.bankSubject },
        after: dto,
      });
    });
    return this.loan(id);
  }

  /** A loan line marked paid by hand (the bank import does it by itself). */
  async markPaid(lineId: number, dto: MarkLoanLinePaidDto, actor: FinanceUser) {
    const line = await this.prisma.financeLoanLine.findUnique({
      where: { id: lineId },
      include: { loan: { select: { planVersion: true } } },
    });
    if (!line || line.planVersion !== line.loan.planVersion)
      throw new NotFoundException('Rreshti i planit nuk u gjet');
    if (line.paidOn) throw new ConflictException('Ky këst është i paguar.');
    await this.prisma.$transaction(async (tx) => {
      await tx.financeLoanLine.update({
        where: { id: lineId },
        data: { paidOn: dayDate(dto.paidOn), paidById: actor.id },
      });
      await financeAudit(tx, {
        tableName: 'FinanceLoanLine',
        rowId: lineId,
        action: 'loan_line.paid',
        actorId: actor.id,
        after: { no: line.no, paidOn: dto.paidOn },
      });
    });
    return this.loan(line.loanId);
  }

  // ---------- Overdraft ----------

  /** One overdraft per account: a new one replaces the old (kept, cancelled). */
  async setOverdraft(dto: OverdraftDto, actor: FinanceUser) {
    const account = await this.prisma.financeBankAccount.findUnique({
      where: { id: dto.bankAccountId },
    });
    if (!account) throw new NotFoundException('Llogaria nuk u gjet');
    await this.prisma.$transaction(async (tx) => {
      const old = await tx.financeOverdraft.findMany({
        where: { bankAccountId: dto.bankAccountId, cancelledAt: null },
      });
      for (const o of old)
        await tx.financeOverdraft.update({
          where: { id: o.id },
          data: {
            cancelledAt: new Date(),
            cancelledById: actor.id,
            cancelNote: 'U zëvendësua me kushtet e reja',
          },
        });
      const o = await tx.financeOverdraft.create({
        data: {
          bankAccountId: dto.bankAccountId,
          limitEur: fromCents(dto.limitCents),
          rateBp: dto.rateBp,
          endsOn: dayDate(dto.endsOn ?? null),
          createdById: actor.id,
        },
      });
      await financeAudit(tx, {
        tableName: 'FinanceOverdraft',
        rowId: o.id,
        action: 'overdraft.set',
        actorId: actor.id,
        after: { account: account.name, ...dto },
      });
    });
    return { ok: true };
  }

  async cancelOverdraft(id: number, dto: CancelDto, actor: FinanceUser) {
    const o = await this.prisma.financeOverdraft.findUnique({ where: { id } });
    if (!o || o.cancelledAt)
      throw new NotFoundException('Overdrafti nuk u gjet');
    await this.prisma.$transaction(async (tx) => {
      await tx.financeOverdraft.update({
        where: { id },
        data: {
          cancelledAt: new Date(),
          cancelledById: actor.id,
          cancelNote: dto.note.trim(),
        },
      });
      await financeAudit(tx, {
        tableName: 'FinanceOverdraft',
        rowId: id,
        action: 'overdraft.cancelled',
        actorId: actor.id,
        note: dto.note,
      });
    });
    return { ok: true };
  }
}
