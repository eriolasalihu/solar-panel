import type { BankAccount } from '../api/bank';
import { formatFinanceDate } from '../format';

/** "deri më …" for every bank balance (A-7): the last imported line, else
 *  the opening date, else nothing known yet. */
export const freshness = (a: BankAccount) =>
  a.dataUntil
    ? `deri më ${formatFinanceDate(a.dataUntil, false)}${a.stale ? ' · e vjetër' : ''}`
    : a.openingOn
      ? `deri më ${formatFinanceDate(a.openingOn, false)} · pa import`
      : 'pa të dhëna';
