import {
  format,
  formatDistanceToNowStrict,
  getDay,
  isThisYear,
  isToday,
  isTomorrow,
  isYesterday,
  parseISO,
} from 'date-fns';
import { sq } from 'date-fns/locale';

// parseISO reads a date-only string ("2026-10-15") as local midnight;
// `new Date()` would read it as UTC and could show the previous day.
const toDate = (date: string | Date) =>
  typeof date === 'string' ? parseISO(date) : date;

/** date-fns `format` with Albanian month/day names ("6 Tetor 2026"). */
export const formatDate = (date: string | Date, pattern: string) =>
  format(toDate(date), pattern, { locale: sq });

/** "3 ditë më parë" / "në 1 ditë", in Albanian. */
export const timeAgo = (date: string | Date) =>
  formatDistanceToNowStrict(toDate(date), { addSuffix: true, locale: sq });

// date-fns' Albanian weekdays are bare ("Martë"); in a sentence they
// take the article: "e martë, 6 tetor".
const WEEKDAYS = [
  'e diel',
  'e hënë',
  'e martë',
  'e mërkurë',
  'e enjte',
  'e premte',
  'e shtunë',
];

/**
 * A day in words: "sot", "dje", "nesër", else "e martë, 6 tetor" (with the
 * year when it isn't this year). `time` adds the hour: "sot 09:12",
 * "e martë, 6 tetor, 09:12".
 */
export const formatDayLabel = (
  date: string | Date,
  { time = false }: { time?: boolean } = {},
) => {
  const d = toDate(date);
  const hour = format(d, 'HH:mm');
  const near = isToday(d)
    ? 'sot'
    : isYesterday(d)
      ? 'dje'
      : isTomorrow(d)
        ? 'nesër'
        : null;
  if (near) return time ? `${near} ${hour}` : near;
  const year = isThisYear(d) ? '' : ` ${format(d, 'yyyy')}`;
  const day = `${formatWeekdayDate(d)}${year}`;
  return time ? `${day}, ${hour}` : day;
};

/** A day with its weekday, without the year: "e martë, 6 tetor". */
export const formatWeekdayDate = (date: string | Date) => {
  const d = toDate(date);
  return `${WEEKDAYS[getDay(d)]}, ${format(d, 'd MMMM', { locale: sq }).toLowerCase()}`;
};

/** A calendar date as the API takes it: 'yyyy-MM-dd'. */
export const toApiDate = (date: Date) => format(date, 'yyyy-MM-dd');

/** Today (or any day) in full words: "e martë, 6 tetor 2026". */
export const formatLongDate = (date: string | Date) => {
  const d = toDate(date);
  return `${WEEKDAYS[getDay(d)]}, ${format(d, 'd MMMM yyyy', { locale: sq }).toLowerCase()}`;
};

/** When a draft was saved: "14:32" today, else "6 tetor, 14:32". */
export const formatSavedAt = (date: string | Date) => {
  const d = toDate(date);
  const hour = format(d, 'HH:mm');
  return isToday(d)
    ? hour
    : `${format(d, 'd MMMM', { locale: sq }).toLowerCase()}, ${hour}`;
};
