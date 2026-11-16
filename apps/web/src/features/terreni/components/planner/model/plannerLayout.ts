// Where things sit on the planner's timeline: the date range, the header's
// month names and "Sot" label, and each phase's bar. Plain numbers, no React.

import { addDays } from '../../../shared/terreni-progress';
import {
  chartRange,
  extensionEnd,
  extensionLabel,
  mondayOf,
  mondaysIn,
  monthName,
  monthStartsIn,
  positionOf,
  shortDay,
} from './plannerModel';
import { rowDates } from './plannerRows';
import type {
  BarLayout,
  ChartRange,
  IsoDay,
  PhaseState,
  PlannerRow,
  ScheduledRow,
  TimelineLayout,
} from './types';

/** Days of air after the latest date, so the last bar keeps its rounded end. */
const RANGE_TAIL_DAYS = 3;

// Month names and the "Sot" label share the header's top line, so they are
// laid out in px. Text widths are estimates for the app's font: 12.5px
// semibold month names, 11.5px bold label.
/** A month name's left border and padding. */
const MONTH_INSET_PX = 10;
const MONTH_CHAR_PX = 7;
/** A month starting this close to the end has no room for its name. */
const MONTH_MIN_ROOM_PX = 56;
/** The "Sot" label's padding. */
const TODAY_INSET_PX = 16;
const TODAY_CHAR_PX = 6.4;
/** As a flag, the label starts just left of the today line. */
const TODAY_FLAG_OFFSET_PX = 2;
/** Space kept between the label and a month name. */
const GAP_PX = 4;
/** Space after the current month's name when the label has to sit there. */
const AFTER_MONTH_PX = 6;

/** Room an extension label needs after its bar before it moves in front. */
const LABEL_ROOM_PX = 170;
/** The top rows open their hover box below the bar, to stay inside the card. */
const ROWS_WITH_TIP_BELOW = 3;
/** Bars starting past this share of the range line their box up with their end. */
const TIP_ALIGN_END_FROM = 55;
/** The states whose bar shows the real progress inside it. */
const SHOWS_PROGRESS: ReadonlySet<PhaseState> = new Set([
  'in_progress',
  'late_running',
]);

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** The chart's range for these rows, with the tail days added. */
export function plannerRange(
  rows: PlannerRow[],
  window: { fieldStart: IsoDay | null; fieldEnd: IsoDay | null; today: IsoDay },
): ChartRange | null {
  const fitted = chartRange({
    ...window,
    phases: rows.map((row) => {
      const dates = rowDates(row);
      return {
        plannedStart: dates?.plannedStart ?? null,
        plannedEnd: dates?.plannedEnd ?? null,
        actualEnd: dates?.actualEnd ?? null,
      };
    }),
  });
  return fitted && { ...fitted, end: addDays(fitted.end, RANGE_TAIL_DAYS) };
}

export const todayLabelText = (today: IsoDay) => `Sot · ${shortDay(today)}`;

/**
 * The header for a timeline `width` px wide: every Monday, the month names
 * that have room, and the "Sot" label. The label is centred on today's line;
 * if that covers the current month's name it becomes a flag to the right of
 * the line, else it sits just after the name. It never passes the end, and
 * a later month name it would cover is left out.
 */
export function timelineLayout(
  range: ChartRange,
  today: IsoDay,
  width: number,
): TimelineLayout {
  const xOf = (day: IsoDay) => (positionOf(day, range) / 100) * width;
  const nameEnd = (day: IsoDay) =>
    xOf(day) + MONTH_INSET_PX + monthName(day).length * MONTH_CHAR_PX;
  const hasRoom = (day: IsoDay) => width - xOf(day) > MONTH_MIN_ROOM_PX;

  const thisWeek = mondayOf(today);
  const thisMonth = today.slice(0, 7);
  const monthStarts = monthStartsIn(range);
  const mondays = mondaysIn(range).map((day) => ({
    day,
    current: day === thisWeek,
  }));
  const monthTick = (day: IsoDay) => ({
    day,
    current: day.slice(0, 7) === thisMonth,
  });
  const monthLines = monthStarts.slice(1);

  if (today < range.start || today > range.end) {
    return {
      mondays,
      monthLabels: monthStarts.filter(hasRoom).map(monthTick),
      monthLines,
      todayMarker: null,
    };
  }

  // The range starts a month, so some month start is on or before today.
  const currentMonth =
    monthStarts.filter((day) => day <= today).pop() ?? range.start;
  const label = todayLabelText(today);
  const labelWidth = TODAY_INSET_PX + label.length * TODAY_CHAR_PX;
  const todayPx = xOf(today);
  const clearOfCurrent = (left: number) =>
    left > nameEnd(currentMonth) + GAP_PX;
  const preferred =
    [todayPx - labelWidth / 2, todayPx - TODAY_FLAG_OFFSET_PX].find(
      clearOfCurrent,
    ) ?? nameEnd(currentMonth) + AFTER_MONTH_PX;
  const labelLeft = Math.min(preferred, Math.max(width - labelWidth, 0));
  const labelRight = labelLeft + labelWidth;
  const clearOfLabel = (day: IsoDay) =>
    day === currentMonth ||
    nameEnd(day) < labelLeft - GAP_PX ||
    xOf(day) > labelRight + GAP_PX;

  return {
    mondays,
    monthLabels: monthStarts
      .filter((day) => hasRoom(day) && clearOfLabel(day))
      .map(monthTick),
    monthLines,
    todayMarker: { at: positionOf(today, range), labelLeft, label },
  };
}

/** Where a scheduled phase's bar, delay label and hover box sit. */
export function barLayout(
  row: ScheduledRow,
  index: number,
  timeline: { range: ChartRange; today: IsoDay; width: number },
): BarLayout {
  const { range, today, width } = timeline;
  const start = positionOf(row.dates.plannedStart, range);
  const planEnd = positionOf(row.dates.plannedEnd, range);
  const extendedTo = extensionEnd(row.state, row.dates, today);
  const end = extendedTo ? positionOf(extendedTo, range) : planEnd;
  const span = Math.max(end - start, 0.0001);
  const text = extensionLabel(row.state, row.delayDays, row.dates.actualEnd);
  return {
    start,
    end,
    span,
    extensionShare: extendedTo ? ((end - planEnd) / span) * 100 : null,
    fill: SHOWS_PROGRESS.has(row.state) ? clamp01(row.dates.progress) : 0,
    label: text
      ? { text, before: width * (1 - end / 100) < LABEL_ROOM_PX }
      : null,
    tip: {
      below: index < ROWS_WITH_TIP_BELOW,
      alignEnd: start > TIP_ALIGN_END_FROM,
    },
  };
}
