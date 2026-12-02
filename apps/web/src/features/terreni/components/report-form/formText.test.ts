import { describe, expect, it } from 'vitest';
import type { FormUnitSet } from '@/features/terreni/shared';
import {
  completeLine,
  correctionPrefill,
  countsTaps,
  formIssues,
  summaryLine,
  unitProgress,
} from './formText';

const inv = (accepted: string[]): FormUnitSet => ({
  kind: 'inverter',
  noun: 'inverterë',
  labels: Array.from(
    { length: 13 },
    (_, i) => `INV-${String(i + 1).padStart(2, '0')}`,
  ),
  accepted,
});
const first = (n: number) => inv([]).labels.slice(0, n);

describe('countsTaps', () => {
  it('counts by taps only when the grid shows what the sub-phase counts', () => {
    expect(countsTaps(inv([]), 'inverterë')).toBe(true);
    expect(
      countsTaps(
        { kind: 'table', noun: 'tabela', labels: ['A1'], accepted: [] },
        'tabela',
      ),
    ).toBe(true);
    expect(
      countsTaps(
        { kind: 'segment', noun: 'segmente', labels: ['0'], accepted: [] },
        'm',
      ),
    ).toBe(false);
    expect(
      countsTaps(
        { kind: 'table', noun: 'tabela', labels: ['A1'], accepted: [] },
        'panele',
      ),
    ).toBe(false);
    expect(countsTaps(null, 'pila')).toBe(false);
  });
});

describe('unitProgress (test 18: quantity = taps)', () => {
  it('counts only new taps, never an accepted unit', () => {
    const set = inv(first(6));
    expect(unitProgress(set, ['INV-07', 'INV-08', 'INV-09'])).toEqual({
      before: 6,
      after: 9,
      total: 13,
      today: 3,
    });
    // an accepted unit slipped into the picks does not count
    expect(unitProgress(set, ['INV-01', 'INV-07']).today).toBe(1);
  });
  it('agrees with the phase where older work was not named by unit', () => {
    expect(unitProgress(inv([]), ['INV-07'], 6)).toEqual({
      before: 6,
      after: 7,
      total: 13,
      today: 1,
    });
  });
});

describe('completeLine', () => {
  it('F10: inverters connected AC + DC, 4 → 7 of 13 (canvas)', () => {
    const ac = { set: inv(first(6)), picked: ['INV-07', 'INV-08', 'INV-09'] };
    const dc = { set: inv(first(4)), picked: ['INV-07', 'INV-08', 'INV-09'] };
    expect(completeLine('F10', [ac, dc])).toEqual({
      subject: 'Inverterë të lidhur plotësisht (AC + DC)',
      before: 4,
      after: 7,
      total: 13,
    });
  });
  it('needs two sub-phases of the same units', () => {
    expect(completeLine('F10', [{ set: inv([]), picked: [] }])).toBeNull();
    const tables: FormUnitSet = {
      kind: 'table',
      noun: 'tabela',
      labels: ['A1'],
      accepted: [],
    };
    expect(
      completeLine('F5', [
        { set: inv([]), picked: [] },
        { set: tables, picked: [] },
      ]),
    ).toBeNull();
  });
});

describe('summaryLine', () => {
  it('writes what is being sent', () => {
    expect(
      summaryLine({
        parts: [
          { nr: '8.10.1', qty: 3, title: 'Lidhjet e kabllove AC në inverterë' },
          { nr: '8.10.2', qty: 3, title: 'Lidhjet e kabllove DC në inverterë' },
        ],
        checks: [],
        photos: 4,
        crew: 6,
        noWork: null,
      }),
    ).toBe('+3 AC · +3 DC · 4 foto · 6 punëtorë');
    expect(
      summaryLine({
        parts: [{ nr: '8.3.1', qty: 28 }],
        checks: [],
        photos: 3,
        crew: null,
        noWork: null,
      }),
    ).toBe('8.3.1 +28 · 3 foto');
    expect(
      summaryLine({
        parts: [{ nr: '8.7.3', qty: 37.5, unit: 'm' }],
        checks: ['8.10.3'],
        photos: 1,
        crew: 1,
        noWork: null,
      }),
    ).toBe('8.7.3 +37,5 m · 8.10.3 ✓ · 1 foto · 1 punëtor');
    expect(
      summaryLine({
        parts: [],
        checks: [],
        photos: 0,
        crew: 4,
        noWork: 'Shi / mot i keq',
      }),
    ).toBe('Ditë pa punë: Shi / mot i keq · 4 punëtorë');
  });
});

describe('formIssues', () => {
  const base = {
    noWork: false,
    noWorkReason: null,
    hasWork: true,
    stepsWithWork: [
      { code: 'F10.1', nr: '8.10.1' },
      { code: 'F10.2', nr: '8.10.2' },
    ],
    photosByStep: { 'F10.1': 2, 'F10.2': 2 },
    photos: 4,
    minPhotos: 1,
    level: 'none' as const,
    problemText: '',
    date: '2026-11-24',
    today: '2026-11-24',
  };
  it('nothing missing', () => {
    expect(formIssues(base)).toEqual([]);
  });
  it('a photo for every quantity sub-phase', () => {
    expect(
      formIssues({ ...base, photosByStep: { 'F10.1': 2 }, photos: 2 }),
    ).toEqual([{ at: 'F10.2', message: 'Shto të paktën 1 foto për 8.10.2.' }]);
  });
  it('Ndalon punën needs text and a photo', () => {
    const issues = formIssues({
      ...base,
      hasWork: false,
      stepsWithWork: [],
      photosByStep: {},
      photos: 0,
      level: 'blocking',
    });
    expect(issues.map((i) => i.at)).toEqual(['work', 'problem', 'problem']);
  });
  it('test 20: a no-work day needs only its reason', () => {
    const day = {
      ...base,
      noWork: true,
      hasWork: false,
      stepsWithWork: [],
      photosByStep: {},
      photos: 0,
    };
    expect(formIssues(day)).toEqual([
      { at: 'noWork', message: 'Zgjidh pse nuk u punua sot.' },
    ]);
    expect(formIssues({ ...day, noWorkReason: 'shi' })).toEqual([]);
  });
  it('no future day', () => {
    expect(formIssues({ ...base, date: '2026-11-25' })[0]?.at).toBe('date');
  });
});

describe('correctionPrefill (Korrigjo raportin)', () => {
  it('starts from the returned report, photos taken again', () => {
    const p = correctionPrefill({
      lines: [
        {
          stepCode: 'F10.1',
          qtyDelta: 3,
          checkDone: false,
          unitLabels: ['INV-07', 'INV-08', 'INV-09'],
        },
        { stepCode: 'F7.3', qtyDelta: 37.5, checkDone: false, unitLabels: [] },
        { stepCode: 'F10.3', qtyDelta: 0, checkDone: true },
      ],
      problemLevel: 'note',
      hasProblem: true,
      problemText: 'Mungon një kabllo.',
      note: null,
      crewCount: 5,
      isNoWork: false,
      noWorkReason: null,
    } as never);
    expect(p.picks).toEqual({ 'F10.1': ['INV-07', 'INV-08', 'INV-09'] });
    expect(p.qty).toEqual({ 'F7.3': 37.5 });
    expect(p.checks).toEqual({ 'F10.3': true });
    expect(p.level).toBe('note');
    expect(p.text).toBe('Mungon një kabllo.');
    expect(p.crew).toBe(5);
    expect(p.noWork).toBe(false);
  });
});
