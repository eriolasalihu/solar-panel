import { startOfMonth, subMonths } from 'date-fns';
import { formatDate } from './formatDate';

export interface MonthPoint {
  /** Short month name, e.g. "Tet". */
  label: string;
  /** Full month, for tooltips, e.g. "Tetor 2026". */
  fullLabel: string;
  /** Records created in this month. */
  added: number;
  /** Running total at the end of this month (includes older records). */
  total: number;
}

/**
 * Buckets records by the month they were created, for the last `months`
 * months up to and including the current one.
 */
export const monthlySeries = (
  items: { createdAt: string }[],
  months: number,
  now = new Date(),
): MonthPoint[] => {
  const starts = Array.from({ length: months }, (_, i) =>
    startOfMonth(subMonths(now, months - 1 - i)),
  );
  const created = items.map((item) => new Date(item.createdAt).getTime());

  return starts.map((start, i) => {
    const end = i + 1 < starts.length ? starts[i + 1] : null;
    const endMs = end ? end.getTime() : Infinity;
    return {
      label: formatDate(start, 'MMM'),
      fullLabel: formatDate(start, 'MMMM yyyy'),
      added: created.filter((t) => t >= start.getTime() && t < endMs).length,
      total: created.filter((t) => t < endMs).length,
    };
  });
};
