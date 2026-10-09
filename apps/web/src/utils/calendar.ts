import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  isSameMonth,
  isSameYear,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import type { CalendarView } from '@/config';
import type { ICalendarItem } from '@/interfaces';
import { formatDate, toApiDate } from './formatDate';

// Date maths of the company calendar. Days travel as 'yyyy-MM-dd' strings,
// which compare correctly as text and match the API.

const MONDAY = { weekStartsOn: 1 } as const;

/**
 * The days a view shows around `cursor`: the month grid's full weeks
 * (at most 42 days), the week, or the month for the list.
 */
export const calendarRange = (view: CalendarView, cursor: Date) => {
  if (view === 'week') {
    const from = startOfWeek(cursor, MONDAY);
    return { from, to: addDays(from, 6) };
  }
  if (view === 'list') {
    return { from: startOfMonth(cursor), to: endOfMonth(cursor) };
  }
  return {
    from: startOfWeek(startOfMonth(cursor), MONDAY),
    to: endOfWeek(endOfMonth(cursor), MONDAY),
  };
};

/** Every day from `from` to `to`, both included, as 'yyyy-MM-dd'. */
export const calendarDays = (from: Date, to: Date) =>
  eachDayOfInterval({ start: from, end: to }).map(toApiDate);

// All-day items first, then by hour; the sort is stable, so the server's
// order holds within a group.
const byTime = (a: ICalendarItem, b: ICalendarItem) =>
  (a.time ?? '').localeCompare(b.time ?? '');

/**
 * The items of each day in `days`. An item spanning days (endDate) is
 * listed on every day it covers inside the range.
 */
export const itemsByDay = (items: ICalendarItem[], days: string[]) => {
  const map = new Map<string, ICalendarItem[]>(days.map((d) => [d, []]));
  for (const item of items) {
    const last = item.endDate ?? item.date;
    for (const day of days) {
      if (day >= item.date && day <= last) map.get(day)?.push(item);
    }
  }
  map.forEach((list) => list.sort(byTime));
  return map;
};

/**
 * The toolbar's title: "Tetor 2026" for a month, "13–19 tetor 2026" for a
 * week ("29 shtator – 5 tetor 2026" across months).
 */
export const calendarTitle = (
  view: CalendarView,
  cursor: Date,
  from: Date,
  to: Date,
) => {
  if (view !== 'week') return formatDate(cursor, 'LLLL yyyy');
  const end = formatDate(to, 'd MMMM yyyy').toLowerCase();
  if (isSameMonth(from, to)) return `${formatDate(from, 'd')}–${end}`;
  const start = formatDate(
    from,
    isSameYear(from, to) ? 'd MMMM' : 'd MMMM yyyy',
  ).toLowerCase();
  return `${start} – ${end}`;
};

/** "13:00–14:30", "09:00", or null for all day. */
export const calendarHours = (item: Pick<ICalendarItem, 'time' | 'endTime'>) =>
  item.time
    ? item.endTime
      ? `${item.time}–${item.endTime}`
      : item.time
    : null;

/** The day a range opens on: today when it's inside, else its first day. */
export const firstDayIn = (from: Date, to: Date, today = new Date()) => {
  const t = toApiDate(today);
  const f = toApiDate(from);
  return t >= f && t <= toApiDate(to) ? t : f;
};
