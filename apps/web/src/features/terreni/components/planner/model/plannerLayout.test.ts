import { describe, expect, it } from 'vitest';
import { addDays } from '../../../shared/terreni-progress';
import { barLayout, plannerRange, timelineLayout } from './plannerLayout';
import { monthName, positionOf } from './plannerModel';
import type {
  ChartRange,
  IsoDay,
  PhaseDates,
  PhaseState,
  ScheduledRow,
} from './types';
import type { PhaseView } from '../../../shared/terreni-types';

// The local project's field window (Parku Solar Drenas).
const RANGE: ChartRange = {
  start: '2026-10-19',
  end: '2027-01-12',
  fieldStart: '2026-10-19',
  fieldEnd: '2027-01-09',
};
/** A narrow timeline (px), where labels compete for room. */
const WIDTH = 452;

/** The pixel span a month name takes on the header line (same estimate). */
const nameSpan = (day: IsoDay, width: number) => {
  const x = (positionOf(day, RANGE) / 100) * width;
  return [x, x + 10 + monthName(day).length * 7] as const;
};

describe('plannerRange', () => {
  it('adds three days after the latest date', () => {
    const range = plannerRange([], {
      fieldStart: '2026-10-19',
      fieldEnd: '2027-01-09',
      today: '2026-11-16',
    });
    expect(range).toEqual({ ...RANGE, end: '2027-01-12' });
  });
  it('is null with no field window and no dated phase', () => {
    expect(
      plannerRange([], {
        fieldStart: null,
        fieldEnd: null,
        today: '2026-11-16',
      }),
    ).toBeNull();
  });
});

describe('timelineLayout', () => {
  it('marks this week and this month as current', () => {
    const layout = timelineLayout(RANGE, '2026-11-18', WIDTH);
    expect(layout.mondays.filter((m) => m.current)).toEqual([
      { day: '2026-11-16', current: true },
    ]);
    expect(layout.monthLabels.find((m) => m.current)?.day).toBe('2026-11-01');
    expect(layout.monthLines).toEqual([
      '2026-11-01',
      '2026-12-01',
      '2027-01-01',
    ]);
  });

  it('centres the "Sot" label on the line when there is room', () => {
    const today = '2026-11-16';
    const width = 1100;
    const { todayMarker } = timelineLayout(RANGE, today, width);
    const line = (positionOf(today, RANGE) / 100) * width;
    const labelWidth = 16 + 'Sot · 16 nën'.length * 6.4;
    expect(todayMarker?.label).toBe('Sot · 16 nën');
    expect(todayMarker?.labelLeft).toBeCloseTo(line - labelWidth / 2);
  });

  it('has no "Sot" label when today is outside the range', () => {
    expect(timelineLayout(RANGE, '2027-02-01', WIDTH).todayMarker).toBeNull();
    expect(timelineLayout(RANGE, '2026-10-01', WIDTH).todayMarker).toBeNull();
  });

  it('hides "dhjetor" when the label on 29 Nov would cover it', () => {
    const layout = timelineLayout(RANGE, '2026-11-29', WIDTH);
    const shown = layout.monthLabels.map((m) => m.day);
    expect(shown).toContain('2026-11-01');
    expect(shown).not.toContain('2026-12-01');
  });

  it('leaves out a month that starts too close to the end', () => {
    const narrow: ChartRange = { ...RANGE, end: '2026-12-03' };
    const shown = timelineLayout(narrow, '2026-11-16', WIDTH).monthLabels;
    expect(shown.map((m) => m.day)).not.toContain('2026-12-01');
  });

  // Every day of the range at three widths: the label stays inside the
  // timeline, the current month's name always shows, and no other shown
  // month name sits under the label.
  it.each([452, 640, 1100])('never covers a month name, at %ipx', (width) => {
    for (
      let today = RANGE.start;
      today <= RANGE.end;
      today = addDays(today, 1)
    ) {
      const { todayMarker, monthLabels } = timelineLayout(RANGE, today, width);
      if (!todayMarker) {
        throw new Error(`no label on ${today}`);
      }
      const labelWidth = 16 + todayMarker.label.length * 6.4;
      const left = todayMarker.labelLeft;
      expect(left + labelWidth).toBeLessThanOrEqual(width + 0.001);
      const current = monthLabels.find((m) => m.current);
      if (!current) {
        throw new Error(`no current month on ${today}`);
      }
      expect(current.day.slice(0, 7)).toBe(today.slice(0, 7));
      // Unless pushed back from the end, it also clears the current month.
      if (left < width - labelWidth - 0.001) {
        expect(left).toBeGreaterThan(nameSpan(current.day, width)[1] + 4);
      }
      for (const { day, current: isCurrent } of monthLabels) {
        if (isCurrent) {
          continue;
        }
        const [from, to] = nameSpan(day, width);
        const overlaps = to >= left - 4 && from <= left + labelWidth + 4;
        expect(overlaps, `${today}: label covers ${day}`).toBe(false);
      }
    }
  });
});

