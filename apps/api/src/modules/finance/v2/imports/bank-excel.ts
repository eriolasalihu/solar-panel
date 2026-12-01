// Bank Excel exported from Pro-Data ("Regjistrimi i ekstraktit", spec 7.2).
// Columns are found by header name, never by position. The names live in
// the setting `bank_excel_headers`; DEFAULT_BANK_HEADERS is its default.

import { Cents } from '../engine/money';
import { IsoDate } from '../engine/dates';
import {
  cellText,
  findColumns,
  parseAmountCents,
  parseDate,
  Row,
} from './cells';

export type BankField =
  | 'prodataId'
  | 'txnType'
  | 'valueOn'
  | 'accountCode'
  | 'accountName'
  | 'subject'
  | 'employee'
  | 'description'
  | 'reference'
  | 'in'
  | 'out'
  | 'location';

/** From Erza's screenshot of Pro-Data (reference/prodata-regjistrimi-i-ekstraktit.png). */
export const DEFAULT_BANK_HEADERS: Readonly<
  Record<BankField, readonly string[]>
> = {
  prodataId: ['ID'],
  txnType: ['Lloji i transaksionit'],
  valueOn: ['Data_Val', 'Data Val', 'Data e valutës'],
  accountCode: ['Kontoja', 'Konto'],
  accountName: ['Emertimi Kontoja', 'Emërtimi i kontos'],
  subject: ['Subjekti'],
  employee: ['Punetori', 'Punëtori'],
  description: ['Pershkrimi', 'Përshkrimi'],
  reference: ['Referenca'],
  in: ['Hyrje'],
  out: ['Dalje'],
  location: ['Lokacioni'],
};

/** Without these a line cannot be stored. */
const REQUIRED: readonly BankField[] = ['prodataId', 'valueOn', 'in', 'out'];

export interface BankLineIn {
  /** 1-based row number in the sheet, for messages. */
  rowNo: number;
  prodataId: string;
  txnType: string;
  valueOn: IsoDate;
  accountCode: string;
  accountName: string;
  subject: string;
  employee: string;
  description: string;
  reference: string;
  inCents: Cents;
  outCents: Cents;
  location: string;
}

export type BankRowProblem =
  | { rowNo: number; kind: 'no_id' }
  | { rowNo: number; kind: 'bad_date'; value: string }
  | { rowNo: number; kind: 'bad_amount'; value: string }
  | { rowNo: number; kind: 'in_and_out' }
  | { rowNo: number; kind: 'duplicate_id'; prodataId: string };

export type BankParse =
  | { ok: false; reason: 'no_header'; missing: BankField[] }
  | {
      ok: true;
      headerRow: number;
      /** Optional columns the file does not have. */
      missingOptional: BankField[];
      lines: BankLineIn[];
      problems: BankRowProblem[];
      fromOn: IsoDate | null;
      toOn: IsoDate | null;
    };

export const parseBankRows = (
  rows: readonly Row[],
  headers: Readonly<
    Record<BankField, readonly string[]>
  > = DEFAULT_BANK_HEADERS,
): BankParse => {
  const found = findColumns(rows, headers, REQUIRED.length);
  if (!found || REQUIRED.some((f) => found.columns[f] == null)) {
    return {
      ok: false,
      reason: 'no_header',
      missing: found
        ? REQUIRED.filter((f) => found.columns[f] == null)
        : [...REQUIRED],
    };
  }
  const col = found.columns;
  const get = (row: Row, f: BankField) =>
    col[f] == null ? null : row[col[f] as number];
  const text = (row: Row, f: BankField) => cellText(get(row, f));

  const lines: BankLineIn[] = [];
  const problems: BankRowProblem[] = [];
  const seen = new Set<string>();
  for (let r = found.headerRow + 1; r < rows.length; r++) {
    const row = rows[r];
    const rowNo = r + 1;
    if (row.every((c) => cellText(c) === '')) continue;
    const prodataId = text(row, 'prodataId');
    // Pro-Data sheets end with a totals row that has amounts but no ID.
    if (!prodataId) {
      problems.push({ rowNo, kind: 'no_id' });
      continue;
    }
    if (seen.has(prodataId)) {
      problems.push({ rowNo, kind: 'duplicate_id', prodataId });
      continue;
    }
    const valueOn = parseDate(get(row, 'valueOn'));
    if (!valueOn) {
      problems.push({ rowNo, kind: 'bad_date', value: text(row, 'valueOn') });
      continue;
    }
    const inCents = parseAmountCents(get(row, 'in'));
    const outCents = parseAmountCents(get(row, 'out'));
    if (inCents == null || outCents == null) {
      problems.push({
        rowNo,
        kind: 'bad_amount',
        value: inCents == null ? text(row, 'in') : text(row, 'out'),
      });
      continue;
    }
    if (inCents !== 0 && outCents !== 0) {
      problems.push({ rowNo, kind: 'in_and_out' });
      continue;
    }
    seen.add(prodataId);
    lines.push({
      rowNo,
      prodataId,
      txnType: text(row, 'txnType'),
      valueOn,
      accountCode: text(row, 'accountCode'),
      accountName: text(row, 'accountName'),
      subject: text(row, 'subject'),
      employee: text(row, 'employee'),
      description: text(row, 'description'),
      reference: text(row, 'reference'),
      // A negative "Hyrje" is money out and the other way round.
      inCents: Math.max(0, inCents) + Math.max(0, -outCents),
      outCents: Math.max(0, outCents) + Math.max(0, -inCents),
      location: text(row, 'location'),
    });
  }
  const dates = lines.map((l) => l.valueOn).sort();
  return {
    ok: true,
    headerRow: found.headerRow,
    missingOptional: found.missing.filter((f) => !REQUIRED.includes(f)),
    lines,
    problems,
    fromOn: dates[0] ?? null,
    toOn: dates[dates.length - 1] ?? null,
  };
};
