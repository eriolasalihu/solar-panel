import { useState } from 'react';
import { useCommitImport, usePreviewImport } from '@/api/queries';
import {
  IMPORT_COLUMNS,
  IMPORT_MAX_ROWS,
  IMPORT_TEMPLATE_ROWS,
} from '@/config';
import {
  downloadCsv,
  parseCsv,
  sheetToImportRows,
  type ParsedSheet,
} from '@/utils';

/** First sheet of a CSV or .xlsx file as rows of cells. */
async function readSheetFile(file: File): Promise<unknown[][]> {
  if (/\.csv$/i.test(file.name)) return parseCsv(await file.text());
  // Loaded only when someone imports a spreadsheet, so the Excel reader
  // stays out of the main bundle.
  const { readSheet } = await import('read-excel-file/browser');
  return readSheet(file);
}

/**
 * The Excel import wizard: read a file in the browser, ask the server for a
 * dry run (what would be created/updated, and which rows fail), then commit.
 */
export function useStockImport() {
  const [file, setFile] = useState<File | null>(null);
  const [sheet, setSheet] = useState<ParsedSheet | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const preview = usePreviewImport();
  const commit = useCommitImport();

  const reset = () => {
    setFile(null);
    setSheet(null);
    setFileError(null);
    preview.reset();
    commit.reset();
  };

  const readFile = async (picked: File | null) => {
    reset();
    if (!picked) return;
    setFile(picked);
    setReading(true);
    try {
      const parsed = sheetToImportRows(await readSheetFile(picked));
      if (parsed.rows.length === 0) {
        setFileError('Skedari nuk ka asnjë rresht me të dhëna.');
      } else if (parsed.rows.length > IMPORT_MAX_ROWS) {
        setFileError(
          `Skedari ka ${parsed.rows.length} rreshta; maksimumi është ${IMPORT_MAX_ROWS}.`,
        );
      } else {
        setSheet(parsed);
      }
    } catch {
      setFileError(
        'Skedari nuk u lexua. Përdorni .xlsx ose .csv (jo .xls të vjetër).',
      );
    } finally {
      setReading(false);
    }
  };

  const canCheck = Boolean(sheet && sheet.missing.length === 0);

  return {
    file,
    sheet,
    fileError,
    reading,
    canCheck,
    /** The dry run's result, once checked. */
    result: preview.data,
    checking: preview.isPending,
    committing: commit.isPending,
    readFile,
    reset,
    check: () => sheet && preview.mutate(sheet.rows),
    commit: (onDone: () => void) =>
      sheet && commit.mutate(sheet.rows, { onSuccess: onDone }),
    downloadTemplate: () =>
      downloadCsv('shablloni-i-stokut.csv', [
        IMPORT_COLUMNS.map((c) => c.header),
        ...IMPORT_TEMPLATE_ROWS,
      ]),
  };
}
