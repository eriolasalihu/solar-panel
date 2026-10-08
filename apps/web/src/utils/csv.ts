/** How often `sep` appears outside quotes, to guess the separator. */
const countOutsideQuotes = (line: string, sep: string) => {
  let inQuotes = false;
  let count = 0;
  for (const char of line) {
    if (char === '"') inQuotes = !inQuotes;
    else if (char === sep && !inQuotes) count += 1;
  }
  return count;
};

/**
 * Reads CSV text into rows of cells. Handles a UTF-8 BOM, CRLF line ends,
 * quoted values with "" escapes and line breaks, and either ';' (Excel with
 * European settings) or ',' as the separator, guessed from the first line.
 * Blank lines are dropped.
 */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '');
  const firstLine = source.split(/\r?\n/, 1)[0] ?? '';
  const sep =
    countOutsideQuotes(firstLine, ';') >= countOutsideQuotes(firstLine, ',')
      ? ';'
      : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const endField = () => {
    row.push(field);
    field = '';
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (inQuotes) {
      if (char !== '"') field += char;
      else if (source[i + 1] === '"') {
        field += '"';
        i += 1;
      } else inQuotes = false;
    } else if (char === '"' && field === '') {
      inQuotes = true;
    } else if (char === sep) {
      endField();
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i += 1;
      endRow();
    } else {
      field += char;
    }
  }
  if (field !== '' || row.length > 0) endRow();

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

const quoteCell = (value: string) =>
  /[";,\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

/**
 * Saves rows as a ';'-separated CSV file. The BOM makes Excel read it as
 * UTF-8, so ë and ç survive.
 */
export function downloadCsv(filename: string, rows: string[][]) {
  const text = `\uFEFF${rows.map((r) => r.map(quoteCell).join(';')).join('\r\n')}`;
  const url = URL.createObjectURL(
    new Blob([text], { type: 'text/csv;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
