import { KOSOVO_TZ, kosovoDay } from '../modules/field/field-progress';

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
 * out with Intl, so it holds whatever zone the server runs in (main.ts
 * sets TZ, but scripts and tests may not).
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
