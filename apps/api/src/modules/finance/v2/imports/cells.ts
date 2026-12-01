// Cell readers shared by the Excel imports (bank, kartela, loan plan).
// A sheet arrives as rows of raw cells (whatever the Excel reader gives:
// string, number, Date, null), so nothing here depends on a library.

import { Cents } from '../engine/money';
import { IsoDate } from '../engine/dates';

export type Cell = string | number | boolean | Date | null | undefined;
export type Row = readonly Cell[];

/** Lower case, no accents, single spaces, no punctuation around words:
 *  "Emërtimi  Kontoja" and "emertimi kontoja" are the same header. */
export const normalizeText = (value: Cell): string =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[_\-./]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const cellText = (value: Cell): string =>
  value instanceof Date
    ? value.toISOString().slice(0, 10)
    : String(value ?? '').trim();

/**
 * An amount in euro to cents. Accepts numbers and the usual written forms:
 * "1.234,56", "1,234.56", "1234,56", "-35.00", "€ 1 234,56".
 * Empty → 0. Anything else → null (the caller marks the row "kontrollo").
 */
export const parseAmountCents = (value: Cell): Cents | null => {
  if (value == null || value === '') return 0;
  if (typeof value === 'number')
    return Number.isFinite(value) ? Math.round(value * 100) : null;
  let text = String(value).replace(/[€\s ]/g, '');
  if (text === '') return 0;
  const negative = /^\(.*\)$/.test(text) || text.startsWith('-');
  text = text.replace(/[()\-+]/g, '');
  const lastComma = text.lastIndexOf(',');
  const lastDot = text.lastIndexOf('.');
  // The separator that comes last is the decimal one, if 1–2 digits follow it.
  const decimalAt = Math.max(lastComma, lastDot);
  let whole = text;
  let frac = '';
  if (decimalAt >= 0 && text.length - decimalAt - 1 <= 2) {
    whole = text.slice(0, decimalAt);
    frac = text.slice(decimalAt + 1);
  }
  whole = whole.replace(/[.,']/g, '');
  if (!/^\d*$/.test(whole) || !/^\d*$/.test(frac) || whole + frac === '')
    return null;
  const cents = Number(whole || '0') * 100 + Number((frac + '00').slice(0, 2));
  return negative ? -cents : cents;
};

/** Excel's day 0 is 30 Dec 1899 (with its 1900 leap-year bug built in). */
const EXCEL_EPOCH_UTC = Date.UTC(1899, 11, 30);

const isoFromParts = (y: number, m: number, d: number): IsoDate | null => {
  if (y < 100) y += 2000;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  )
    return null;
  return date.toISOString().slice(0, 10);
};

/**
 * A date cell to an ISO day. Accepts Date objects, Excel serial numbers,
 * "20.11.2026" / "20/11/2026" (day first, as Pro-Data writes) and "2026-11-20".
 */
export const parseDate = (value: Cell): IsoDate | null => {
  if (value == null || value === '') return null;
  if (value instanceof Date) {
    // Excel readers build dates at UTC midnight; read them back in UTC.
    if (Number.isNaN(value.getTime())) return null;
    return isoFromParts(
      value.getUTCFullYear(),
      value.getUTCMonth() + 1,
      value.getUTCDate(),
    );
  }
  if (typeof value === 'number') {
    if (value < 1 || value > 100_000) return null;
    return new Date(EXCEL_EPOCH_UTC + Math.floor(value) * 86_400_000)
      .toISOString()
      .slice(0, 10);
  }
  const text = String(value).trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(text);
  if (m) return isoFromParts(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/.exec(text);
  if (m) return isoFromParts(Number(m[3]), Number(m[2]), Number(m[1]));
  return null;
};

/**
 * Finds the header row and maps each wanted field to its column, by name.
 * `headers` maps a field to the accepted header names (from settings, so a
 * renamed column is fixed without a release). The header row is the first
 * row in the first `scanRows` that holds at least `minFound` of the fields.
 */
export const findColumns = <F extends string>(
  rows: readonly Row[],
  headers: Readonly<Record<F, readonly string[]>>,
  minFound: number,
  scanRows = 20,
): {
  headerRow: number;
  columns: Partial<Record<F, number>>;
  missing: F[];
} | null => {
  const wanted = Object.entries(headers) as [F, readonly string[]][];
  for (let r = 0; r < Math.min(rows.length, scanRows); r++) {
    const cells = rows[r].map(normalizeText);
    const columns: Partial<Record<F, number>> = {};
    for (const [field, names] of wanted) {
      const accepted = names.map(normalizeText);
      const at = cells.findIndex((c) => c !== '' && accepted.includes(c));
      if (at >= 0) columns[field] = at;
    }
    if (Object.keys(columns).length >= minFound) {
      const missing = wanted.map(([f]) => f).filter((f) => columns[f] == null);
      return { headerRow: r, columns, missing };
    }
  }
  return null;
};
