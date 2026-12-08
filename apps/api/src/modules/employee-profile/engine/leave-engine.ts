import { AbsenceKind, AbsenceState, LejeReason } from '@prisma/client';
import { daysUntil, tenure } from './profile-engine';

// Pushimet dhe mungesat (spec 6.1–6.6): pure functions, no database.
// Days are "yyyy-MM-dd" strings in Kosovo time; the caller passes today
// and the list of public holidays.

/** Section 11, the leave defaults. Constants until the settings table exists. */
export const LEAVE_SETTINGS = {
  annualDays: 20,
  seniorityStepYears: 5,
  seniorityExtraDays: 1,
  firstYearMonths: 6,
  firstYearDaysPerMonth: 1.5,
  noticeDays: 15,
  /** 30 June of the next year ("MM-dd"). */
  carryDeadline: '06-30',
  /** 1 May ("MM-dd"): last year's days still unused → Kërkon vëmendje. */
  unusedReminder: '05-01',
  sickPaidDays: 20,
  sickWarningDays: 15,
  sickPaperAfterDays: 3,
  /**
   * The first year whose leave is recorded in the app. Days carried into it
   * are 0 unless an owner types them: the history before is not known.
   */
  trackingFromYear: 2026,
  lejeDays: {
    MARTESE: 5,
    VDEKJE: 5,
    LINDJE: 3,
    DHURIM_GJAKU: 1,
  } as Record<LejeReason, number>,
};
export type LeaveSettings = typeof LEAVE_SETTINGS;

const DAY_MS = 86_400_000;
const parse = (d: string) => Date.parse(`${d}T00:00:00Z`);
const fmt = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => fmt(parse(d) + n * DAY_MS);
const isWeekend = (d: string) => {
  const w = new Date(parse(d)).getUTCDay();
  return w === 0 || w === 6;
};
const yearOf = (d: string) => Number(d.slice(0, 4));
const round1 = (n: number) => Math.round(n * 10) / 10;

export class LeaveRangeError extends Error {}

