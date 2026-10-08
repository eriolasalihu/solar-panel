import { IMPORT_COLUMNS } from '@/config/stock';
import type {
  ImportNumberField,
  ImportRow,
  ImportTextField,
} from '@/interfaces';

/** "Njësia " -> "njesia", "Çmimi" -> "cmimi": no case, accents or spaces. */
const normalizeHeader = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const COLUMN_BY_HEADER = new Map(
  IMPORT_COLUMNS.flatMap((column) =>
    [column.header, ...column.aliases].map(
      (alias) => [normalizeHeader(alias), column] as const,
    ),
  ),
);

const cellText = (cell: unknown): string => {
  if (cell === null || cell === undefined) return '';
  if (typeof cell === 'string') return cell.trim();
  if (typeof cell === 'number' || typeof cell === 'boolean') {
    return String(cell);
  }
  return cell instanceof Date ? cell.toISOString().slice(0, 10) : '';
};

/** 1200, "1 200", "1200,5" -> numbers; anything else -> NaN. */
const cellNumber = (cell: unknown): number => {
  if (typeof cell === 'number') return cell;
  const text = cellText(cell).replace(/\s/g, '');
  return Number(text.includes('.') ? text : text.replace(',', '.'));
};

export interface ParsedSheet {
  rows: ImportRow[];
  /** Template headers of required columns the sheet doesn't have. */
  missing: string[];
  /** Headers that matched no column and were left out. */
  ignored: string[];
  /** Cells that couldn't be read (e.g. text in "Sasia"); left out too. */
  problems: { row: number; message: string }[];
}

/**
 * Turns a sheet (first row = headers, from a CSV or an .xlsx) into import
 * rows. Headers may be Albanian or English, in any order; blank rows are
 * skipped, so `row` numbers count data rows the way the server does.
 */
export function sheetToImportRows(sheet: unknown[][]): ParsedSheet {
  const [headerRow = [], ...dataRows] = sheet;
  const headers = headerRow.map(cellText);
  const columns = headers.map((h) => COLUMN_BY_HEADER.get(normalizeHeader(h)));
  const found = new Set(columns.map((c) => c?.field));

  const problems: ParsedSheet['problems'] = [];
  const rows = dataRows
    .filter((cells) => cells.some((cell) => cellText(cell) !== ''))
    .map((cells, index): ImportRow => {
      const texts: Partial<Record<ImportTextField, string>> = {};
      const numbers: Partial<Record<ImportNumberField, number>> = {};
      columns.forEach((column, i) => {
        const text = cellText(cells[i]);
        if (!column || text === '') return;
        if (!column.numeric) {
          texts[column.field] = text;
          return;
        }
        const value = cellNumber(cells[i]);
        if (Number.isFinite(value)) numbers[column.field] = value;
        else {
          problems.push({
            row: index + 1,
            message: `"${column.header}" nuk është numër: ${text}`,
          });
        }
      });
      // A missing required column is reported via `missing`; a blank
      // required cell is reported by the server's dry run for that row.
      return { sku: '', name: '', category: '', ...texts, ...numbers };
    });

  return {
    rows,
    missing: IMPORT_COLUMNS.filter(
      (c) => c.required && !found.has(c.field),
    ).map((c) => c.header),
    ignored: headers.filter((h, i) => h !== '' && !columns[i]),
    problems,
  };
}
