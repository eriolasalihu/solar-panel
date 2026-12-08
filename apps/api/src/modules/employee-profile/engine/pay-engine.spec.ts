import { AbsenceKind, AbsenceState, EmployeeDocKind } from '@prisma/client';
import { usedInMonth } from './leave-engine';
import {
  certificatesDue,
  certificateState,
  currentSalary,
  percentText,
  salaryChanges,
} from './pay-engine';
import { attention } from './profile-engine';

const salary = (
  id: number,
  fromOn: string,
  grossCents: number,
  cancelledAt: Date | null = null,
) => ({ id, fromOn, grossCents, cancelledAt });

describe('salary (spec 5, 8.5, rule A-2)', () => {
  const rows = [
    salary(1, '2024-03-01', 100_000),
    salary(2, '2025-03-01', 110_000),
    salary(3, '2026-01-01', 120_000),
  ];

  it('takes the latest row that has started', () => {
    expect(currentSalary(rows, '2026-12-08')?.grossCents).toBe(120_000);
    expect(currentSalary(rows, '2025-12-31')?.grossCents).toBe(110_000);
    expect(currentSalary(rows, '2024-01-01')).toBeNull();
  });

  it('ignores a future row until its day, and a cancelled row always', () => {
    const later = [...rows, salary(4, '2027-01-01', 130_000)];
    expect(currentSalary(later, '2026-12-31')?.grossCents).toBe(120_000);
    expect(currentSalary(later, '2027-01-01')?.grossCents).toBe(130_000);
    const wrong = [...rows, salary(5, '2026-06-01', 999_00, new Date())];
    expect(currentSalary(wrong, '2026-12-08')?.grossCents).toBe(120_000);
  });

  it('lists the changes newest first, each with the amount it replaced', () => {
    const changes = salaryChanges(rows);
    expect(changes.map((c) => c.row.id)).toEqual([3, 2, 1]);
    expect(changes.map((c) => c.previousCents)).toEqual([
      110_000,
      100_000,
      null,
    ]);
  });

  it('keeps the old rows: a change adds, it never replaces', () => {
    const after = [...rows, salary(4, '2027-01-01', 130_000)];
    expect(salaryChanges(after)).toHaveLength(4);
    expect(salaryChanges(after)[1]!.row.grossCents).toBe(120_000);
  });

  it('writes the pension split', () => {
    expect(percentText(500)).toBe('5%');
    expect(percentText(250)).toBe('2,5%');
  });
});

describe('certificates (8.2, 6.6, section 7)', () => {
  const today = '2026-12-08';

  it('is Vlen, Skadon së shpejti within 30 days, Skaduar after', () => {
    expect(certificateState(null, today).state).toBe('VLEN');
    expect(certificateState('2027-05-14', today).state).toBe('VLEN');
    expect(certificateState('2027-01-07', today)).toEqual({
      state: 'SKADON',
      days: 30,
    });
    expect(certificateState('2027-01-08', today).state).toBe('VLEN');
    expect(certificateState('2026-12-07', today)).toEqual({
      state: 'SKADUAR',
      days: -1,
    });
  });

  it('lists expired and soon ones, expired first; a renewal stops them', () => {
    const rows = [
      {
        id: 1,
        name: 'Puna në lartësi',
        expiresOn: '2026-12-20',
        cancelledAt: null,
      },
      { id: 2, name: 'Patentë B', expiresOn: '2026-11-02', cancelledAt: null },
      { id: 3, name: 'Elektrik', expiresOn: '2031-03-09', cancelledAt: null },
      {
        id: 4,
        name: 'Cancelled',
        expiresOn: '2026-11-01',
        cancelledAt: new Date(),
      },
    ];
    expect(certificatesDue(rows, today).map((d) => d.row.id)).toEqual([2, 1]);
    const renewed = [
      ...rows,
      { id: 5, name: 'patentë b ', expiresOn: '2036-11-02', cancelledAt: null },
    ];
    expect(certificatesDue(renewed, today).map((d) => d.row.id)).toEqual([1]);
  });

  it('puts certificates right after open requests in Kërkon vëmendje', () => {
    const items = attention(
      {
        contracts: [
          {
            id: 1,
            kind: 'CONTRACT',
            startsOn: '2025-01-01',
            endsOn: '2027-01-15',
            probationEndsOn: null,
            cancelledAt: null,
          },
        ],
        checklist: {
          rows: [{ kind: EmployeeDocKind.DIPLOME, present: false }],
        },
        required: [EmployeeDocKind.DIPLOME],
        certificates: [
          {
            id: 9,
            name: 'Patentë B',
            expiresOn: '2026-11-02',
            expired: true,
            days: -36,
          },
        ],
      },
      today,
    );
    expect(items.map((i) => i.kind)).toEqual([
      'cert_expired',
      'contract_ends',
      'document_missing',
    ]);
    expect(items[0]).toMatchObject({
      tab: 'personal',
      name: 'Patentë B',
      certificateId: 9,
    });
  });
});

describe('the month for Financa (spec 10)', () => {
  const holidays = new Set(['2026-12-25']);
  const row = (
    id: number,
    kind: AbsenceKind,
    fromOn: string,
    toOn: string,
    state: AbsenceState = AbsenceState.APROVUAR,
  ) => ({ id, kind, state, fromOn, toOn, excludedDates: [] as string[] });

  it('counts only the month, with sick and unpaid apart', () => {
    const used = usedInMonth(
      [
        row(1, AbsenceKind.VJETOR, '2026-12-28', '2027-01-04'),
        row(2, AbsenceKind.MJEKESOR, '2026-12-29', '2026-12-29'),
        row(3, AbsenceKind.PA_PAGESE, '2026-12-24', '2026-12-25'),
        row(
          4,
          AbsenceKind.LEJE,
          '2026-12-10',
          '2026-12-10',
          AbsenceState.KERKUAR,
        ),
      ],
      '2026-12',
      holidays,
    );
    // 28–31 Dec are 4 working days; the sick day on the 29th counts as sick.
    expect(used.annual).toEqual(['2026-12-28', '2026-12-30', '2026-12-31']);
    expect(used.sick).toEqual(['2026-12-29']);
    // The 25th is a holiday; a request is not counted.
    expect(used.unpaid).toEqual(['2026-12-24']);
    expect(used.leje).toEqual([]);
  });
});
