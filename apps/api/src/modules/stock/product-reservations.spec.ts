import { listReservations, type Reservation } from './product-reservations';

const agoni = { id: 4, fullName: 'Agoni' };
const besi = { id: 5, fullName: 'Besi' };
const fabrika = { id: 7, title: 'Fabrika, Ferizaj' };

const row = (r: Partial<Reservation>): Reservation => ({
  kind: 'kerkese',
  ref: 'Kërkesë #1',
  status: 'MIRATUAR',
  project: fabrika,
  quantity: 10,
  requestedAt: '2026-12-01',
  requestedBy: agoni,
  approvedAt: null,
  approvedBy: null,
  neededBy: null,
  note: null,
  ...r,
});

describe('listReservations', () => {
  it('adds up the lines, newest reservation first, skips empty ones', () => {
    const result = listReservations([
      // Asked long ago, approved on 10 Dec: reserved since the approval.
      row({
        ref: 'Kërkesë #3',
        requestedAt: '2026-11-20',
        approvedAt: '2026-12-10',
        approvedBy: besi,
        quantity: 100,
      }),
      row({
        kind: 'transport',
        ref: 'KR-2026-004',
        status: 'KERKUAR',
        requestedAt: '2026-12-05',
        neededBy: '2026-12-20',
        quantity: 36,
      }),
      row({ ref: 'KR-2026-009', kind: 'transport', quantity: 0 }),
      row({
        kind: 'transport',
        ref: 'KR-2026-006',
        status: 'PLANIFIKUAR',
        requestedAt: '2026-12-12',
        quantity: 72,
      }),
    ]);

    expect(result.total).toBe(208);
    expect(result.entries.map((e) => e.ref)).toEqual([
      'KR-2026-006',
      'Kërkesë #3',
      'KR-2026-004',
    ]);
  });

  it('is empty when nothing is held', () => {
    expect(listReservations([])).toEqual({ total: 0, entries: [] });
  });
});
