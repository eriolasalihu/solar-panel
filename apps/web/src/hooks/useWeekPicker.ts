import { addWeeks, format, startOfISOWeek } from 'date-fns';
import { useState } from 'react';

const thisMonday = () => startOfISOWeek(new Date());

/** Steps through ISO weeks (Monday start), never past the current one. */
export function useWeekPicker() {
  const [weekStart, setWeekStart] = useState(thisMonday);

  /** The week's Monday as yyyy-MM-dd, the format the API takes. */
  const date = format(weekStart, 'yyyy-MM-dd');
  const isThisWeek = date === format(thisMonday(), 'yyyy-MM-dd');

  return {
    date,
    isThisWeek,
    previous: () => setWeekStart((w) => addWeeks(w, -1)),
    next: () => setWeekStart((w) => (isThisWeek ? w : addWeeks(w, 1))),
    goToThisWeek: () => setWeekStart(thisMonday()),
  };
}
