// Calendar-day helpers on ISO dates ('2026-11-24'). The engine never sees a
// time of day or a time zone: every finance date is a plain day.

export type IsoDate = string;

const toUtc = (d: IsoDate): number => {
  const [y, m, day] = d.split('-').map(Number);
  return Date.UTC(y, m - 1, day);
};

const fromUtc = (ms: number): IsoDate =>
  new Date(ms).toISOString().slice(0, 10);

const DAY_MS = 86_400_000;

export const addDays = (d: IsoDate, days: number): IsoDate =>
  fromUtc(toUtc(d) + days * DAY_MS);

/** Whole days from `a` to `b` (negative when `b` is earlier). */
export const daysBetween = (a: IsoDate, b: IsoDate): number =>
  Math.round((toUtc(b) - toUtc(a)) / DAY_MS);

export const lastDayOfMonth = (d: IsoDate): IsoDate => {
  const [y, m] = d.split('-').map(Number);
  return fromUtc(Date.UTC(y, m, 0));
};

/** The given day of the month of `d`, clamped to the month's last day. */
export const dayOfMonth = (d: IsoDate, day: number): IsoDate => {
  const last = lastDayOfMonth(d);
  const clamped = Math.min(day, Number(last.slice(8, 10)));
  return `${d.slice(0, 8)}${String(clamped).padStart(2, '0')}`;
};

/** First day of the month after the month of `d`. */
export const nextMonth = (d: IsoDate): IsoDate => addDays(lastDayOfMonth(d), 1);

export const yearOf = (d: IsoDate): number => Number(d.slice(0, 4));

export const maxDate = (a: IsoDate, b: IsoDate): IsoDate => (a > b ? a : b);
