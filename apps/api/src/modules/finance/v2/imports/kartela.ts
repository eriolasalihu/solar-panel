// Kartela Excel of one partner from Pro-Data (spec 7.4). Read only for
// "Krahaso me Pro-Data": nothing is written except the stored file. No
// sample file yet, so columns are found by header name (setting
// `kartela_excel_headers`, default below), like the bank Excel.

import { IsoDate } from '../engine/dates';
import { Cents } from '../engine/money';
import {
  cellText,
  findColumns,
  parseAmountCents,
  parseDate,
  Row,
} from './cells';

export type KartelaField =
  'date' | 'document' | 'description' | 'debit' | 'credit' | 'balance';

export const DEFAULT_KARTELA_HEADERS: Readonly<
  Record<KartelaField, readonly string[]>
> = {
  date: ['Data', 'Data e dokumentit', 'Data_Dok'],
  document: ['Dokumenti', 'Nr. dok', 'Nr dok', 'Nr. i dokumentit', 'Numri'],
  description: ['Pershkrimi', 'Përshkrimi', 'Pershkrim'],
  debit: ['Debi', 'Debia', 'Debit'],
  credit: ['Kredi', 'Kredia', 'Credit'],
  balance: ['Saldo', 'Bilanci', 'Balance'],
};

const REQUIRED: readonly KartelaField[] = ['date', 'debit', 'credit'];

export interface KartelaLine {
  rowNo: number;
  date: IsoDate;
  document: string;
  description: string;
  debitCents: Cents;
  creditCents: Cents;
  /** Pro-Data's running balance on the line, when the column exists. */
  balanceCents: Cents | null;
}

export type KartelaParse =
  | { ok: false; missing: KartelaField[] }
  | {
      ok: true;
      lines: KartelaLine[];
      debitCents: Cents;
      creditCents: Cents;
      /** The last running balance in the file, if it has the column. */
      lastBalanceCents: Cents | null;
      badRows: number[];
    };

export const parseKartelaRows = (
  rows: readonly Row[],
  headers: Readonly<
    Record<KartelaField, readonly string[]>
  > = DEFAULT_KARTELA_HEADERS,
): KartelaParse => {
  const found = findColumns(rows, headers, REQUIRED.length);
  if (!found || REQUIRED.some((f) => found.columns[f] == null))
    return {
      ok: false,
      missing: found
        ? REQUIRED.filter((f) => found.columns[f] == null)
        : [...REQUIRED],
    };
  const col = found.columns;
  const get = (row: Row, f: KartelaField) =>
    col[f] == null ? null : row[col[f] as number];
  const lines: KartelaLine[] = [];
  const badRows: number[] = [];
  for (let r = found.headerRow + 1; r < rows.length; r++) {
    const row = rows[r];
    if (row.every((c) => cellText(c) === '')) continue;
    const date = parseDate(get(row, 'date'));
    // Opening and totals rows have no date: skip them quietly.
    if (!date) continue;
    const debit = parseAmountCents(get(row, 'debit'));
    const credit = parseAmountCents(get(row, 'credit'));
    if (debit == null || credit == null) {
      badRows.push(r + 1);
      continue;
    }
    const balanceCell = get(row, 'balance');
    lines.push({
      rowNo: r + 1,
      date,
      document: cellText(get(row, 'document')),
      description: cellText(get(row, 'description')),
      debitCents: debit,
      creditCents: credit,
      balanceCents:
        col.balance == null || cellText(balanceCell) === ''
          ? null
          : parseAmountCents(balanceCell),
    });
  }
  const withBalance = lines.filter((l) => l.balanceCents != null);
  return {
    ok: true,
    lines,
    debitCents: lines.reduce((a, l) => a + l.debitCents, 0),
    creditCents: lines.reduce((a, l) => a + l.creditCents, 0),
    lastBalanceCents: withBalance.length
      ? (withBalance[withBalance.length - 1].balanceCents as Cents)
      : null,
    badRows,
  };
};
