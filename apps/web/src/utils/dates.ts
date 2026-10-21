import {
  differenceInCalendarDays,
  isBefore,
  parseISO,
  startOfDay,
} from 'date-fns';

/** An open item whose due date is before today (due today is not overdue). */
export const isOverdue = (
  item: { dueDate: string | null; doneAt?: string | null },
  now = new Date(),
) =>
  !item.doneAt &&
  item.dueDate !== null &&
  isBefore(new Date(item.dueDate), startOfDay(now));

/** Whole calendar days since `iso` (0 = today), e.g. how long a request waited. */
export const daysSince = (iso: string, now = new Date()) =>
  differenceInCalendarDays(now, parseISO(iso));

/** Whole calendar days until `iso`: negative once it has passed (a late shipment). */
export const daysUntil = (iso: string, now = new Date()) =>
  differenceInCalendarDays(parseISO(iso), now);
