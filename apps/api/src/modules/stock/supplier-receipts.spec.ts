import { groupReceipts, type ReceiptInput } from './supplier-receipts';

const lito = { id: 1, name: 'Lito Power' };
const alfa = { id: 2, name: 'Alfa Solar' };

describe('groupReceipts', () => {
  it('adds up the pieces per supplier, most first, «pa furnitor» last', () => {
    const rows: ReceiptInput[] = [
      {
        date: '2026-11-02',
        quantity: 100,
        place: 'depo',
        source: 'Kontejner 1',
        supplier: lito,
      },
      {
        date: '2026-12-01',
        quantity: 200,
        place: 'dogane',
        source: 'DRG-2026-014',
        supplier: lito,
      },
      {
        date: '2026-11-20',
        quantity: 50,
        place: 'objekt',
        source: 'Dërgesë · Rahovec',
        supplier: alfa,
      },
      {
        date: '2026-10-01',
        quantity: 11,
        place: 'depo',
        source: 'Sasia fillestare',
        supplier: null,
      },
      {
        date: '2026-12-05',
        quantity: 0,
        place: 'depo',
        source: 'bosh',
        supplier: alfa,
      },
    ];

    const groups = groupReceipts(rows);

    expect(groups.map((g) => [g.supplier?.name ?? null, g.total])).toEqual([
      ['Lito Power', 300],
      ['Alfa Solar', 50],
      [null, 11],
    ]);
    // Newest first inside a supplier; a zero line is left out.
    expect(groups[0].entries.map((e) => e.source)).toEqual([
      'DRG-2026-014',
      'Kontejner 1',
    ]);
    expect(groups[1].entries).toHaveLength(1);
  });
});
