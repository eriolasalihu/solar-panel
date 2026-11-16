// "Afatet e fazave" (Terreni, change U25): phase states, the date range and
// the Albanian texts, with no React. Follows the build spec's sections "Data
// and status logic" and "Timeline, labels and hover box".

import { MONTHS_LONG, MONTHS_SHORT } from '../../../shared/terreni-blueprint';
import { addDays, daysBetween } from '../../../shared/terreni-progress';
import type {
  ChartRange,
  DayRange,
  HoverLines,
  IsoDay,
  PhaseDates,
  PhaseSpan,
  PhaseState,
  PhaseTiming,
} from './types';

/**
 * The phase's one state and how many days it is past its plan. Checked in
 * the spec's order; calendar days only. The plan never moves: a delay is
 * measured from plannedEnd.
 */
export function phaseState(p: PhaseDates, today: IsoDay): PhaseTiming {
  if (p.actualEnd || p.done) {
    const d = p.actualEnd ? daysBetween(p.plannedEnd, p.actualEnd) : 0;
    return d > 0
      ? { state: 'done_late', delayDays: d }
      : { state: 'done_on_time', delayDays: 0 };
  }
  const over = daysBetween(p.plannedEnd, today);
  if (over > 0) {
    return {
      state: p.progress > 0 ? 'late_running' : 'late_not_started',
      delayDays: over,
    };
  }
  if (p.started || p.progress > 0) {
    return { state: 'in_progress', delayDays: 0 };
  }
  return { state: 'planned', delayDays: 0 };
}

/** A late phase's striped extension ends at its real finish, else today. */
export const extensionEnd = (
  state: PhaseState,
  p: Pick<PhaseDates, 'actualEnd'>,
  today: IsoDay,
): IsoDay | null =>
  state === 'done_late'
    ? p.actualEnd
    : state === 'late_running' || state === 'late_not_started'
      ? today
      : null;

/** The set days, sorted (ISO days sort as text). */
const sortedDays = (days: (IsoDay | null)[]) =>
  days.filter((d): d is IsoDay => Boolean(d)).sort();
const latest = (days: (IsoDay | null)[]) => sortedDays(days).pop() ?? null;
const earliest = (days: (IsoDay | null)[]) => sortedDays(days)[0] ?? null;

/**
 * The chart's date range: from the field start to the latest of the field
 * end, any real finish and today + 7, so no extension or today line falls
 * off. Falls back to the phases' own dates when the window is not set.
 */
export function chartRange(input: {
  fieldStart: IsoDay | null;
  fieldEnd: IsoDay | null;
  phases: PhaseSpan[];
  today: IsoDay;
}): ChartRange | null {
  const fieldStart =
    input.fieldStart ?? earliest(input.phases.map((p) => p.plannedStart));
  const fieldEnd =
    input.fieldEnd ?? latest(input.phases.map((p) => p.plannedEnd));
  if (!fieldStart || !fieldEnd) {
    return null;
  }
  const end =
    latest([
      fieldEnd,
      ...input.phases.map((p) => p.plannedEnd),
      ...input.phases.map((p) => p.actualEnd),
      addDays(input.today, 7),
    ]) ?? fieldEnd;
  return { start: fieldStart, end, fieldStart, fieldEnd };
}

/** The share (0–100) of the range at a day. */
export const positionOf = (day: IsoDay, range: DayRange) => {
  const span = Math.max(1, daysBetween(range.start, range.end));
  return (daysBetween(range.start, day) / span) * 100;
};

const weekday = (iso: IsoDay) => new Date(`${iso}T12:00:00Z`).getUTCDay();

/** Every Monday in the range, in order. */
export function mondaysIn(range: DayRange): IsoDay[] {
  const first = addDays(range.start, (8 - weekday(range.start)) % 7);
  const out: IsoDay[] = [];
  for (let d = first; d <= range.end; d = addDays(d, 7)) {
    out.push(d);
  }
  return out;
}

/** The Monday on or before a day (the week it is in). */
export const mondayOf = (iso: IsoDay) =>
  addDays(iso, -((weekday(iso) + 6) % 7));

