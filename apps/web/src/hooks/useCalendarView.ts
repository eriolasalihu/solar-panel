import { addMonths, addWeeks, parseISO } from 'date-fns';
import { useMemo, useState } from 'react';
import { useCalendar } from '@/api/queries';
import { CALENDAR_CATEGORY_ORDER, type CalendarView } from '@/config';
import type { CalendarCategory } from '@/interfaces';
import {
  calendarDays,
  calendarRange,
  calendarTitle,
  firstDayIn,
  itemsByDay,
  toApiDate,
} from '@/utils';

const noCounts = () =>
  Object.fromEntries(CALENDAR_CATEGORY_ORDER.map((c) => [c, 0])) as Record<
    CalendarCategory,
    number
  >;

/**
 * The calendar's state: which view, which month or week, the selected day
 * and the categories switched off. It fetches exactly the visible days and
 * hands them out per day, already filtered.
 */
export function useCalendarView() {
  const [view, setViewState] = useState<CalendarView>('month');
  const [cursor, setCursor] = useState(() => new Date());
  const [selected, setSelected] = useState(() => toApiDate(new Date()));
  const [hidden, setHidden] = useState<CalendarCategory[]>([]);

  const { from, to } = calendarRange(view, cursor);
  const fromDay = toApiDate(from);
  const toDay = toApiDate(to);
  const query = useCalendar(fromDay, toDay);

  const days = useMemo(
    () => calendarDays(parseISO(fromDay), parseISO(toDay)),
    [fromDay, toDay],
  );

  const all = useMemo(() => query.data ?? [], [query.data]);
  const shown = useMemo(
    () => all.filter((item) => !hidden.includes(item.category)),
    [all, hidden],
  );
  const byDay = useMemo(() => itemsByDay(shown, days), [shown, days]);

  // Counted before the filter, so a switched-off chip still says how many.
  const counts = useMemo(() => {
    const result = noCounts();
    all.forEach((item) => (result[item.category] += 1));
    return result;
  }, [all]);

  /** Moves the cursor and selects today if it's in view, else the first day. */
  const goTo = (next: Date) => {
    const range = calendarRange(view, next);
    setCursor(next);
    setSelected(firstDayIn(range.from, range.to));
  };

  const step = (direction: 1 | -1) =>
    goTo(
      view === 'week'
        ? addWeeks(cursor, direction)
        : addMonths(cursor, direction),
    );

  return {
    view,
    // Switching view keeps the selected day in sight.
    setView: (next: CalendarView) => {
      setViewState(next);
      setCursor(parseISO(selected));
    },
    title: calendarTitle(view, cursor, from, to),
    cursor,
    days,
    byDay,
    counts,
    total: shown.length,
    selected,
    select: setSelected,
    previous: () => step(-1),
    next: () => step(1),
    today: () => {
      setCursor(new Date());
      setSelected(toApiDate(new Date()));
    },
    hidden,
    toggleCategory: (category: CalendarCategory) =>
      setHidden((list) =>
        list.includes(category)
          ? list.filter((c) => c !== category)
          : [...list, category],
      ),
    showAll: () => setHidden([]),
    loading: query.isLoading,
    fetching: query.isFetching,
    error: query.isError,
  };
}

export type CalendarState = ReturnType<typeof useCalendarView>;
