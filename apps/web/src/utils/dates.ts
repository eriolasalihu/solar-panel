import { isBefore, startOfDay } from 'date-fns';

/** An open item whose due date is before today (due today is not overdue). */
export const isOverdue = (
  item: { dueDate: string | null; doneAt?: string | null },
  now = new Date(),
) =>
  !item.doneAt &&
  item.dueDate !== null &&
  isBefore(new Date(item.dueDate), startOfDay(now));
