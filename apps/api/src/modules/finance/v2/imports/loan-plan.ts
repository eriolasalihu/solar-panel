// Amortisation plan from the bank, Excel form (spec 7.3). A PDF plan is read
// by the assistant into the same rows and then goes through checkLoanPlan.
// No sample file yet: headers are a setting, the defaults are guesses in
// Albanian and English and must be confirmed with the first real file.

import { Cents } from '../engine/money';
import { IsoDate } from '../engine/dates';
import {
  findColumns,
  parseAmountCents,
  parseDate,
  Row,
  cellText,
} from './cells';

export type LoanField =
  'no' | 'dueOn' | 'payment' | 'interest' | 'principal' | 'balance';

export const DEFAULT_LOAN_HEADERS: Readonly<
  Record<LoanField, readonly string[]>
> = {
  no: ['Nr', 'Nr.', 'No', 'Kësti nr', 'Rata'],
  dueOn: ['Data', 'Data e pagesës', 'Afati', 'Due date', 'Date'],
  payment: ['Kësti', 'Pagesa', 'Shuma e këstit', 'Payment', 'Installment'],
  interest: ['Interesi', 'Kamata', 'Interest'],
  principal: ['Principali', 'Kryegjëja', 'Kryegjeja', 'Principal'],
  balance: [
    'Bilanci',
    'Saldo',
    'Mbetja',
    'Borxhi i mbetur',
    'Balance',
    'Outstanding',
  ],
};

export interface LoanRowIn {
  no: number;
  dueOn: IsoDate;
  paymentCents: Cents;
  interestCents: Cents;
  principalCents: Cents;
  balanceCents: Cents;
}

export type LoanParse =
  | { ok: false; missing: LoanField[] }
  | { ok: true; rows: LoanRowIn[]; badRows: number[] };

export const parseLoanRows = (
  rows: readonly Row[],
  headers: Readonly<
    Record<LoanField, readonly string[]>
  > = DEFAULT_LOAN_HEADERS,
): LoanParse => {
  const all = Object.keys(headers) as LoanField[];
  const found = findColumns(rows, headers, 4);
  if (!found || found.missing.length > 0)
    return { ok: false, missing: found ? found.missing : all };
  const c = found.columns as Record<LoanField, number>;
  const out: LoanRowIn[] = [];
  const badRows: number[] = [];
  for (let r = found.headerRow + 1; r < rows.length; r++) {
    const row = rows[r];
    if (row.every((x) => cellText(x) === '')) continue;
    const no = Number(cellText(row[c.no]).replace(/\D/g, ''));
    const dueOn = parseDate(row[c.dueOn]);
    const money = [c.payment, c.interest, c.principal, c.balance].map((i) =>
      parseAmountCents(row[i]),
    );
    // Totals rows have no number or no date: skip them quietly.
    if (!no || !dueOn) continue;
    if (money.some((m) => m == null)) {
      badRows.push(r + 1);
      continue;
    }
    const [paymentCents, interestCents, principalCents, balanceCents] =
      money as Cents[];
    out.push({
      no,
      dueOn,
      paymentCents,
      interestCents,
      principalCents,
      balanceCents,
    });
  }
  return { ok: true, rows: out, badRows };
};
