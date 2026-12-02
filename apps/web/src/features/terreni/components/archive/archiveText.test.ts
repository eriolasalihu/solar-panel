import { describe, expect, it } from 'vitest';
import type { ArchiveMissing, ArchiveRow } from '@/features/terreni/shared';
import {
  addDaysIso,
  counterCards,
  longDay,
  missingText,
  monthGrid,
  monthTitle,
  rowAside,
  shiftMonth,
} from './archiveText';

const row = (over: Partial<ArchiveRow> = {}): ArchiveRow =>
  ({
    id: 'r',
    reportNo: 26,
    projectId: 1,
    projectTitle: 'Demo',
    reportDate: '2026-11-23',
    submittedAt: '2026-11-23T14:10:00.000Z',
    phase: {
      code: 'F8',
      nr: '8.10',
      title: 'Lidhjet',
      shortTitle: 'Lidhjet e kabllove',
    },
    lineLabels: ['+2 AC'],
    photos: 3,
    statusLabel: 'miratuar',
    problemLevel: 'none',
    hasProblem: false,
    late: false,
    isNoWork: false,
    noWorkReason: null,
    note: null,
    decidedBy: 'Vigan',
    decidedAt: '2026-11-23T16:40:00.000Z',
    reviewNote: null,
    correction: null,
    ...over,
  }) as ArchiveRow;

describe('archive dates', () => {
  it('moves days and months across their ends', () => {
    expect(addDaysIso('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDaysIso('2026-03-01', -1)).toBe('2026-02-28');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-03', -1)).toBe('2026-02');
  });
  it('names the month and the day', () => {
    expect(monthTitle('2026-11')).toBe('Nëntor 2026');
    expect(longDay('2026-11-23')).toBe('e hënë, 23 nëntor 2026');
  });
  it('lays November 2026 out from Monday', () => {
    const weeks = monthGrid('2026-11');
    expect(weeks[0]).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
      '2026-11-01',
    ]);
    expect(weeks.at(-1)?.[0]).toBe('2026-11-30');
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(30);
  });
});

describe('counterCards', () => {
  it('writes the four counters as the canvas does', () => {
    const cards = counterCards({
      reports: 6,
      projects: 3,
      approved: 3,
      returned: 1,
      waiting: 2,
      missing: 2,
    });
    expect(cards.map((c) => `${c.value} ${c.label}`)).toEqual([
      '6 raporte nga 3 projekte',
      '4 të mbyllura: 3 miratuar, 1 kthyer',
      '2 presin shqyrtimin',
      '2 projekte pa raport pune',
    ]);
  });
  it('uses the singular', () => {
    const cards = counterCards({
      reports: 1,
      projects: 1,
      approved: 1,
      returned: 0,
      waiting: 1,
      missing: 1,
    });
    expect(cards.map((c) => c.label)).toEqual([
      'raport nga 1 projekt',
      'i mbyllur: 1 miratuar',
      'pret shqyrtimin',
      'projekt pa raport pune',
    ]);
  });
});

describe('rowAside', () => {
  const now = new Date('2026-11-24T15:00:00.000Z');
  it('says who decided, when, and the correction or note', () => {
    expect(rowAside(row(), '17:00', now)).toBe('Vigan · 17:40');
    expect(rowAside(row({ reviewNote: 'Në rregull.' }), '17:00', now)).toBe(
      'Vigan · 17:40 · «Në rregull.»',
    );
    expect(
      rowAside(
        row({
          statusLabel: 'miratuar_me_korrigjim',
          correction: 'pranoi 100 nga 104 panele',
        }),
        '17:00',
        now,
      ),
    ).toBe('Vigan · 17:40 · pranoi 100 nga 104 panele');
    expect(
      rowAside(
        row({ statusLabel: 'kthyer', reviewNote: 'mungon fotoja' }),
        '17:00',
        now,
      ),
    ).toBe('Vigan · 17:40 · mungon fotoja');
  });
  it('writes the day when decided on another day', () => {
    expect(
      rowAside(row({ decidedAt: '2026-11-24T07:10:00.000Z' }), '17:00', now),
    ).toBe('Vigan · 24 nën, 08:10');
  });
  it('says how long a waiting report has waited, or that it came late', () => {
    expect(
      rowAside(
        row({ statusLabel: 'per_shqyrtim', decidedBy: null, decidedAt: null }),
        '17:00',
        now,
      ),
    ).toBe('pret 1 ditë');
    expect(
      rowAside(row({ statusLabel: 'per_shqyrtim', late: true }), '17:00', now),
    ).toBe('dërguar pas afatit 17:00');
  });
});

describe('missingText', () => {
  const base: ArchiveMissing = {
    projectId: 2,
    title: 'Depo',
    kind: 'pa_raport',
    report: null,
    phases: ['7.2'],
    beforeDeadline: false,
  };
  it('a past day: the phase was in work and nothing came', () => {
    expect(missingText(base, '17:00', '2026-11-23', '2026-11-24')).toBe(
      'Faza 7.2 ishte në punë. Asnjë raport deri në afatin 17:00.',
    );
  });
  it('today, before and after the deadline', () => {
    expect(
      missingText(
        { ...base, beforeDeadline: true },
        '17:00',
        '2026-11-24',
        '2026-11-24',
      ),
    ).toBe('Faza 7.2 është në punë. Ende pa raport; afati 17:00.');
    expect(missingText(base, '17:00', '2026-11-24', '2026-11-24')).toBe(
      'Faza 7.2 është në punë. Asnjë raport deri në afatin 17:00.',
    );
  });
  it('several phases take the plural', () => {
    expect(
      missingText(
        { ...base, phases: ['7.2', '7.3'] },
        '17:00',
        '2026-11-23',
        '2026-11-24',
      ),
    ).toBe('Fazat 7.2, 7.3 ishin në punë. Asnjë raport deri në afatin 17:00.');
    expect(
      missingText(
        { ...base, phases: ['7.2', '7.3'], beforeDeadline: true },
        '17:00',
        '2026-11-24',
        '2026-11-24',
      ),
    ).toBe('Fazat 7.2, 7.3 janë në punë. Ende pa raport; afati 17:00.');
  });
  it('without phases (an older reminder)', () => {
    expect(
      missingText({ ...base, phases: [] }, '17:00', '2026-11-23', '2026-11-24'),
    ).toBe('Asnjë raport deri në afatin 17:00.');
  });
  it('a day without work', () => {
    const m: ArchiveMissing = {
      ...base,
      kind: 'pa_pune',
      phases: [],
      report: row({
        isNoWork: true,
        noWorkReason: 'shi',
        submittedAt: '2026-11-23T07:10:00.000Z',
      }),
    };
    expect(missingText(m, '17:00', '2026-11-23', '2026-11-24')).toBe(
      'Nuk u punua: shi. Shënuar nga raportuesi në 08:10.',
    );
  });
});
