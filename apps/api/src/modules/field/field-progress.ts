// Pure field-progress algorithms (no database, no clock: "today" and "now"
// are always passed in). Checked with the PDF's numbers by
// scripts/field-progress-check.ts.
//
// Dates are calendar days "yyyy-MM-dd" on Kosovo time.

export const KOSOVO_TZ = 'Europe/Belgrade';

// ---------- Kosovo calendar ----------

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

export const addDays = (d: string, n: number) => {
  const date = parse(d);
  date.setUTCDate(date.getUTCDate() + n);
  return fmt(date);
};

/** Sunday is the only day off (the PDF's 15 working days, Mon–Sat). */
export const isWorkingDay = (d: string) => parse(d).getUTCDay() !== 0;

/** The n-th working day after `from` (n = 0 -> `from` itself). */
export const addWorkingDays = (from: string, n: number) => {
  let d = from;
  let left = n;
  while (left > 0) {
    d = addDays(d, 1);
    if (isWorkingDay(d)) left--;
  }
  return d;
};

/** Working days in (from, to]; 0 when to <= from. */
export const workingDaysBetween = (from: string, to: string) => {
  let n = 0;
  for (let d = addDays(from, 1); d <= to; d = addDays(d, 1)) {
    if (isWorkingDay(d)) n++;
  }
  return n;
};

// ---------- Layout totals (PDF "Llogaritjet e progresit") ----------

export interface LayoutBlock {
  name: string;
  rows: number;
  tablesPerRow?: number | null;
  postsPerTable?: number | null;
  panelsPerRow?: number | null;
}

/** Shtylla gjithsej = Rreshta × tavolina për rresht × shtylla për tavolinë. */
export const postsTotal = (blocks: LayoutBlock[]) =>
  blocks.every((b) => b.tablesPerRow && b.postsPerTable)
    ? blocks.reduce(
        (n, b) => n + b.rows * (b.tablesPerRow ?? 0) * (b.postsPerTable ?? 0),
        0,
      )
    : null;

export const rowsTotal = (blocks: LayoutBlock[]) =>
  blocks.reduce((n, b) => n + b.rows, 0);

export const panelsTotal = (blocks: LayoutBlock[]) =>
  blocks.every((b) => b.panelsPerRow)
    ? blocks.reduce((n, b) => n + b.rows * (b.panelsPerRow ?? 0), 0)
    : null;

/** Totals the layout gives per phase (others are typed by hand). */
export const layoutTotals = (blocks: LayoutBlock[]) => {
  if (blocks.length === 0)
    return { PILES: null, STRUCTURE: null, PANELS: null };
  return {
    PILES: postsTotal(blocks),
    STRUCTURE: rowsTotal(blocks),
    PANELS: panelsTotal(blocks),
  };
};

// ---------- Field calculations (PDF p.14; the frontend has the same) ----------

const rad = (deg: number) => (deg * Math.PI) / 180;

/** α = 90° − gjerësia gjeografike − 23.45° */
export const winterSunAngle = (latDeg: number) => 90 - latDeg - 23.45;

/** Row pitch without winter-noon shade: H, D, P, GCR. */
export const rowPitch = (latDeg: number, lengthM: number, tiltDeg: number) => {
  const alpha = winterSunAngle(latDeg);
  const h = lengthM * Math.sin(rad(tiltDeg));
  const d = h / Math.tan(rad(alpha));
  const p = d + lengthM * Math.cos(rad(tiltDeg));
  return { alpha, h, d, p, gcr: lengthM / p };
};

/** metra kabllo = gjatësia e trasesë × numri i kabllove × 1.05 */
export const cableMeters = (traceM: number, cables: number) =>
  traceM * cables * 1.05;

/** panele për nesër = rreshta të planifikuar × panele për rresht */
export const panelsForTomorrow = (plannedRows: number, panelsPerRow: number) =>
  plannedRows * panelsPerRow;

// ---------- Phase progress ----------

/** One APPROVED report's contribution: its day and progress quantity. */
export interface ApprovedQty {
  date: string;
  qty: number;
}

export const RATE_DAYS = 5;

/** Σ approved quantities, capped at the total. */
export const phaseDone = (approved: ApprovedQty[], total: number | null) => {
  const sum = approved.reduce((n, r) => n + r.qty, 0);
  return total != null ? Math.min(sum, total) : sum;
};

/**
 * "Ritmi ditor": the mean per report-day over the last 5 days that have
 * approved reports (two reports the same day count as one day). Days after
 * `today` are ignored.
 */
export const dailyRate = (approved: ApprovedQty[], today: string) => {
  const perDay = new Map<string, number>();
  for (const r of approved) {
    if (r.date > today) continue;
    perDay.set(r.date, (perDay.get(r.date) ?? 0) + r.qty);
  }
  const days = [...perDay.keys()].sort().slice(-RATE_DAYS);
  if (days.length === 0) return 0;
  return days.reduce((n, d) => n + perDay.get(d)!, 0) / days.length;
};

