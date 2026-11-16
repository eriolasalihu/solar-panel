import { describe, expect, it } from 'vitest';
import {
  chartRange,
  dayWithYear,
  extensionEnd,
  extensionLabel,
  hoverLines,
  labelDay,
  mondayOf,
  mondaysIn,
  monthStartsIn,
  phaseState,
  positionOf,
  shortDay,
} from './plannerModel';
import type { PhaseDates } from './types';

const TODAY = '2026-11-16';
const phase = (over: Partial<PhaseDates> = {}): PhaseDates => ({
  plannedStart: '2026-09-23',
  plannedEnd: '2026-11-08',
  actualEnd: null,
  done: false,
  progress: 0,
  started: false,
  ...over,
});

describe("phaseState: the six states (the spec's design examples)", () => {
  it('done_on_time: finished on or before the plan (8.1–8.6)', () => {
    expect(
      phaseState(phase({ actualEnd: '2026-11-08', done: true }), TODAY),
    ).toEqual({
      state: 'done_on_time',
      delayDays: 0,
    });
  });
  it('done_late: finished after the plan (8.7, +7)', () => {
    expect(
      phaseState(phase({ actualEnd: '2026-11-15', done: true }), TODAY),
    ).toEqual({
      state: 'done_late',
      delayDays: 7,
    });
  });
  it('late_running: open, past the plan, with progress (8.8, 50%, +2)', () => {
    expect(
      phaseState(
        phase({ plannedEnd: '2026-11-14', progress: 0.5, started: true }),
        TODAY,
      ),
    ).toEqual({ state: 'late_running', delayDays: 2 });
  });
  it('late_not_started: open, past the plan, no progress (8.9, +14)', () => {
    expect(phaseState(phase({ plannedEnd: '2026-11-02' }), TODAY)).toEqual({
      state: 'late_not_started',
      delayDays: 14,
    });
  });
  it('in_progress: open, inside its dates, started (8.10, 40%)', () => {
    expect(
      phaseState(
        phase({ plannedEnd: '2026-12-10', progress: 0.4, started: true }),
        TODAY,
      ),
    ).toEqual({ state: 'in_progress', delayDays: 0 });
  });
  it('planned: everything else (8.11, 8.12)', () => {
    expect(
      phaseState(
        phase({ plannedStart: '2026-12-01', plannedEnd: '2026-12-20' }),
        TODAY,
      ),
    ).toEqual({ state: 'planned', delayDays: 0 });
  });
});

describe('phaseState: edge cases', () => {
  it('finished early counts as on time', () => {
    expect(
      phaseState(phase({ actualEnd: '2026-11-05', done: true }), TODAY).state,
    ).toBe('done_on_time');
  });
  it('finished on the planned day: on time, no extension', () => {
    const s = phaseState(phase({ actualEnd: '2026-11-08', done: true }), TODAY);
    expect(s.state).toBe('done_on_time');
    expect(
      extensionEnd(s.state, { actualEnd: '2026-11-08' }, TODAY),
    ).toBeNull();
  });
  it('100% progress but not marked done stays open', () => {
    expect(
      phaseState(
        phase({ plannedEnd: '2026-12-10', progress: 1, started: true }),
        TODAY,
      ).state,
    ).toBe('in_progress');
  });
  it('started before its planned start is in progress', () => {
    expect(
      phaseState(
        phase({
          plannedStart: '2026-12-01',
          plannedEnd: '2026-12-20',
          started: true,
        }),
        TODAY,
      ).state,
    ).toBe('in_progress');
  });
  it('start passed, nothing started, end still ahead: stays planned', () => {
    expect(
      phaseState(
        phase({ plannedStart: '2026-11-10', plannedEnd: '2026-11-30' }),
        TODAY,
      ).state,
    ).toBe('planned');
  });
  it('the planned end itself is not late (calendar days only)', () => {
    expect(
      phaseState(phase({ plannedEnd: TODAY, progress: 0.3 }), TODAY).state,
    ).toBe('in_progress');
  });
  it('marked done without a stored finish date reads as on time', () => {
    expect(phaseState(phase({ done: true }), TODAY).state).toBe('done_on_time');
  });
  it('an open late extension grows one day every day', () => {
    const p = phase({ plannedEnd: '2026-11-14', progress: 0.5 });
    expect(phaseState(p, '2026-11-17').delayDays).toBe(3);
  });
});

