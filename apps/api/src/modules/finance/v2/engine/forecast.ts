// "Parashikimi i parave · 13 javë" (spec 6.7): a running daily balance for
// the next 91 days, sampled at each week's end and at month ends.

import {
  addDays,
  dayOfMonth,
  IsoDate,
  lastDayOfMonth,
  maxDate,
  nextMonth,
} from './dates';
import { Cents } from './money';

export type ForecastResult =
  'mjafton' | 'ngushte' | 'me_overdraft' | 'nuk_mjafton';

export interface ForecastInput {
  /** `data_until` of the bank: the day the start balance is known for. */
  startOn: IsoDate;
  startBalanceCents: Cents;
  /** Këste not fully paid that have an expected date: what is left on each. */
  installments: readonly { expectedOn: IsoDate; leftCents: Cents }[];
  /** Unpaid loan lines. */
  loanLines: readonly { dueOn: IsoDate; paymentCents: Cents }[];
  monthlySalariesCents: Cents;
  salaryPayDay: number;
  monthlyTaxesCents: Cents;
  taxPayDay: number;
  /** Overdraft interest and bank fees, placed on each month's last day. */
  monthlyFeesCents: Cents;
  /** Planned payments not done. */
  planned: readonly {
    plannedOn: IsoDate;
    amountCents: Cents;
    partnerId?: string | number | null;
  }[];
  safetyCents: Cents;
  overdraftFreeCents: Cents;
  days?: number; // default 91
  weeks?: number; // default 13
}

export interface ForecastPoint {
  on: IsoDate;
  balanceCents: Cents;
  result: ForecastResult;
}

export interface Forecast {
  startOn: IsoDate;
  endOn: IsoDate;
  weeks: (ForecastPoint & { week: number })[];
  /** Month ends of the full months inside the horizon, and its last day. */
  onDates: ForecastPoint[];
  lowest: ForecastPoint;
  expectedInCents: Cents;
  plannedOutCents: Cents;
}

export const forecastResult = (
  balanceCents: Cents,
  safetyCents: Cents,
  overdraftFreeCents: Cents,
): ForecastResult => {
  if (balanceCents >= safetyCents) return 'mjafton';
  if (balanceCents >= 0) return 'ngushte';
  if (balanceCents >= -overdraftFreeCents) return 'me_overdraft';
  return 'nuk_mjafton';
};

/**
 * Anything dated on or before the start day (an overdue loan line, a past
 * expected date, a planned payment not yet done) is placed on the first day
 * of the forecast, so it is not silently dropped.
 */
export const buildForecast = (input: ForecastInput): Forecast => {
  const days = input.days ?? 91;
  const weeks = input.weeks ?? 13;
  const first = addDays(input.startOn, 1);
  const endOn = addDays(input.startOn, days);
  const deltas = new Map<IsoDate, Cents>();
  let expectedInCents = 0;
  let plannedOutCents = 0;
  const add = (on: IsoDate, cents: Cents) => {
    const day = maxDate(on, first);
    if (day > endOn) return false;
    deltas.set(day, (deltas.get(day) ?? 0) + cents);
    return true;
  };

  for (const k of input.installments)
    if (add(k.expectedOn, k.leftCents)) expectedInCents += k.leftCents;
  for (const l of input.loanLines) add(l.dueOn, -l.paymentCents);
  for (const p of input.planned)
    if (add(p.plannedOn, -p.amountCents)) plannedOutCents += p.amountCents;

  // Monthly items: every month that touches the horizon, only dates inside it.
  for (
    let month = input.startOn.slice(0, 8) + '01';
    month <= endOn;
    month = nextMonth(month)
  ) {
    const inRange = (d: IsoDate) => d >= first && d <= endOn;
    const salaryOn = dayOfMonth(month, input.salaryPayDay);
    const taxOn = dayOfMonth(month, input.taxPayDay);
    const feeOn = lastDayOfMonth(month);
    if (inRange(salaryOn)) add(salaryOn, -input.monthlySalariesCents);
    if (inRange(taxOn)) add(taxOn, -input.monthlyTaxesCents);
    if (inRange(feeOn)) add(feeOn, -input.monthlyFeesCents);
  }

  const point = (on: IsoDate, balanceCents: Cents): ForecastPoint => ({
    on,
    balanceCents,
    result: forecastResult(
      balanceCents,
      input.safetyCents,
      input.overdraftFreeCents,
    ),
  });

  const daily = new Map<IsoDate, Cents>();
  let balance = input.startBalanceCents;
  let lowest = point(input.startOn, balance);
  daily.set(input.startOn, balance);
  for (let d = first; d <= endOn; d = addDays(d, 1)) {
    balance += deltas.get(d) ?? 0;
    daily.set(d, balance);
    if (balance < lowest.balanceCents) lowest = point(d, balance);
  }

  const weekPoints = Array.from({ length: weeks }, (_, i) => {
    const on = addDays(input.startOn, 7 * (i + 1));
    return { week: i + 1, ...point(on, daily.get(on) ?? balance) };
  });

  // Month ends from the first full month after the start (as in fixtures.json:
  // the start month is already mostly in the bank data).
  const onDates: ForecastPoint[] = [];
  for (
    let m = lastDayOfMonth(nextMonth(input.startOn));
    m < endOn;
    m = lastDayOfMonth(nextMonth(m))
  ) {
    onDates.push(point(m, daily.get(m) as Cents));
  }
  onDates.push(point(endOn, daily.get(endOn) as Cents));

  return {
    startOn: input.startOn,
    endOn,
    weeks: weekPoints,
    onDates,
    lowest,
    expectedInCents,
    plannedOutCents,
  };
};

/**
 * Shown beside the chart, not subtracted: the whole supplier debt, and the
 * planned payments to suppliers that have a debt (capped at that debt), so
 * "lowest if all of it were paid" counts nothing twice.
 */
export const supplierDebtBeside = (
  lowestCents: Cents,
  debts: readonly { partnerId: string | number; balanceCents: Cents }[],
  planned: readonly {
    partnerId?: string | number | null;
    amountCents: Cents;
  }[],
) => {
  const owed = new Map(
    debts
      .filter((d) => d.balanceCents > 0)
      .map((d) => [d.partnerId, d.balanceCents]),
  );
  const debtCents = [...owed.values()].reduce((a, b) => a + b, 0);
  const plannedBy = new Map<string | number, Cents>();
  for (const p of planned) {
    if (p.partnerId == null || !owed.has(p.partnerId)) continue;
    plannedBy.set(
      p.partnerId,
      (plannedBy.get(p.partnerId) ?? 0) + p.amountCents,
    );
  }
  let plannedToDebtorsCents = 0;
  for (const [id, cents] of plannedBy)
    plannedToDebtorsCents += Math.min(cents, owed.get(id) ?? 0);
  return {
    debtCents,
    plannedToDebtorsCents,
    lowestIfAllPaidCents: lowestCents - (debtCents - plannedToDebtorsCents),
  };
};
