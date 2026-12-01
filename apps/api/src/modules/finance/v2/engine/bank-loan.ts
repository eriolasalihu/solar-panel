// Bank accounts (6.4), the loan and the overdraft (6.6).

import { addDays, daysBetween, IsoDate, yearOf } from './dates';
import { Cents, sumBy } from './money';

// ---------- Bank ----------

export interface BankLineMoney {
  valueOn: IsoDate;
  inCents: Cents;
  outCents: Cents;
}

/** Opening balance + Σ in − Σ out up to and including `day`. Pro-Data's
 *  export has no balance column, so this is the only balance there is. */
export const accountBalance = (
  openingCents: Cents,
  openingOn: IsoDate,
  lines: readonly BankLineMoney[],
  day: IsoDate,
): Cents =>
  openingCents +
  sumBy(
    lines.filter((l) => l.valueOn >= openingOn && l.valueOn <= day),
    (l) => l.inCents - l.outCents,
  );

/** The latest value date among an account's lines ("të dhënat deri më …"). */
export const dataUntil = (lines: readonly BankLineMoney[]): IsoDate | null =>
  lines.reduce<IsoDate | null>(
    (max, l) => (max == null || l.valueOn > max ? l.valueOn : max),
    null,
  );

/** Amber when older than `staleDays` (default 7). */
export const isStale = (
  until: IsoDate | null,
  today: IsoDate,
  staleDays: number,
): boolean => until == null || daysBetween(until, today) > staleDays;

export interface Overdraft {
  limitCents: Cents;
  usedCents: Cents;
  freeCents: Cents;
}

export const overdraft = (
  limitCents: Cents,
  accountBalanceCents: Cents,
): Overdraft => {
  const usedCents = Math.max(0, -accountBalanceCents);
  return {
    limitCents,
    usedCents,
    freeCents: Math.max(0, limitCents - usedCents),
  };
};

// ---------- Loan ----------

export interface LoanLine {
  no: number;
  dueOn: IsoDate;
  paymentCents: Cents;
  interestCents: Cents;
  principalCents: Cents;
  balanceCents: Cents;
  paidOn: IsoDate | null;
}

export type LoanPlanProblem =
  | { kind: 'row_sum'; no: number }
  | { kind: 'balance_step'; no: number }
  | { kind: 'not_zero_at_end' }
  | { kind: 'row_count'; found: number; expected: number };

/**
 * Plan validation (7.3): interest + principal = payment within a cent on
 * every row, each balance is the previous one less the principal, the last
 * balance is zero, and the row count equals the months.
 */
export const checkLoanPlan = (
  principalCents: Cents,
  months: number,
  lines: readonly Omit<LoanLine, 'paidOn'>[],
): LoanPlanProblem[] => {
  const problems: LoanPlanProblem[] = [];
  const sorted = [...lines].sort((a, b) => a.no - b.no);
  let previous = principalCents;
  for (const l of sorted) {
    if (Math.abs(l.interestCents + l.principalCents - l.paymentCents) > 1)
      problems.push({ kind: 'row_sum', no: l.no });
    if (Math.abs(previous - l.principalCents - l.balanceCents) > 1)
      problems.push({ kind: 'balance_step', no: l.no });
    previous = l.balanceCents;
  }
  if (sorted.length > 0 && sorted[sorted.length - 1].balanceCents !== 0)
    problems.push({ kind: 'not_zero_at_end' });
  if (sorted.length !== months)
    problems.push({
      kind: 'row_count',
      found: sorted.length,
      expected: months,
    });
  return problems;
};

export interface LoanSummary {
  next: LoanLine | null;
  paidSoFarCents: Cents;
  /** Balance of the last paid line (the principal while nothing is paid). */
  leftToPayCents: Cents;
  interestPaidInYearCents: Cents;
}

export const loanSummary = (
  principalCents: Cents,
  lines: readonly LoanLine[],
  year: number,
): LoanSummary => {
  const sorted = [...lines].sort((a, b) => a.no - b.no);
  const paid = sorted.filter((l) => l.paidOn != null);
  const lastPaid = paid[paid.length - 1];
  return {
    next: sorted.find((l) => l.paidOn == null) ?? null,
    paidSoFarCents: sumBy(paid, (l) => l.paymentCents),
    leftToPayCents: lastPaid ? lastPaid.balanceCents : principalCents,
    interestPaidInYearCents: sumBy(
      paid.filter((l) => yearOf(l.paidOn as IsoDate) === year),
      (l) => l.interestCents,
    ),
  };
};

/**
 * The unpaid line a bank payment settles: same amount within €1 and value
 * date within 10 days of the due date. Earliest such line wins.
 */
export const matchLoanLine = (
  lines: readonly LoanLine[],
  payment: { valueOn: IsoDate; amountCents: Cents },
  toleranceCents = 100,
  windowDays = 10,
): LoanLine | null =>
  [...lines]
    .sort((a, b) => a.no - b.no)
    .find(
      (l) =>
        l.paidOn == null &&
        Math.abs(l.paymentCents - payment.amountCents) <= toleranceCents &&
        Math.abs(daysBetween(l.dueOn, payment.valueOn)) <= windowDays,
    ) ?? null;

/** Kept for callers that need the window bounds (e.g. to query bank lines). */
export const loanMatchWindow = (dueOn: IsoDate, windowDays = 10) => ({
  from: addDays(dueOn, -windowDays),
  to: addDays(dueOn, windowDays),
});