/** The range start and the 1st of every later month in it. */
export function monthStartsIn(range: DayRange): IsoDay[] {
  const out = [range.start];
  const [y, m] = range.start.split('-').map(Number) as [number, number];
  for (let i = 1; ; i += 1) {
    const year = y + Math.floor((m - 1 + i) / 12);
    const month = ((m - 1 + i) % 12) + 1;
    const day = `${year}-${String(month).padStart(2, '0')}-01`;
    if (day > range.end) {
      break;
    }
    out.push(day);
  }
  return out;
}

const parts = (iso: IsoDay) =>
  iso.split('-').map(Number) as [number, number, number];

/** "2026-11-16" -> "16 nën" */
export const shortDay = (iso: IsoDay) => {
  const [, m, d] = parts(iso);
  return `${d} ${MONTHS_SHORT[m - 1]}`;
};
/** "2026-11-15" -> "15 nën 2026" (the hover box). */
export const dayWithYear = (iso: IsoDay) => `${shortDay(iso)} ${parts(iso)[0]}`;
/** "2026-08-21" -> "21 GUSH 2026" (the section label). */
export const labelDay = (iso: IsoDay) => dayWithYear(iso).toUpperCase();
/** "2026-11-01" -> "nëntor" */
export const monthName = (iso: IsoDay) => MONTHS_LONG[parts(iso)[1] - 1] ?? '';

const ditë = (n: number) => `${n} ditë`;

/** The text beside an extension: "mbaroi 15 nën · +7 ditë" / "+2 ditë deri sot". */
export function extensionLabel(
  state: PhaseState,
  delayDays: number,
  actualEnd: IsoDay | null,
): string | null {
  if (state === 'done_late' && actualEnd) {
    return `mbaroi ${shortDay(actualEnd)} · +${ditë(delayDays)}`;
  }
  if (state === 'late_running' || state === 'late_not_started') {
    return `+${ditë(delayDays)} deri sot`;
  }
  return null;
}

/** The hover box's lines for a phase, as in the spec's table. */
export function hoverLines(
  p: PhaseDates,
  state: PhaseState,
  delayDays: number,
): HoverLines {
  const planned = daysBetween(p.plannedStart, p.plannedEnd);
  const pct = `${Math.round(p.progress * 100)}%`;
  switch (state) {
    case 'done_on_time': {
      const early = p.actualEnd ? daysBetween(p.actualEnd, p.plannedEnd) : 0;
      return {
        realEnd: p.actualEnd ? dayWithYear(p.actualEnd) : '—',
        realEndLate: false,
        duration: ditë(planned),
        status:
          early > 0
            ? `E kryer · ${ditë(early)} para planit`
            : 'E kryer në kohë',
        tone: 'ok',
      };
    }
    case 'done_late': {
      // A late finish always has its day (phaseState needs it to be late).
      const finished = p.actualEnd ?? p.plannedEnd;
      return {
        realEnd: dayWithYear(finished),
        realEndLate: true,
        duration: `${ditë(daysBetween(p.plannedStart, finished))} (plani ${planned})`,
        status: `E kryer · ${ditë(delayDays)} pas planit`,
        tone: 'late',
      };
    }
    case 'late_running':
      return {
        realEnd: 'ende në punë',
        realEndLate: false,
        duration: ditë(planned),
        status: `${pct} e kryer · ${ditë(delayDays)} me vonesë`,
        tone: 'late',
      };
    case 'late_not_started':
      return {
        realEnd: 'nuk ka filluar',
        realEndLate: false,
        duration: ditë(planned),
        status: `Nuk ka filluar · ${ditë(delayDays)} me vonesë`,
        tone: 'late',
      };
    case 'in_progress':
      return {
        realEnd: 'ende në punë',
        realEndLate: false,
        duration: ditë(planned),
        status: `${pct} e kryer · në kohë`,
        tone: 'running',
      };
    default:
      return {
        realEnd: '—',
        realEndLate: false,
        duration: ditë(planned),
        status: 'Në plan',
        tone: 'planned',
      };
  }
}
