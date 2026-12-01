import { readSheet } from 'read-excel-file/node';
import { Row } from './cells';

const XLSX =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** The first sheet of an .xlsx file as rows of cells. */
export const readFirstSheet = async (
  data: Buffer,
  mimeType: string,
): Promise<Row[] | null> => {
  if (mimeType !== XLSX) return null;
  const rows = await readSheet(data);
  return rows as unknown as Row[];
};
