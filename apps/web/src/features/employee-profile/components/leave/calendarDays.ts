import type { Absence, LeavePayload } from '../../api/employeeProfile';
import { addDays, dayKey, weekdayIndex } from '../../shared/leaveText';

// The calendar's day facts: which absence or holiday falls on a day, and
// the cells of one month (Monday first).

export type Open = (from: string) => void;

export interface DayInfo {
  absence: Absence | null;
  holiday: string | null;
}

/** What lies on each day: the approved or asked absence, the holiday. */
export const dayMap = (leave: LeavePayload) => {
  const map = new Map<string, DayInfo>();
  for (const h of leave.holidays) {
    map.set(h.onDate, { absence: null, holiday: h.name });
  }
  for (const a of leave.absences) {
    if (a.state !== 'APROVUAR' && a.state !== 'KERKUAR') continue;
    for (const d of a.days) {
      const cur = map.get(d);
      // An approved day wins over a request on the same day.
      if (cur?.absence && cur.absence.state === 'APROVUAR') continue;
      // Sick inside annual leave: the sick day shows.
      if (cur?.absence?.kind === 'MJEKESOR' && a.kind !== 'MJEKESOR') continue;
      map.set(d, { absence: a, holiday: cur?.holiday ?? null });
    }
  }
  return map;
};

/** The weeks of a month, Monday first, padded with the days around it. */
export const monthCells = (year: number, month: number) => {
  const first = dayKey(year, month, 1);
  const start = addDays(first, -weekdayIndex(first));
  const daysIn = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const last = dayKey(year, month, daysIn);
  const end = addDays(last, 6 - weekdayIndex(last));
  const cells: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) cells.push(d);
  return cells;
};
