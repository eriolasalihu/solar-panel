import { describe, expect, it } from 'vitest';
import type { PhaseView } from '../../../shared/terreni-types';
import {
  barName,
  isNotApplicable,
  rowDates,
  toPlannerRow,
} from './plannerRows';

const TODAY = '2026-11-16';

/** A field phase with only what the planner reads. */
const phaseView = (
  over: Partial<Omit<PhaseView, 'progress'>> & {
    status?: PhaseView['progress']['status'];
    pct?: number;
  } = {},
): PhaseView => {
  const { status = 'planifikuar', pct = 0, ...rest } = over;
  return {
    code: 'T8_7',
    nr: '8.7',
    shortTitle: 'Punimet në kanal',
    planStart: '2026-11-10',
    planEnd: '2026-11-30',
    actualStart: null,
    actualEnd: null,
    reportsCount: 0,
    progress: { status, pct },
    ...rest,
  } as PhaseView;
};

describe('toPlannerRow', () => {
  it('a phase without planned dates is undated ("pa afat")', () => {
    const row = toPlannerRow(phaseView({ planEnd: null }), TODAY);
    expect(row).toMatchObject({ kind: 'undated', notApplicable: false });
    expect(rowDates(row)).toBeNull();
  });
  it('an undated "nuk aplikohet" phase keeps the flag', () => {
    const row = toPlannerRow(
      phaseView({ planStart: null, status: 'nuk_aplikohet' }),
      TODAY,
    );
    expect(row).toMatchObject({ kind: 'undated', notApplicable: true });
    expect(isNotApplicable(row)).toBe(true);
  });
  it('a dated "nuk aplikohet" phase has dates but no state', () => {
    const row = toPlannerRow(phaseView({ status: 'nuk_aplikohet' }), TODAY);
    expect(row.kind).toBe('not_applicable');
    expect(isNotApplicable(row)).toBe(true);
    expect(rowDates(row)?.plannedEnd).toBe('2026-11-30');
  });
  it('a dated phase is scheduled with its state and delay', () => {
    const row = toPlannerRow(
      phaseView({ planEnd: '2026-11-14', status: 'ne_pune', pct: 0.5 }),
      TODAY,
    );
    expect(row).toMatchObject({
      kind: 'scheduled',
      state: 'late_running',
      delayDays: 2,
    });
    expect(isNotApplicable(row)).toBe(false);
  });
  it('"kryer" with its finish day is done', () => {
    const row = toPlannerRow(
      phaseView({
        planEnd: '2026-11-08',
        actualEnd: '2026-11-15',
        status: 'kryer',
        pct: 1,
      }),
      TODAY,
    );
    expect(row).toMatchObject({ state: 'done_late', delayDays: 7 });
  });
  it.each([
    ['status "në punë"', { status: 'ne_pune' as const }],
    ['a real start day', { actualStart: '2026-11-11' }],
    ['a report', { reportsCount: 1 }],
  ])('counts as started with %s', (_, over) => {
    expect(toPlannerRow(phaseView(over), TODAY)).toMatchObject({
      state: 'in_progress',
    });
  });
  it('is planned while nothing has started', () => {
    expect(toPlannerRow(phaseView(), TODAY)).toMatchObject({
      state: 'planned',
    });
  });
});

describe('barName', () => {
  it('names the phase and its planned days for screen readers', () => {
    const row = toPlannerRow(
      phaseView({ planStart: '2026-09-23', planEnd: '2026-11-08' }),
      TODAY,
    );
    if (row.kind !== 'scheduled') {
      throw new Error('expected a scheduled row');
    }
    expect(barName(row)).toBe('8.7 Punimet në kanal, 23 sht deri 8 nën');
  });
});