describe('extension and labels', () => {
  it('ends at the real finish for done_late, today for open late ones', () => {
    expect(extensionEnd('done_late', { actualEnd: '2026-11-15' }, TODAY)).toBe(
      '2026-11-15',
    );
    expect(extensionEnd('late_running', { actualEnd: null }, TODAY)).toBe(
      TODAY,
    );
    expect(extensionEnd('in_progress', { actualEnd: null }, TODAY)).toBeNull();
  });
  it('writes the labels as the spec does', () => {
    expect(extensionLabel('done_late', 7, '2026-11-15')).toBe(
      'mbaroi 15 nën · +7 ditë',
    );
    expect(extensionLabel('late_running', 2, null)).toBe('+2 ditë deri sot');
    expect(extensionLabel('late_not_started', 14, null)).toBe(
      '+14 ditë deri sot',
    );
    expect(extensionLabel('planned', 0, null)).toBeNull();
  });
});

describe('hoverLines', () => {
  it('done_late: real date in rose, real days with the plan', () => {
    const p = phase({ actualEnd: '2026-11-15', done: true });
    expect(hoverLines(p, 'done_late', 7)).toEqual({
      realEnd: '15 nën 2026',
      realEndLate: true,
      duration: '53 ditë (plani 46)',
      status: 'E kryer · 7 ditë pas planit',
      tone: 'late',
    });
  });
  it('done early says how many days before the plan', () => {
    const p = phase({ actualEnd: '2026-11-05', done: true });
    expect(hoverLines(p, 'done_on_time', 0).status).toBe(
      'E kryer · 3 ditë para planit',
    );
  });
  it('the other states', () => {
    expect(
      hoverLines(phase({ actualEnd: '2026-11-08' }), 'done_on_time', 0).status,
    ).toBe('E kryer në kohë');
    expect(hoverLines(phase({ progress: 0.5 }), 'late_running', 2).status).toBe(
      '50% e kryer · 2 ditë me vonesë',
    );
    expect(hoverLines(phase(), 'late_not_started', 14)).toMatchObject({
      realEnd: 'nuk ka filluar',
      status: 'Nuk ka filluar · 14 ditë me vonesë',
    });
    expect(
      hoverLines(phase({ progress: 0.4 }), 'in_progress', 0),
    ).toMatchObject({
      realEnd: 'ende në punë',
      duration: '46 ditë',
      status: '40% e kryer · në kohë',
    });
    expect(hoverLines(phase(), 'planned', 0)).toMatchObject({
      realEnd: '—',
      status: 'Në plan',
    });
  });
});

describe('timeline', () => {
  const range = { start: '2026-08-21', end: '2026-12-24' };
  it('range: field window, stretched to a later finish and to today + 7', () => {
    expect(
      chartRange({
        fieldStart: '2026-08-21',
        fieldEnd: '2026-12-24',
        phases: [
          {
            plannedStart: '2026-09-01',
            plannedEnd: '2026-12-20',
            actualEnd: '2027-01-05',
          },
        ],
        today: TODAY,
      }),
    ).toMatchObject({ start: '2026-08-21', end: '2027-01-05' });
    expect(
      chartRange({
        fieldStart: '2026-08-21',
        fieldEnd: '2026-11-01',
        phases: [],
        today: TODAY,
      }),
    ).toMatchObject({ end: '2026-11-23' });
  });
  it('range: falls back to the phases, null without any date', () => {
    expect(
      chartRange({
        fieldStart: null,
        fieldEnd: null,
        phases: [
          {
            plannedStart: '2026-09-01',
            plannedEnd: '2026-10-01',
            actualEnd: null,
          },
        ],
        today: '2026-09-15',
      }),
    ).toMatchObject({ start: '2026-09-01', end: '2026-10-01' });
    expect(
      chartRange({
        fieldStart: null,
        fieldEnd: null,
        phases: [],
        today: TODAY,
      }),
    ).toBeNull();
  });
  it('positions are shares of the range', () => {
    expect(positionOf(range.start, range)).toBe(0);
    expect(positionOf(range.end, range)).toBe(100);
  });
  it('Mondays and month starts', () => {
    const mondays = mondaysIn(range);
    expect(mondays[0]).toBe('2026-08-24');
    expect(mondays[mondays.length - 1]).toBe('2026-12-21');
    expect(mondays).toContain('2026-11-16');
    expect(mondayOf('2026-11-19')).toBe('2026-11-16');
    expect(mondayOf('2026-11-16')).toBe('2026-11-16');
    expect(monthStartsIn(range)).toEqual([
      '2026-08-21',
      '2026-09-01',
      '2026-10-01',
      '2026-11-01',
      '2026-12-01',
    ]);
  });
  it('date texts', () => {
    expect(shortDay('2026-11-16')).toBe('16 nën');
    expect(dayWithYear('2026-11-15')).toBe('15 nën 2026');
    expect(labelDay('2026-08-21')).toBe('21 GUSH 2026');
  });
});