describe('barLayout', () => {
  const TODAY = '2026-11-16';
  const timeline = { range: RANGE, today: TODAY, width: WIDTH };
  const row = (
    state: PhaseState,
    dates: Partial<PhaseDates> = {},
    delayDays = 0,
  ): ScheduledRow => ({
    kind: 'scheduled',
    phase: { code: 'T8_7', nr: '8.7', shortTitle: 'Punimet' } as PhaseView,
    state,
    delayDays,
    dates: {
      plannedStart: '2026-10-21',
      plannedEnd: '2026-10-28',
      actualEnd: null,
      done: false,
      progress: 0,
      started: false,
      ...dates,
    },
  });

  it('a planned bar spans its plan, with no extension or label', () => {
    const layout = barLayout(row('planned'), 5, timeline);
    expect(layout.start).toBeCloseTo(positionOf('2026-10-21', RANGE));
    expect(layout.end).toBeCloseTo(positionOf('2026-10-28', RANGE));
    expect(layout.extensionShare).toBeNull();
    expect(layout.label).toBeNull();
    expect(layout.fill).toBe(0);
  });

  it('a running bar shows its progress, held to 0–1', () => {
    expect(
      barLayout(row('in_progress', { progress: 0.4 }), 5, timeline).fill,
    ).toBe(0.4);
    expect(
      barLayout(row('late_running', { progress: 1.3 }), 5, timeline).fill,
    ).toBe(1);
    expect(
      barLayout(row('done_on_time', { progress: 1 }), 5, timeline).fill,
    ).toBe(0);
  });

  it('a late finish extends to its real end, labelled after the bar', () => {
    const layout = barLayout(
      row('done_late', { actualEnd: '2026-11-04', done: true }, 7),
      5,
      timeline,
    );
    expect(layout.end).toBeCloseTo(positionOf('2026-11-04', RANGE));
    // 7 of the bar's 14 days are past the plan.
    expect(layout.extensionShare).toBeCloseTo(50);
    expect(layout.label).toEqual({
      text: 'mbaroi 4 nën · +7 ditë',
      before: false,
    });
  });

  it('an open late phase extends to today', () => {
    const layout = barLayout(row('late_not_started', {}, 19), 5, timeline);
    expect(layout.end).toBeCloseTo(positionOf(TODAY, RANGE));
    expect(layout.label?.text).toBe('+19 ditë deri sot');
  });

  it('moves the label in front of the bar near the end of the chart', () => {
    const late = row(
      'late_running',
      { plannedStart: '2026-12-20', plannedEnd: '2026-12-30' },
      3,
    );
    const nearEnd = { ...timeline, today: '2027-01-02' };
    expect(barLayout(late, 5, nearEnd).label?.before).toBe(true);
  });

  it('opens the box below the bar for the top three rows', () => {
    expect(barLayout(row('planned'), 2, timeline).tip.below).toBe(true);
    expect(barLayout(row('planned'), 3, timeline).tip.below).toBe(false);
  });

  it('lines the box up with the bar end in the right half', () => {
    expect(barLayout(row('planned'), 5, timeline).tip.alignEnd).toBe(false);
    const right = row('planned', {
      plannedStart: '2026-12-20',
      plannedEnd: '2026-12-30',
    });
    expect(barLayout(right, 5, timeline).tip.alignEnd).toBe(true);
  });
});