/** 0–100, whole numbers; 100 only when really complete. */
export const percent = (done: number, total: number) => {
  if (total <= 0) return 0;
  if (done >= total) return 100;
  return Math.min(99, Math.floor((done / total) * 100));
};

export interface PhaseProgressInput {
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'DONE';
  /** null for OFFICE/HANDOVER (measured by sub-phases + checks). */
  unit: string | null;
  total: number | null;
  approved: ApprovedQty[];
  subphasesDone: number;
  subphasesTotal: number;
  checksDone: number;
  checksTotal: number;
  plannedEnd: string | null;
}

export interface PhaseProgress {
  pct: number;
  /** Units done (progress phases) or steps done (sub-phases + checks). */
  done: number;
  total: number | null;
  dailyRate: number | null;
  daysLeft: number | null;
  forecastEnd: string | null;
  late: boolean;
  lateDays: number;
  /**
   * Why it is late: the pace says it will finish after the plan
   * ('FORECAST'), or the planned end has already passed with no pace to
   * forecast from ('OVERDUE'). null when not late.
   */
  lateBy: 'FORECAST' | 'OVERDUE' | null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * pct = done ÷ total for a phase with a unit and a total; otherwise
 * (sub-phases + checks done) ÷ (sub-phases + checks). A DONE phase is 100.
 * daysLeft = ceil(remaining ÷ rate); forecastEnd = today + daysLeft working
 * days. Late when the forecast is after the planned end, or the planned end
 * has passed and the phase isn't done.
 */
export function phaseProgress(
  input: PhaseProgressInput,
  today: string,
): PhaseProgress {
  const steps = input.subphasesTotal + input.checksTotal;
  const stepsDone = input.subphasesDone + input.checksDone;
  const measured =
    input.unit !== null && input.total != null && input.total > 0;
  const isDone = input.status === 'DONE';

  if (!measured) {
    const pct = isDone ? 100 : percent(stepsDone, steps);
    const overdue =
      !isDone && input.plannedEnd !== null && input.plannedEnd < today;
    const lateDays = overdue ? workingDaysBetween(input.plannedEnd!, today) : 0;
    return {
      pct,
      done:
        input.unit !== null
          ? round2(phaseDone(input.approved, null))
          : stepsDone,
      total: input.unit !== null ? null : steps,
      dailyRate:
        input.unit !== null ? round2(dailyRate(input.approved, today)) : null,
      daysLeft: null,
      forecastEnd: null,
      late: lateDays > 0,
      lateDays,
      lateBy: lateDays > 0 ? 'OVERDUE' : null,
    };
  }

  const total = input.total!;
  const done = phaseDone(input.approved, total);
  const rate = dailyRate(input.approved, today);
  const remaining = Math.max(0, total - done);
  let daysLeft: number | null = null;
  let forecastEnd: string | null = null;
  if (isDone || remaining === 0) {
    daysLeft = 0;
  } else if (rate > 0) {
    daysLeft = Math.ceil(remaining / rate);
    forecastEnd = addWorkingDays(today, daysLeft);
  }

  let lateDays = 0;
  let lateBy: PhaseProgress['lateBy'] = null;
  if (!isDone && remaining > 0 && input.plannedEnd !== null) {
    if (forecastEnd !== null && forecastEnd > input.plannedEnd) {
      lateDays = workingDaysBetween(input.plannedEnd, forecastEnd);
      lateBy = 'FORECAST';
    } else if (forecastEnd === null && input.plannedEnd < today) {
      lateDays = workingDaysBetween(input.plannedEnd, today);
      lateBy = 'OVERDUE';
    }
  }
  return {
    pct: isDone ? 100 : percent(done, total),
    done: round2(done),
    total,
    dailyRate: round2(rate),
    daysLeft,
    forecastEnd,
    late: lateDays > 0,
    lateDays,
    lateBy: lateDays > 0 ? lateBy : null,
  };
}

const workingDays = (n: number) => (n === 1 ? '1 ditë pune' : `${n} ditë pune`);

/**
 * The phase's late sentence, saying why: "Faza 3 · Shtyllat do të
 * vonohet 2 ditë pune sipas ritmit." when the pace forecasts it, or
 * "Faza 6 · Panelet e ka kaluar afatin e planit me 20 ditë pune." when
 * the planned end is behind us and there is no pace yet (no approved
 * reports), plus that fact. null when not late.
 */
export const lateWarning = (
  phaseTitle: string,
  progress: Pick<PhaseProgress, 'lateDays' | 'lateBy' | 'dailyRate'>,
) => {
  if (progress.lateDays <= 0 || progress.lateBy === null) return null;
  if (progress.lateBy === 'FORECAST') {
    return `Faza ${phaseTitle} do të vonohet ${workingDays(progress.lateDays)} sipas ritmit.`;
  }
  const noPace = !progress.dailyRate
    ? ' Ende nuk ka raporte të pranuara, ndaj s’ka ritëm për parashikim.'
    : '';
  return `Faza ${phaseTitle} e ka kaluar afatin e planit me ${workingDays(progress.lateDays)}.${noPace}`;
};

/** Σ phase pct ÷ 10 (equal weights), whole number. */
export const projectFieldPct = (pcts: number[]) =>
  pcts.length === 0
    ? 0
    : Math.floor(pcts.reduce((n, p) => n + p, 0) / pcts.length);

/** First IN_PROGRESS by number, else first NOT_STARTED; null when all done. */
export const currentPhase = <
  T extends { number: number; status: PhaseProgressInput['status'] },
>(
  phases: T[],
) => {
  const sorted = [...phases].sort((a, b) => a.number - b.number);
  return (
    sorted.find((p) => p.status === 'IN_PROGRESS') ??
    sorted.find((p) => p.status === 'NOT_STARTED') ??
    null
  );
};

/**
 * The project's forecast: the planned handover pushed by the worst delay
 * of any phase (a late phase pushes everything after it). Without planned
 * dates: the latest phase forecast.
 */
export const projectForecast = (
  plannedEnd: string | null,
  phases: PhaseProgress[],
) => {
  const lateDays = Math.max(0, ...phases.map((p) => p.lateDays));
  if (plannedEnd !== null) {
    return {
      forecastEnd: addWorkingDays(plannedEnd, lateDays),
      late: lateDays > 0,
      lateDays,
    };
  }
  const forecasts = phases
    .map((p) => p.forecastEnd)
    .filter((d): d is string => d !== null)
    .sort();
  return {
    forecastEnd: forecasts.at(-1) ?? null,
    late: lateDays > 0,
    lateDays,
  };
};

// ---------- Commercial stage sync (forward only) ----------

export type SyncStage = 'INSTALLATION' | 'GRID' | 'HANDOVER' | 'WARRANTY';

/**
 * Where the field work says the project's commercial stage should at least
 * be: any field phase ≥ 1 started -> INSTALLATION; TESTING started -> GRID;
 * HANDOVER started -> HANDOVER; HANDOVER DONE -> WARRANTY.
 */
export const syncStageFor = (
  phases: {
    number: number;
    key: string;
    status: PhaseProgressInput['status'];
  }[],
): SyncStage | null => {
  const started = (key: string) =>
    phases.some((p) => p.key === key && p.status !== 'NOT_STARTED');
  if (phases.some((p) => p.key === 'HANDOVER' && p.status === 'DONE'))
    return 'WARRANTY';
  if (started('HANDOVER')) return 'HANDOVER';
  if (started('TESTING')) return 'GRID';
  if (phases.some((p) => p.number >= 1 && p.status !== 'NOT_STARTED'))
    return 'INSTALLATION';
  return null;
};

// ---------- Phone numbers ----------

/**
 * "044 111 222", "+383 44 111 222", "38344111222", "0038344111222" ->
 * "+38344111222". Other countries need the "+" or "00". null if not a phone.
 */
export const normalizePhone = (input: string): string | null => {
  const raw = input.trim();
  if (!/^[+\d\s\-().\/]+$/.test(raw)) return null;
  let digits = raw.replace(/\D/g, '');
  const plus = raw.startsWith('+');
  if (!plus && digits.startsWith('00')) digits = digits.slice(2);
  else if (!plus && digits.startsWith('383')) {
    // already international without "+"
  } else if (!plus && digits.startsWith('0')) digits = `383${digits.slice(1)}`;
  else if (!plus && digits.length === 8) digits = `383${digits}`;
  else if (!plus) return null;
  // Kosovo: 383 + 8 digits (mobile 4x…, landline 2x…/3x…).
  if (digits.startsWith('383') && digits.length !== 11) return null;
  if (digits.length < 8 || digits.length > 15) return null;
  return `+${digits}`;
};

/**
 * The other way: how far the field work must be done once the project is
 * at `stage` (the highest field phase number, all before it too). GRID ->
 * up to INVERTERS (7), HANDOVER -> up to TESTING (8), WARRANTY -> all 10
 * (9); earlier stages ask for nothing. The mirror of syncStageFor, so the
 * two never push each other further.
 */
export const fieldDoneThroughFor = (stage: string): number | null =>
  stage === 'WARRANTY'
    ? 9
    : stage === 'HANDOVER'
      ? 8
      : stage === 'GRID'
        ? 7
        : null;

/**
 * The project stages with work in the field: from "Materiali" (the plan,
 * the contractor and the workers are set before the first day) to
 * "Testimi & dorëzimi". Only these are listed on Terreni (plus projects at
 * "Garancia" that had field work) and only these take a new plan or a new
 * daily report.
 */
export const FIELD_STAGES = ['MATERIAL', 'INSTALLATION', 'GRID', 'HANDOVER'];
export const isFieldStage = (stage: string) => FIELD_STAGES.includes(stage);
export const NOT_FIELD_STAGE_MESSAGE =
  'Puna në terren fillon kur projekti arrin fazën «Materiali» (deri te «Testimi & dorëzimi»).';
