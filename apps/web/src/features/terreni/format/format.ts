import {
  daysBetween,
  formatDay,
  MONTHS_LONG,
  PROJECT_TIMEZONE,
} from '@/features/terreni/shared';

// Numbers and days as the prototype writes them: "2.080", "1,2 tabela/ditë",
// "9 nën 2026", "16:40", "pas 3 ditësh". Pure functions (format.test.ts).

const formatters = new Map<string, Intl.NumberFormat>();

/** 2080 -> "2.080", 1.25 -> "1,25" (German grouping, `decimals` at most). */
export const formatQty = (value: number, decimals = 0) => {
  const key = `${decimals}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    formatters.set(key, formatter);
  }
  return formatter.format(value);
};

/** "12 / 40 tabela" */
export const formatOf = (done: number, target: number, unit: string) =>
  `${formatQty(done)} / ${formatQty(target)} ${unit}`;

/** 0.3 -> "30%" */
export const formatPct = (pct: number) => `${Math.round(pct * 100)}%`;

/** 1.2 -> "1,2 tabela/ditë", 104 -> "104 panele/ditë" (one decimal under 10). */
export const formatRate = (rate: number, unit: string) =>
  `${formatQty(rate, rate < 10 ? 1 : 0)} ${unit}/ditë`;

export { formatDay };

/** "2026-11-09" -> "9 nën 2026" */
export const formatDayYear = (iso: string | null | undefined) =>
  formatDay(iso, true);

/** "2026-11-05" - "2026-12-05" -> "5 nën – 5 dhj 2026" */
export const formatSpan = (from: string, to: string) =>
  `${formatDay(from)} – ${formatDay(to, true)}`;

/** "2026-11-09" -> "nëntor" */
export const formatMonthLong = (iso: string) => {
  const month = Number(iso.split('-')[1] ?? 1);
  return MONTHS_LONG[month - 1] ?? '';
};

/** An instant ("2026-11-09T15:40:00.000Z") as the site's wall clock: "16:40". */
export const formatTime = (instant: string) =>
  new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: PROJECT_TIMEZONE,
  }).format(new Date(instant));

/** The ISO day of an instant in the site's timezone: "2026-11-09". */
export const dayOfInstant = (instant: string) =>
  new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: PROJECT_TIMEZONE,
  }).format(new Date(instant));

/** "sot", "nesër", "dje", "pas 3 ditësh", "5 ditë më parë". */
export const relativeDays = (today: string, iso: string) => {
  const n = daysBetween(today, iso);
  if (n === 0) return 'sot';
  if (n === 1) return 'nesër';
  if (n === -1) return 'dje';
  return n > 0 ? `pas ${n} ditësh` : `${-n} ditë më parë`;
};

/** "Sot" for today's day, else "9 nën" (the report rows). */
export const formatDayOrToday = (today: string, iso: string) =>
  iso === today ? 'Sot' : formatDay(iso);

/** "Sot, 16:40" / "8 nën" (the list's "Raporti i fundit"). */
export const formatLastReport = (
  today: string,
  reportDate: string,
  submittedAt: string,
) =>
  reportDate === today
    ? `Sot, ${formatTime(submittedAt)}`
    : formatDay(reportDate);

/** "6 foto", "1 foto" */
export const formatPhotos = (n: number) => `${n} foto`;

/** "VI" for "Vigan", "RR" for "Rroni", "FA" for "Fatos" (the prototype's avatars). */
export const avatarLetters = (fullName: string) => {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0]?.[0] ?? ''}${words[1]?.[0] ?? ''}`.toUpperCase();
  }
  return (words[0] ?? '').slice(0, 2).toUpperCase();
};

const WEEKDAYS_SQ = [
  'e diel',
  'e hënë',
  'e martë',
  'e mërkurë',
  'e enjte',
  'e premte',
  'e shtunë',
];

/** "2026-11-24" -> "e martë, 24 nën" (the report sheet's work day). */
export const formatWorkDay = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  const weekday = new Date(
    Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1),
  ).getUTCDay();
  return `${WEEKDAYS_SQ[weekday]}, ${formatDay(iso)}`;
};

/** The ISO 8601 week of a calendar day: "2026-11-24" -> 48. */
export const isoWeek = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  const weekday = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - weekday);
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
  return Math.ceil(((date.getTime() - yearStart) / 86_400_000 + 1) / 7);
};

/** An instant as "24 nën, 14:05" in the site's time (photo captions). */
export const formatDayTime = (instant: string) =>
  `${formatDay(dayOfInstant(instant))}, ${formatTime(instant)}`;

/**
 * How long something has waited: "12 min", "1 orë 20 min", "23 orë",
 * "2 ditë". Never negative.
 */
export const formatWaited = (from: string, now: Date = new Date()) => {
  const minutes = Math.max(
    0,
    Math.floor((now.getTime() - new Date(from).getTime()) / 60_000),
  );
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const rest = minutes % 60;
    return rest ? `${hours} orë ${rest} min` : `${hours} orë`;
  }
  const days = Math.floor(hours / 24);
  return days === 1 ? '1 ditë' : `${days} ditë`;
};
