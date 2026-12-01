import { parseKartelaRows } from './kartela';

describe('parseKartelaRows', () => {
  it('finds the columns by name and sums debit and credit', () => {
    const r = parseKartelaRows([
      ['Kartela e furnitorit', null],
      ['Data', 'Dokumenti', 'Përshkrimi', 'Debi', 'Kredi', 'Saldo'],
      ['Saldo fillestare', null, null, null, null, '0'],
      ['01.11.2026', 'F-1', 'Fatura', '0', '1.000,00', '1.000,00'],
      ['10.11.2026', 'B-7', 'Pagesë', '400,00', '0', '600,00'],
      [null, null, 'Totali', '400,00', '1.000,00', null],
    ]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.lines).toHaveLength(2);
    expect(r.debitCents).toBe(40_000);
    expect(r.creditCents).toBe(100_000);
    expect(r.lastBalanceCents).toBe(60_000);
    expect(r.lines[0]).toMatchObject({ date: '2026-11-01', document: 'F-1' });
  });

  it('says which required columns are missing', () => {
    const r = parseKartelaRows([
      ['Data', 'Shuma'],
      ['01.11.2026', '5'],
    ]);
    expect(r).toEqual({ ok: false, missing: ['date', 'debit', 'credit'] });
  });
});
