import { makeXlsx } from '../../../../../test/support/xlsx';
import { readFirstSheet } from './excel';

const XLSX =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

describe('readFirstSheet', () => {
  it('reads text and numbers from an .xlsx', async () => {
    const buf = makeXlsx([
      ['ID', 'Data_Val', 'Hyrje'],
      ['A-1', '03.11.2026', 1250.5],
    ]);
    const rows = await readFirstSheet(buf, XLSX);
    expect(rows).toEqual([
      ['ID', 'Data_Val', 'Hyrje'],
      ['A-1', '03.11.2026', 1250.5],
    ]);
  });

  it('refuses anything that is not .xlsx', async () => {
    expect(
      await readFirstSheet(Buffer.from('x'), 'application/pdf'),
    ).toBeNull();
  });
});