/** Every calendar day from `from` to `to`, both included. */
export function calendarDays(from: string, to: string): string[] {
  if (to < from)
    throw new LeaveRangeError('Data «Deri më» është para datës «Nga».');
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** A working day: Monday–Friday and not a public holiday (6.1). */
export const isWorkingDay = (d: string, holidays: ReadonlySet<string>) =>
  !isWeekend(d) && !holidays.has(d);

/** The working days of a range before any is unticked: the dialog's chips. */
export const candidateDays = (
  from: string,
  to: string,
  holidays: ReadonlySet<string>,
) => calendarDays(from, to).filter((d) => isWorkingDay(d, holidays));

/** 6.1: the working days taken, i.e. the chips still ticked. */
export const workingDayList = (
  from: string,
  to: string,
  holidays: ReadonlySet<string>,
  excluded: readonly string[] = [],
) => candidateDays(from, to, holidays).filter((d) => !excluded.includes(d));

export const workingDays = (
  from: string,
  to: string,
  holidays: ReadonlySet<string>,
  excluded: readonly string[] = [],
) => workingDayList(from, to, holidays, excluded).length;

// ---------- 6.2 Entitlement ----------

export interface EntitlementRow {
  year: number;
  /** null: the engine's default. */
  annualDays: number | null;
  extraDays: number;
  /** null: computed from last year; a number: typed by an owner. */
  carriedOverDays: number | null;
}

/**
 * The legal default for `year`, judged on `asOf` (clipped into the year):
 * 20, +1 per full 5 years since the first contract started; before 6 full
 * months of work, 1.5 days for each full month worked in the year.
 */
export function defaultAnnualDays(
  firstStart: string | null,
  year: number,
  asOf: string,
  s: LeaveSettings = LEAVE_SETTINGS,
) {
  const first = `${year}-01-01`;
  const last = `${year}-12-31`;
  const at = asOf < first ? first : asOf > last ? last : asOf;
  if (!firstStart)
    return { days: s.annualDays, seniority: 0, firstYear: false };
  if (firstStart > last) return { days: 0, seniority: 0, firstYear: true };
  const worked = tenure(firstStart, at);
  const months = worked.years * 12 + worked.months;
  if (months < s.firstYearMonths) {
    const from = firstStart > first ? firstStart : first;
    const inYear = tenure(from, at);
    const m = inYear.years * 12 + inYear.months;
    return {
      days: round1(m * s.firstYearDaysPerMonth),
      seniority: 0,
      firstYear: true,
    };
  }
  const seniority =
    Math.floor(worked.years / s.seniorityStepYears) * s.seniorityExtraDays;
  return { days: s.annualDays + seniority, seniority, firstYear: false };
}

/** An owner can give more than the default, never fewer (6.2). */
export const entitlementTooLow = (requested: number, defaultDays: number) =>
  requested < defaultDays;

// ---------- 6.3 Balances ----------

export interface AbsenceRow {
  id: number;
  kind: AbsenceKind;
  state: AbsenceState;
  fromOn: string;
  toOn: string;
  excludedDates: string[];
}

/** The working days of each approved absence of a kind, as one set. */
function approvedDays(
  rows: AbsenceRow[],
  kind: AbsenceKind,
  holidays: ReadonlySet<string>,
) {
  const out = new Set<string>();
  for (const r of rows) {
    if (r.kind !== kind || r.state !== AbsenceState.APROVUAR) continue;
    for (const d of workingDayList(r.fromOn, r.toOn, holidays, r.excludedDates))
      out.add(d);
  }
  return out;
}

const inYear = (days: Set<string>, year: number) =>
  [...days].filter((d) => yearOf(d) === year);

export interface YearUse {
  /** Approved annual-leave days, minus sick days inside them (6.3). */
  annual: string[];
  sick: string[];
  leje: string[];
  unpaid: string[];
}

/** The days used in `year`, split by kind. */
export function usedIn(
  rows: AbsenceRow[],
  year: number,
  holidays: ReadonlySet<string>,
): YearUse {
  const sick = approvedDays(rows, AbsenceKind.MJEKESOR, holidays);
  const annual = approvedDays(rows, AbsenceKind.VJETOR, holidays);
  // Sick days that fall inside approved annual leave give the days back.
  for (const d of sick) annual.delete(d);
  return {
    annual: inYear(annual, year),
    sick: inYear(sick, year),
    leje: inYear(approvedDays(rows, AbsenceKind.LEJE, holidays), year),
    unpaid: inYear(approvedDays(rows, AbsenceKind.PA_PAGESE, holidays), year),
  };
}

/**
 * One month for Financa (spec 10): the approved days of each kind that fall
 * in `month` ("yyyy-MM"), sick and unpaid days kept apart. Sick days inside
 * annual leave count as sick, as in the year's counters.
 */
export function usedInMonth(
  rows: AbsenceRow[],
  month: string,
  holidays: ReadonlySet<string>,
): YearUse {
  const sick = approvedDays(rows, AbsenceKind.MJEKESOR, holidays);
  const annual = approvedDays(rows, AbsenceKind.VJETOR, holidays);
  for (const d of sick) annual.delete(d);
  const pick = (days: Set<string>) =>
    [...days].filter((d) => d.startsWith(`${month}-`)).sort();
  return {
    annual: pick(annual),
    sick: pick(sick),
    leje: pick(approvedDays(rows, AbsenceKind.LEJE, holidays)),
    unpaid: pick(approvedDays(rows, AbsenceKind.PA_PAGESE, holidays)),
  };
}

export interface CarryState {
  /** Unused days brought in from last year. */
  carriedIn: number;
  /** 30 June of this year. */
  deadline: string;
  /** Of those, used on or before the deadline (used first). */
  carryUsed: number;
  /** Dropped after the deadline; 0 before it. */
  dropped: number;
  /** The deadline has passed. */
  past: boolean;
}

export interface Balance {
  year: number;
  annual: {
    defaultDays: number;
    seniority: number;
    firstYear: boolean;
    /** The year's days (default or the owner's higher number). */
    entitlement: number;
    extra: number;
    carry: CarryState;
    /** entitlement + extra + carried days that still count. */
    total: number;
    used: number;
    left: number;
    /** Working days of open requests (not taken from the counter). */
    pending: number;
  };
  sick: { used: number; of: number };
  leje: number;
  unpaid: number;
  /** The sum of the four. */
  taken: number;
}

export interface BalanceInput {
  firstStart: string | null;
  absences: AbsenceRow[];
  entitlements: EntitlementRow[];
  holidays: ReadonlySet<string>;
}

/**
 * The counters for `year` on `today` (6.3), with carry-over: the unused
 * days of each year move to the next and must be used by 30 June; the
 * carried days are used first, the rest drop after the deadline.
 */
export function balance(
  input: BalanceInput,
  year: number,
  today: string,
  s: LeaveSettings = LEAVE_SETTINGS,
): Balance {
  const started = input.firstStart ? yearOf(input.firstStart) : year;
  const startYear = Math.min(Math.max(started, s.trackingFromYear), year);
  let carriedIn = 0;
  let result: Balance | null = null;
  for (let y = startYear; y <= year; y++) {
    const typed = input.entitlements.find((e) => e.year === y);
    if (typed?.carriedOverDays != null) carriedIn = typed.carriedOverDays;
    result = yearBalance(input, y, today, carriedIn, s);
    // What this year leaves for the next, judged at the year's end.
    carriedIn = y < year ? Math.max(0, result.annual.left) : 0;
  }
  return result!;
}

function yearBalance(
  input: BalanceInput,
  year: number,
  today: string,
  carriedIn: number,
  s: LeaveSettings,
): Balance {
  const yearEnd = `${year}-12-31`;
  const asOf = today < yearEnd ? today : yearEnd;
  const def = defaultAnnualDays(input.firstStart, year, asOf, s);
  const row = input.entitlements.find((e) => e.year === year);
  const entitlement = Math.max(def.days, row?.annualDays ?? def.days);
  const extra = row?.extraDays ?? 0;
  const use = usedIn(input.absences, year, input.holidays);

  const deadline = `${year}-${s.carryDeadline}`;
  const usedByDeadline = use.annual.filter((d) => d <= deadline).length;
  const carryUsed = Math.min(carriedIn, usedByDeadline);
  // Judged on the real today; a past year has always passed its deadline.
  const past = today > deadline;
  const dropped = past ? round1(carriedIn - carryUsed) : 0;
  const carryCounts = past ? carryUsed : carriedIn;

  const pending = input.absences
    .filter(
      (r) => r.kind === AbsenceKind.VJETOR && r.state === AbsenceState.KERKUAR,
    )
    .flatMap((r) =>
      workingDayList(r.fromOn, r.toOn, input.holidays, r.excludedDates),
    )
    .filter((d) => yearOf(d) === year).length;

  const used = use.annual.length;
  const total = round1(entitlement + extra + carryCounts);
  const sick = use.sick.length;
  return {
    year,
    annual: {
      defaultDays: def.days,
      seniority: def.seniority,
      firstYear: def.firstYear,
      entitlement,
      extra,
      carry: {
        carriedIn: round1(carriedIn),
        deadline,
        carryUsed,
        dropped,
        past,
      },
      total,
      used,
      left: round1(total - used),
      pending,
    },
    sick: { used: sick, of: s.sickPaidDays },
    leje: use.leje.length,
    unpaid: use.unpaid.length,
    taken: used + sick + use.leje.length + use.unpaid.length,
  };
}

// ---------- 6.4 The three checks ----------

export interface WorkItem {
  type: 'task' | 'phase';
  id: number;
  title: string;
  /** The task's deadline, or the phase's first day inside the range. */
  on: string;
  /** For a phase: the project it belongs to. */
  context: string | null;
}

export interface TaskInput {
  id: number;
  title: string;
  dueDate: string;
}
export interface PhaseInput {
  id: number;
  title: string;
  project: string | null;
  planStart: string | null;
  planEnd: string | null;
}

export interface LeaveChecks {
  days: string[];
  workingDays: number;
  balance: null | {
    ok: boolean;
    left: number;
    leftAfter: number;
    /** Days asked beyond what is left (0 when ok). */
    short: number;
  };
  notice: null | { ok: boolean; daysAhead: number; required: number };
  work: { ok: boolean; items: WorkItem[] };
  leje: null | { ok: boolean; max: number };
}

/**
 * 6.4: the working days and the result lines shown under them. None of
 * them blocks the save; they are there for the person who decides.
 */
export function checkRequest(
  input: {
    kind: AbsenceKind;
    lejeReason?: LejeReason | null;
    from: string;
    to: string;
    excluded?: string[];
    holidays: ReadonlySet<string>;
    /** Annual days left in the year the leave starts (not counting this one). */
    annualLeft: number;
    tasks: TaskInput[];
    phases: PhaseInput[];
  },
  today: string,
  s: LeaveSettings = LEAVE_SETTINGS,
): LeaveChecks {
  const days = workingDayList(
    input.from,
    input.to,
    input.holidays,
    input.excluded,
  );
  const n = days.length;
  const annual = input.kind === AbsenceKind.VJETOR;
  const leftAfter = round1(input.annualLeft - n);

  const items: WorkItem[] = [];
  for (const t of input.tasks) {
    if (t.dueDate >= input.from && t.dueDate <= input.to)
      items.push({
        type: 'task',
        id: t.id,
        title: t.title,
        on: t.dueDate,
        context: null,
      });
  }
  for (const p of input.phases) {
    const start = p.planStart ?? p.planEnd;
    const end = p.planEnd ?? p.planStart;
    if (!start || !end) continue;
    if (start <= input.to && end >= input.from)
      items.push({
        type: 'phase',
        id: p.id,
        title: p.title,
        on: start > input.from ? start : input.from,
        context: p.project,
      });
  }
  items.sort((a, b) => a.on.localeCompare(b.on) || a.id - b.id);

  const daysAhead = daysUntil(today, input.from);
  const max =
    input.kind === AbsenceKind.LEJE && input.lejeReason
      ? s.lejeDays[input.lejeReason]
      : null;
  return {
    days,
    workingDays: n,
    balance: annual
      ? {
          ok: leftAfter >= 0,
          left: input.annualLeft,
          leftAfter,
          short: leftAfter < 0 ? round1(-leftAfter) : 0,
        }
      : null,
    notice: annual
      ? { ok: daysAhead >= s.noticeDays, daysAhead, required: s.noticeDays }
      : null,
    work: { ok: items.length === 0, items },
    leje: max === null ? null : { ok: n <= max, max },
  };
}

// ---------- 6.6 Away today ----------

/**
 * "Në pushim deri D": an approved absence covers `today`; D is its last
 * day, carried on through absences that follow with no working day between.
 */
export function awayUntil(
  rows: AbsenceRow[],
  today: string,
  holidays: ReadonlySet<string>,
): { until: string; kind: AbsenceKind } | null {
  const approved = rows
    .filter((r) => r.state === AbsenceState.APROVUAR)
    .sort((a, b) => a.fromOn.localeCompare(b.fromOn));
  const now = approved.find((r) => r.fromOn <= today && r.toOn >= today);
  if (!now) return null;
  let until = now.toOn;
  for (;;) {
    const next = approved.find((r) => {
      if (r.toOn <= until || r.fromOn <= today) return false;
      if (r.fromOn <= addDays(until, 1)) return true;
      // Only weekends and holidays between: still away.
      return calendarDays(addDays(until, 1), addDays(r.fromOn, -1)).every(
        (d) => !isWorkingDay(d, holidays),
      );
    });
    if (!next) break;
    until = next.toOn;
  }
  return { until, kind: now.kind };
}

/** People away on a day: for Sot, Struktura and the Jep detyrë warning. */
export const coversDay = (r: AbsenceRow, d: string) =>
  r.state === AbsenceState.APROVUAR && r.fromOn <= d && r.toOn >= d;

// ---------- 6.6 Kërkon vëmendje, the leave rows ----------

export interface LeaveAttention {
  kind: 'leave_request' | 'carry_unused' | 'sick_many';
  date: string | null;
  /** leave_request: the last day asked. */
  endDate: string | null;
  days: number | null;
  /** leave_request: the absence to decide. */
  absenceId: number | null;
  /** leave_request: its working days; carry_unused / sick_many: the days. */
  count: number | null;
  absenceKind: AbsenceKind | null;
}

export function leaveAttention(
  input: {
    absences: AbsenceRow[];
    balance: Balance;
    holidays?: ReadonlySet<string>;
  },
  today: string,
  s: LeaveSettings = LEAVE_SETTINGS,
): { first: LeaveAttention[]; last: LeaveAttention[] } {
  const first: LeaveAttention[] = input.absences
    .filter((r) => r.state === AbsenceState.KERKUAR)
    .sort((a, b) => a.fromOn.localeCompare(b.fromOn))
    .map((r) => ({
      kind: 'leave_request',
      date: r.fromOn,
      endDate: r.toOn,
      days: daysUntil(today, r.fromOn),
      absenceId: r.id,
      count: workingDays(
        r.fromOn,
        r.toOn,
        input.holidays ?? new Set(),
        r.excludedDates,
      ),
      absenceKind: r.kind,
    }));
  const last: LeaveAttention[] = [];
  const { carry } = input.balance.annual;
  const year = input.balance.year;
  const unusedCarry = round1(carry.carriedIn - carry.carryUsed);
  if (
    today >= `${year}-${s.unusedReminder}` &&
    !carry.past &&
    unusedCarry > 0
  ) {
    last.push({
      kind: 'carry_unused',
      date: carry.deadline,
      endDate: null,
      days: daysUntil(today, carry.deadline),
      absenceId: null,
      count: unusedCarry,
      absenceKind: null,
    });
  }
  if (input.balance.sick.used >= s.sickWarningDays) {
    last.push({
      kind: 'sick_many',
      date: null,
      endDate: null,
      days: null,
      absenceId: null,
      count: input.balance.sick.used,
      absenceKind: null,
    });
  }
  return { first, last };
}
