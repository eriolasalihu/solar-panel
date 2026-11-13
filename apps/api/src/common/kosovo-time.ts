// The company works on Kosovo time (Europe/Belgrade). Calendar days are
// "yyyy-MM-dd" strings on that zone; the helpers below never depend on the
// server's own zone (main.ts sets TZ, but scripts and tests may not).

export const KOSOVO_TZ = 'Europe/Belgrade';

const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: KOSOVO_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const hourFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: KOSOVO_TZ,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** The Kosovo calendar day of a moment, whatever the server's own zone. */
export const kosovoDay = (at: Date) => dayFormat.format(at);

/** Minutes since midnight, Kosovo time (17:00 -> 1020). */
export const kosovoMinutes = (at: Date) => {
  const [h, m] = hourFormat.format(at).split(':').map(Number);
  return h * 60 + m;
};

const parse = (d: string) => new Date(`${d}T00:00:00Z`);
const fmt = (d: Date) => d.toISOString().slice(0, 10);

/** "2026-11-09" + 3 -> "2026-11-12". */
export const addCalendarDays = (d: string, n: number) => {
  const date = parse(d);
  date.setUTCDate(date.getUTCDate() + n);
  return fmt(date);
};

/** Sunday is the only day off (the team works Mon–Sat). */
export const isWorkingDay = (d: string) => parse(d).getUTCDay() !== 0;

/** The n-th working day after `from` (n = 0 -> `from` itself). */
export const addWorkingDays = (from: string, n: number) => {
  let d = from;
  let left = n;
  while (left > 0) {
    d = addCalendarDays(d, 1);
    if (isWorkingDay(d)) left--;
  }
  return d;
};

// The offset of Kosovo time from UTC at a moment, as "GMT+2" / "GMT+1".
const offsetFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: KOSOVO_TZ,
  timeZoneName: 'shortOffset',
});

/** Minutes Kosovo is ahead of UTC at `at` (60 in winter, 120 in summer). */
const kosovoOffsetMinutes = (at: Date) => {
  const name =
    offsetFormat.formatToParts(at).find((p) => p.type === 'timeZoneName')
      ?.value ?? 'GMT';
  const match = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(name);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === '-' ? -minutes : minutes;
};

/**
 * Midnight at the start of `at`'s day on Kosovo time, as a moment. Worked
 * out with Intl, so it holds whatever zone the server runs in.
 */
export const startOfKosovoDay = (at: Date = new Date()) => {
  const utcMidnight = new Date(`${kosovoDay(at)}T00:00:00Z`);
  // Clocks change at 02:00/03:00, so the offset at midnight is the day's
  // first one.
  return new Date(
    utcMidnight.getTime() - kosovoOffsetMinutes(utcMidnight) * 60_000,
  );
};

/** The start of the Kosovo day `days` days before `at`'s. */
export const kosovoDaysAgo = (days: number, at: Date = new Date()) => {
  const start = startOfKosovoDay(at);
  // Noon of the target day, then its midnight: safe across clock changes.
  return startOfKosovoDay(
    new Date(
      start.getTime() - days * 24 * 60 * 60 * 1000 + 12 * 60 * 60 * 1000,
    ),
  );
};
