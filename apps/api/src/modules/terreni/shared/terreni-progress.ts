/*
 * Terreni progress engine — ONE pure TypeScript module, no imports.
 *
 * Canonical copy: apps/api/src/modules/terreni/shared/terreni-progress.ts
 * Identical copy:  apps/web/src/features/terreni/shared/terreni-progress.ts
 * (apps/api: `npm run terreni:sync-shared` copies, `npm test` checks they
 * are byte-identical — see shared-copies.spec.ts.)
 *
 * The server is the only one that WRITES progress (B-1): it applies the
 * lines of an approved report with applyLines() and stores the result. The
 * web uses the same functions for the mock adapter, optimistic display and
 * the pre-check warnings in the report form. Both must give the same
 * numbers on the fixtures of SPEC §5.8 (terreni-progress.spec.ts).
 *
 * Dates are ISO days ("2026-11-09") in the project's timezone; the server
 * passes `today` in, the engine never reads the clock.
 */

// ---------- Template (what the blueprint says) ----------

export type Section = 'para' | 'terren';
export type StepKind = 'unit' | 'check';
export type PhaseStatus = 'planifikuar' | 'ne_pune' | 'kryer' | 'nuk_aplikohet';
export type ProposalStatus = 'propozim' | 'miratuar' | 'fshire';

/**
 * How a phase counts its progress. Null / missing: the ground rules (a
 * unit phase when unitQuantityKey is set, else its steps). The roof
 * template (kulm-v1) names its rule:
 * - steps, guide_checklist: steps ticked / steps
 * - unit: the phase quantity / target
 * - unit_first_step: the first step's quantity / target; closing the phase
 *   also needs every engineer-check step done
 * - avg_steps: the average of the steps' percentages
 */
export type ProgressRule =
  'steps' | 'guide_checklist' | 'unit' | 'unit_first_step' | 'avg_steps';

export interface EngineStep {
  code: string; // "F3.1"
  sort: number;
  kind: StepKind;
  unitCode: string | null; // "pila", "tabela", "m", "inverterë"
  unitQuantityKey: string | null; // key in quantities
  optionKey: string | null;
  /** "7.2.4", for messages (optional: the ground template does not need it). */
  nr?: string;
  /** A sub-phase that is a quality gate too (roof 7.2.4, 7.2.5, 7.4.1). */
  isEngineerCheck?: boolean;
}

export interface EngineCheck {
  /** The template check's id (unique within the template). */
  id: number;
  sort: number;
  status: ProposalStatus;
}

export interface EnginePhase {
  code: string; // "F3"
  section: Section;
  sort: number;
  nr: string; // "8.3"
  shortTitle: string;
  unitCode: string | null;
  unitLabel: string | null;
  unitQuantityKey: string | null;
  isSequential: boolean;
  isGate: boolean;
  optionKey: string | null;
  steps: EngineStep[];
  checks: EngineCheck[];
  progressRule?: ProgressRule | null;
  /**
   * The step whose quantity is the phase's (roof 7.2 -> "F2.1", 7.3 ->
   * "F3.1"). Such a phase takes no phase-level line.
   */
  progressStepCode?: string | null;
}

export interface EngineTemplate {
  /** "toke-v1" / "kulm-v1" (missing: the ground template). */
  code?: string;
  quantityKeys: string[];
  optionKeys: string[];
  phases: EnginePhase[];
  /** The phases that open the field gate (missing: GATE_PHASES). */
  gatePhases?: string[];
  /** The message of a report sent while the gate is closed. */
  gateClosedMessage?: string;
}

// ---------- State (what the project has) ----------

export interface StepState {
  code: string;
  doneQty: number;
  isDone: boolean;
}

export interface CheckState {
  templateCheckId: number;
  isDone: boolean;
}

export interface PhaseState {
  code: string;
  status: PhaseStatus;
  /** Server-maintained; for sequential phases the last step wins (§5.4). */
  doneQty: number;
  planStart: string | null;
  planEnd: string | null;
  actualStart: string | null;
  actualEnd: string | null;
  steps: StepState[];
  checks: CheckState[];
}

export interface ProjectState {
  options: Record<string, boolean>;
  quantities: Record<string, number>;
  /** ISO weekdays the forecast counts: 1 = Monday … 7 = Sunday. */
  workdays: number[];
  phases: PhaseState[];
}

/** An approved quantity on a phase's progress unit, by day of work. */
export interface ApprovedDelta {
  date: string; // report_date, ISO day
  qty: number;
}

export interface ProgressContext {
  today: string;
  /** Approved deltas on the phase's progress unit (see rate7d). */
  deltas?: ApprovedDelta[];
}

// ---------- Results ----------

export interface StepProgress {
  code: string;
  kind: StepKind;
  applicable: boolean;
  unitCode: string | null;
  target: number | null;
  doneQty: number;
  isDone: boolean;
  pct: number;
}

export interface PhaseProgress {
  code: string;
  applicable: boolean;
  /** `nuk_aplikohet` when the option is off, else the stored status. */
  status: PhaseStatus;
  unitCode: string | null;
  unitLabel: string | null;
  /** Unit phases: the quantity; checklist phases: the applicable steps. */
  target: number | null;
  doneQty: number;
  pct: number;
  stepsApplicable: number;
  stepsDone: number;
  steps: StepProgress[];
  /** Checks that count for closing the phase (status miratuar). */
  checksRequired: number;
  checksRequiredDone: number;
  /** All checks shown (propozim + miratuar), and how many are ticked. */
  checksTotal: number;
  checksDone: number;
  isLate: boolean;
  remaining: number | null;
  rate7d: number | null;
  forecastDate: string | null;
  forecastLate: boolean;
  daysLate: number | null;
  canMarkDone: boolean;
  blockers: string[];
}

export interface ProjectProgress {
  pct: number;
  phasesDone: number;
  phasesApplicable: number;
  phasesInProgress: string[];
  /** The first applicable phase that is not done (for "Faza aktive"). */
  nextPhase: string | null;
  gateOpen: boolean;
  paraDone: number;
  paraTotal: number;
  terrenDone: number;
  terrenApplicable: number;
  terrenInProgress: number;
  phases: PhaseProgress[];
}

// ---------- Lines and violations ----------

export interface LineInput {
  /** null = a quantity on the phase itself (non-sequential unit phases). */
  stepCode: string | null;
  qtyDelta: number;
  checkDone: boolean;
  tableLabel?: string | null;
  segmentIndex?: number | null;
  /** Roof projects: the field ("A") and the strings ("INV1-S03") named. */
  fieldLabel?: string | null;
  stringLabels?: string[] | null;
  /** Roof 7.4: the strings whose Voc was measured. */
  vocLabels?: string[] | null;
  /** An engineer lets this line pass a cap/order rule: why (audited). */
  overrideReason?: string | null;
  /**
   * Raporti v2: the units tapped ("INV-07", "A3"). Stored with the line
   * and read by the checks; the engine itself does not use them.
   */
  unitLabels?: string[] | null;
}

export type ViolationCode =
  | 'GATE_CLOSED'
  | 'NOT_APPLICABLE'
  | 'PHASE_DONE'
  | 'UNKNOWN_STEP'
  | 'STEP_NOT_APPLICABLE'
  | 'PHASE_LEVEL_NOT_ALLOWED'
  | 'QTY_ON_CHECK'
  | 'CHECK_ON_UNIT'
  | 'EMPTY_LINE'
  | 'CAP'
  | 'ORDER';

export interface Violation {
  code: ViolationCode;
  message: string;
  stepCode: string | null;
  /** Cap and order rules may be overridden by an engineer with a reason. */
  overridable: boolean;
}

export interface ApplyResult {
  phase: PhaseState;
  violations: Violation[];
  /** Overridable violations that carried an overrideReason. */
  overridden: Violation[];
}

// ---------- Messages (Albanian, shown as they are) ----------

export const MESSAGES = {
  gateClosed:
    'Porta e terrenit është e mbyllur — puna në terren fillon pas porosisë (6) dhe piketimit (7).',
  notApplicable: (nr: string) => `Faza ${nr} nuk aplikohet për këtë projekt.`,
  phaseDone: (nr: string) =>
    `Faza ${nr} është e kryer dhe nuk pranon më raporte.`,
  unknownStep: (code: string) => `Nënfaza ${code} nuk ekziston në këtë fazë.`,
  stepNotApplicable: (code: string) =>
    `Nënfaza ${code} nuk aplikohet për këtë projekt.`,
  phaseLevelNotAllowed: (nr: string) =>
    `Faza ${nr} raportohet nënfazë pas nënfaze (radhë e detyrueshme), jo si tërësi.`,
  qtyOnCheck: (code: string) =>
    `Nënfaza ${code} shënohet ✓, nuk raportohet me sasi.`,
  checkOnUnit: (code: string) => `Nënfaza ${code} raportohet me sasi, jo me ✓.`,
  emptyLine: 'Çdo rresht i raportit duhet të ketë një sasi ose një ✓.',
  cap: (label: string, total: number, target: number, unit: string) =>
    `${label}: ${fmtQty(total)} ${unit} e kalon objektivin ${fmtQty(target)} ${unit}.`,
  order: (
    step: string,
    done: number,
    prev: string,
    prevDone: number,
    unit: string,
  ) =>
    `Radha e detyrueshme: ${step} (${fmtQty(done)} ${unit}) nuk mund të kalojë ${prev} (${fmtQty(prevDone)} ${unit}).`,
  orderRatio: (
    step: string,
    done: number,
    ratio: number,
    needed: number,
    prev: string,
    prevDone: number,
    prevUnit: string,
    unit: string,
  ) =>
    `Radha e detyrueshme: ${step} ${fmtQty(done)} ${unit} × ${fmtQty(ratio)} ${prevUnit}/${singular(unit)} = ${fmtQty(needed)} ${prevUnit}, por ${prev} ka vetëm ${fmtQty(prevDone)} ${prevUnit}.`,
  blockerPct: (done: number, target: number, unit: string) =>
    `Sasia nuk është arritur: ${fmtQty(done)} nga ${fmtQty(target)} ${unit}.`,
  blockerSteps: (done: number, total: number) =>
    `Nënfazat nuk janë kryer: ${done} nga ${total}.`,
  blockerChecks: (done: number, total: number) =>
    `Kontrollet e miratuara të inxhinierit nuk janë kryer: ${done} nga ${total}.`,
  blockerInspection: (nr: string, done: number, target: number, unit: string) =>
    `Inspektimi ${nr} nuk është kryer kudo: ${fmtQty(done)} nga ${fmtQty(target)} ${unit}.`,
  autoDistribution: 'shpërndahet automatikisht në tabelat e radhës',
} as const;

/** 2080 -> "2.080", 1.2 -> "1,2" (Albanian number format, max 2 decimals). */
export function fmtQty(n: number): string {
  const rounded = round2(n);
  const [whole, frac] = Math.abs(rounded).toFixed(2).split('.');
  const grouped = (whole ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const decimals = (frac ?? '').replace(/0+$/, '');
  return `${rounded < 0 ? '-' : ''}${grouped}${decimals ? ',' + decimals : ''}`;
}

const singular = (unit: string) => (unit === 'tabela' ? 'tabelë' : unit);

// ---------- Small helpers ----------

export const round2 = (n: number) =>
  Math.round((n + Number.EPSILON) * 100) / 100;

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

export const quantityOf = (
  quantities: Record<string, number>,
  key: string | null,
) =>
  key ? (Number.isFinite(quantities[key]) ? Number(quantities[key]) : 0) : 0;

/** pila / tabela, or 0 when either is missing. */
export const pilesPerTable = (quantities: Record<string, number>) => {
  const tables = quantityOf(quantities, 'tabela');
  return tables > 0 ? quantityOf(quantities, 'pila') / tables : 0;
};

/** panele / tabela, or 0 when either is missing. */
export const panelsPerTable = (quantities: Record<string, number>) => {
  const tables = quantityOf(quantities, 'tabela');
  return tables > 0 ? quantityOf(quantities, 'panele') / tables : 0;
};

const optionOn = (options: Record<string, boolean>, key: string | null) =>
  !key || options[key] !== false;

export const isPhaseApplicable = (
  phase: EnginePhase,
  state: Pick<PhaseState, 'status'> | null,
  options: Record<string, boolean>,
) => optionOn(options, phase.optionKey) && state?.status !== 'nuk_aplikohet';

export const isStepApplicable = (
  phase: EnginePhase,
  step: EngineStep,
  state: Pick<PhaseState, 'status'> | null,
  options: Record<string, boolean>,
) =>
  isPhaseApplicable(phase, state, options) && optionOn(options, step.optionKey);

export const findPhase = (template: EngineTemplate, code: string) =>
  template.phases.find((p) => p.code === code) ?? null;

export const findPhaseState = (state: ProjectState, code: string) =>
  state.phases.find((p) => p.code === code) ?? null;

/** An empty state for a phase the project has no row for yet. */
export const emptyPhaseState = (phase: EnginePhase): PhaseState => ({
  code: phase.code,
  status: 'planifikuar',
  doneQty: 0,
  planStart: null,
  planEnd: null,
  actualStart: null,
  actualEnd: null,
  steps: phase.steps.map((s) => ({ code: s.code, doneQty: 0, isDone: false })),
  checks: phase.checks.map((c) => ({ templateCheckId: c.id, isDone: false })),
});

const stepState = (state: PhaseState, code: string): StepState =>
  state.steps.find((s) => s.code === code) ?? {
    code,
    doneQty: 0,
    isDone: false,
  };

/** The step whose done quantity is the phase's (sequential phases): the last unit step. */
export const progressStep = (phase: EnginePhase): EngineStep | null => {
  if (phase.progressStepCode) {
    return phase.steps.find((s) => s.code === phase.progressStepCode) ?? null;
  }
  if (!phase.isSequential) return null;
  const units = phase.steps.filter((s) => s.kind === 'unit');
  return units.length ? (units[units.length - 1] ?? null) : null;
};

// ---------- Dates (UTC arithmetic on ISO days) ----------

const toDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
};

export const toIsoDay = (date: Date) => date.toISOString().slice(0, 10);

export const addDays = (iso: string, n: number) => {
  const t = toDate(iso);
  t.setUTCDate(t.getUTCDate() + n);
  return toIsoDay(t);
};

/** Whole days from `a` to `b` (negative when b is before a). */
export const daysBetween = (a: string, b: string) =>
  Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86_400_000);

/** ISO weekday 1 (Monday) … 7 (Sunday). */
export const isoWeekday = (iso: string) => {
  const day = toDate(iso).getUTCDay();
  return day === 0 ? 7 : day;
};

export const isWorkday = (iso: string, workdays: number[]) =>
  workdays.includes(isoWeekday(iso));

/**
 * The n-th workday strictly after `from` (n = 1 -> the next workday).
 * With no workdays at all it falls back to every day, so it always ends.
 */
export const addWorkdays = (from: string, n: number, workdays: number[]) => {
  const days = workdays.length ? workdays : [1, 2, 3, 4, 5, 6, 7];
  let iso = from;
  let left = Math.max(0, Math.ceil(n));
  while (left > 0) {
    iso = addDays(iso, 1);
    if (isWorkday(iso, days)) left -= 1;
  }
  return iso;
};

// ---------- Rate and forecast (§5.6) ----------

export const RATE_WINDOW_DAYS = 7;

/**
 * Approved quantity in the last 7 calendar days (today included) divided by
 * the number of distinct report days in that window (min 1). Null when no
 * approved report fell in the window.
 */
export function rate7d(
  deltas: ApprovedDelta[] | undefined,
  today: string,
): number | null {
  if (!deltas || deltas.length === 0) return null;
  const from = addDays(today, -(RATE_WINDOW_DAYS - 1));
  const inWindow = deltas.filter((d) => d.date >= from && d.date <= today);
  if (inWindow.length === 0) return null;
  const sum = inWindow.reduce((n, d) => n + d.qty, 0);
  const days = new Set(inWindow.map((d) => d.date)).size;
  return round2(sum / Math.max(1, days));
}

/** How many workdays the remaining quantity needs at this rate. */
export const workdaysNeeded = (remaining: number, rate: number) =>
  rate > 0 ? Math.ceil(remaining / rate) : null;

/**
 * The day the remaining quantity is reached at the 7-day rate: the N-th
 * project workday after today (today's work is already in the reports).
 */
export function forecastDate(
  remaining: number,
  rate: number | null,
  today: string,
  workdays: number[],
): string | null {
  if (rate === null || rate <= 0) return null;
  if (remaining <= 0) return today;
  const n = workdaysNeeded(remaining, rate);
  return n === null ? null : addWorkdays(today, n, workdays);
}

// ---------- Phase progress (§5.4, §5.5) ----------

export function stepProgress(
  phase: EnginePhase,
  step: EngineStep,
  state: PhaseState,
  project: Pick<ProjectState, 'options' | 'quantities'>,
): StepProgress {
  const applicable = isStepApplicable(phase, step, state, project.options);
  const st = stepState(state, step.code);
  if (step.kind === 'unit') {
    const target = quantityOf(project.quantities, step.unitQuantityKey);
    const doneQty = round2(st.doneQty);
    const pct = target > 0 ? clamp01(doneQty / target) : 0;
    return {
      code: step.code,
      kind: 'unit',
      applicable,
      unitCode: step.unitCode,
      target,
      doneQty,
      isDone: target > 0 && doneQty >= target,
      pct,
    };
  }
  return {
    code: step.code,
    kind: 'check',
    applicable,
    unitCode: null,
    target: null,
    doneQty: 0,
    isDone: st.isDone,
    pct: st.isDone ? 1 : 0,
  };
}

/** The phase's done quantity: the last step for sequential phases (§5.4). */
export function phaseDoneQty(phase: EnginePhase, state: PhaseState): number {
  const last = progressStep(phase);
  return round2(last ? stepState(state, last.code).doneQty : state.doneQty);
}

export function phaseProgress(
  phase: EnginePhase,
  stateIn: PhaseState | null,
  project: ProjectState,
  ctx: ProgressContext,
): PhaseProgress {
  const state = stateIn ?? emptyPhaseState(phase);
  const applicable = isPhaseApplicable(phase, state, project.options);
  const status: PhaseStatus = applicable ? state.status : 'nuk_aplikohet';
  const steps = phase.steps.map((s) => stepProgress(phase, s, state, project));
  const appSteps = steps.filter((s) => s.applicable);
  const stepsDone = appSteps.filter((s) => s.isDone).length;

  let target: number | null;
  let doneQty: number;
  let pct: number;
  if (phase.progressRule === 'avg_steps' && appSteps.length) {
    target = appSteps.length;
    doneQty = stepsDone;
    pct = appSteps.reduce((n, s) => n + s.pct, 0) / appSteps.length;
  } else if (phase.unitQuantityKey) {
    target = quantityOf(project.quantities, phase.unitQuantityKey);
    doneQty = phaseDoneQty(phase, state);
    pct = target > 0 ? clamp01(doneQty / target) : 0;
  } else if (appSteps.length) {
    target = appSteps.length;
    doneQty = stepsDone;
    pct = target > 0 ? stepsDone / target : 0;
  } else {
    target = null;
    doneQty = status === 'kryer' ? 1 : 0;
    pct = doneQty;
  }
  if (status === 'kryer') pct = 1;

  const shown = phase.checks.filter((c) => c.status !== 'fshire');
  const required = shown.filter((c) => c.status === 'miratuar');
  const checkDone = (c: EngineCheck) =>
    state.checks.some((x) => x.templateCheckId === c.id && x.isDone);
  const checksDone = shown.filter(checkDone).length;
  const checksRequiredDone = required.filter(checkDone).length;

  const isLate =
    applicable &&
    status !== 'kryer' &&
    !!state.planEnd &&
    state.planEnd < ctx.today;

  const unitPhase = !!phase.unitQuantityKey;
  const remaining =
    unitPhase && target !== null ? round2(Math.max(0, target - doneQty)) : null;
  const rate =
    unitPhase && status === 'ne_pune' ? rate7d(ctx.deltas, ctx.today) : null;
  const forecast =
    unitPhase && status === 'ne_pune' && remaining !== null && remaining > 0
      ? forecastDate(remaining, rate, ctx.today, project.workdays)
      : null;
  const forecastLate =
    !!forecast && !!state.planEnd && forecast > state.planEnd;
  const daysLate =
    forecastLate && state.planEnd ? daysBetween(state.planEnd, forecast) : null;

  const blockers: string[] = [];
  if (applicable && status !== 'kryer') {
    if (unitPhase && target !== null && pct < 1) {
      blockers.push(MESSAGES.blockerPct(doneQty, target, phase.unitCode ?? ''));
    } else if (!unitPhase && appSteps.length && stepsDone < appSteps.length) {
      blockers.push(MESSAGES.blockerSteps(stepsDone, appSteps.length));
    }
    if (phase.progressRule === 'unit_first_step') {
      for (const s of appSteps) {
        const engineStep = phase.steps.find((x) => x.code === s.code);
        if (!engineStep?.isEngineerCheck || s.isDone) continue;
        blockers.push(
          MESSAGES.blockerInspection(
            engineStep.nr ?? s.code,
            s.doneQty,
            s.target ?? 0,
            s.unitCode ?? '',
          ),
        );
      }
    }
    if (checksRequiredDone < required.length) {
      blockers.push(
        MESSAGES.blockerChecks(checksRequiredDone, required.length),
      );
    }
  }

  return {
    code: phase.code,
    applicable,
    status,
    unitCode: phase.unitCode,
    unitLabel: phase.unitLabel,
    target,
    doneQty,
    pct: round4(pct),
    stepsApplicable: appSteps.length,
    stepsDone,
    steps,
    checksRequired: required.length,
    checksRequiredDone,
    checksTotal: shown.length,
    checksDone,
    isLate,
    remaining,
    rate7d: rate,
    forecastDate: forecast,
    forecastLate,
    daysLate,
    canMarkDone: applicable && status !== 'kryer' && blockers.length === 0,
    blockers,
  };
}

const round4 = (n: number) =>
  Math.round((n + Number.EPSILON) * 10_000) / 10_000;

// ---------- Project progress (§5.7) ----------

export const GATE_PHASES = ['P6', 'P7'] as const;

export function gateOpen(
  template: EngineTemplate,
  state: ProjectState,
): boolean {
  return (template.gatePhases ?? GATE_PHASES).every((code) => {
    const phase = findPhase(template, code);
    const st = findPhaseState(state, code);
    return !!phase && !!st && st.status === 'kryer';
  });
}

export function projectProgress(
  template: EngineTemplate,
  state: ProjectState,
  ctx: ProgressContext & { deltasByPhase?: Record<string, ApprovedDelta[]> },
): ProjectProgress {
  const phases = [...template.phases]
    .sort((a, b) => a.sort - b.sort)
    .map((phase) =>
      phaseProgress(phase, findPhaseState(state, phase.code), state, {
        today: ctx.today,
        deltas: ctx.deltasByPhase?.[phase.code] ?? ctx.deltas,
      }),
    );
  const applicable = phases.filter((p) => p.applicable);
  const done = applicable.filter((p) => p.status === 'kryer');
  const inProgress = applicable.filter((p) => p.status === 'ne_pune');
  const sectionOf = (code: string) => findPhase(template, code)?.section;
  const para = phases.filter((p) => sectionOf(p.code) === 'para');
  const terrenApp = applicable.filter((p) => sectionOf(p.code) === 'terren');
  const next = applicable.find((p) => p.status !== 'kryer') ?? null;
  return {
    pct: applicable.length
      ? round4(applicable.reduce((n, p) => n + p.pct, 0) / applicable.length)
      : 0,
    phasesDone: done.length,
    phasesApplicable: applicable.length,
    phasesInProgress: inProgress.map((p) => p.code),
    nextPhase: next?.code ?? null,
    gateOpen: gateOpen(template, state),
    paraDone: para.filter((p) => p.status === 'kryer').length,
    paraTotal: para.length,
    terrenDone: terrenApp.filter((p) => p.status === 'kryer').length,
    terrenApplicable: terrenApp.length,
    terrenInProgress: inProgress.filter((p) => sectionOf(p.code) === 'terren')
      .length,
    phases,
  };
}

// ---------- Applying report lines (§5.2, §5.3) ----------

/**
 * Checks the lines of a report against the phase and, when they pass,
 * returns the phase state after them. Pure: nothing is written.
 *
 * - On submit the server calls this and returns the violations as
 *   warnings (overridable ones) or refuses (the rest).
 * - On approve it calls it again: an overridable violation whose line has
 *   an overrideReason is accepted (and audited); anything else refuses.
 *
 * `reportDate` becomes actualStart when the phase starts with this report.
 */
export function applyLines(
  template: EngineTemplate,
  state: ProjectState,
  phaseCode: string,
  lines: LineInput[],
  reportDate: string,
): ApplyResult {
  const phase = findPhase(template, phaseCode);
  if (!phase) {
    return {
      phase: {
        ...emptyPhaseState({ code: phaseCode, steps: [], checks: [] } as never),
      },
      violations: [
        {
          code: 'UNKNOWN_STEP',
          message: MESSAGES.unknownStep(phaseCode),
          stepCode: null,
          overridable: false,
        },
      ],
      overridden: [],
    };
  }
  const current = findPhaseState(state, phaseCode) ?? emptyPhaseState(phase);
  const violations: Violation[] = [];
  const overridden: Violation[] = [];
  const hard = (
    code: ViolationCode,
    message: string,
    stepCode: string | null = null,
  ) => violations.push({ code, message, stepCode, overridable: false });

  // Phase-level rules: everything stops here.
  if (!isPhaseApplicable(phase, current, state.options)) {
    hard('NOT_APPLICABLE', MESSAGES.notApplicable(phase.nr));
  } else if (current.status === 'kryer') {
    hard('PHASE_DONE', MESSAGES.phaseDone(phase.nr));
  } else if (phase.section === 'terren' && !gateOpen(template, state)) {
    hard('GATE_CLOSED', template.gateClosedMessage ?? MESSAGES.gateClosed);
  }
  if (violations.length) return { phase: current, violations, overridden };

  // Work on a copy.
  const next: PhaseState = {
    ...current,
    steps: phase.steps.map((s) => ({ ...stepState(current, s.code) })),
    checks: current.checks.map((c) => ({ ...c })),
  };
  const nextStep = (code: string) => next.steps.find((s) => s.code === code)!;
  let applied = false;

  for (const line of lines) {
    const qty = Number.isFinite(line.qtyDelta) ? Number(line.qtyDelta) : 0;
    if (qty <= 0 && !line.checkDone) {
      hard('EMPTY_LINE', MESSAGES.emptyLine, line.stepCode);
      continue;
    }
    if (line.stepCode === null) {
      if (
        !phase.unitQuantityKey ||
        phase.isSequential ||
        phase.progressStepCode
      ) {
        hard(
          'PHASE_LEVEL_NOT_ALLOWED',
          MESSAGES.phaseLevelNotAllowed(phase.nr),
        );
        continue;
      }
      if (qty <= 0) {
        hard('EMPTY_LINE', MESSAGES.emptyLine, null);
        continue;
      }
      next.doneQty = round2(next.doneQty + qty);
      applied = true;
      continue;
    }
    const step = phase.steps.find((s) => s.code === line.stepCode);
    if (!step) {
      hard('UNKNOWN_STEP', MESSAGES.unknownStep(line.stepCode), line.stepCode);
      continue;
    }
    if (!isStepApplicable(phase, step, current, state.options)) {
      hard(
        'STEP_NOT_APPLICABLE',
        MESSAGES.stepNotApplicable(step.code),
        step.code,
      );
      continue;
    }
    if (step.kind === 'check') {
      if (qty > 0) {
        hard('QTY_ON_CHECK', MESSAGES.qtyOnCheck(step.code), step.code);
        continue;
      }
      nextStep(step.code).isDone = true;
      applied = true;
      continue;
    }
    if (line.checkDone && qty <= 0) {
      hard('CHECK_ON_UNIT', MESSAGES.checkOnUnit(step.code), step.code);
      continue;
    }
    const target = nextStep(step.code);
    target.doneQty = round2(target.doneQty + qty);
    applied = true;
  }

  // Caps and order on the resulting totals (§5.3).
  const soft = (
    v: Omit<Violation, 'overridable'>,
    line: LineInput | undefined,
  ) => {
    const violation: Violation = { ...v, overridable: true };
    if (line?.overrideReason && line.overrideReason.trim())
      overridden.push(violation);
    else violations.push(violation);
  };
  const lineFor = (stepCode: string | null) =>
    lines.find(
      (l) => l.stepCode === stepCode && (l.qtyDelta > 0 || l.checkDone),
    );

  if (phase.unitQuantityKey && !phase.isSequential) {
    const target = quantityOf(state.quantities, phase.unitQuantityKey);
    if (
      target > 0 &&
      next.doneQty > target &&
      next.doneQty !== current.doneQty
    ) {
      soft(
        {
          code: 'CAP',
          message: MESSAGES.cap(
            `Faza ${phase.nr}`,
            next.doneQty,
            target,
            phase.unitCode ?? '',
          ),
          stepCode: null,
        },
        lineFor(null),
      );
    }
  }
  const unitSteps = phase.steps.filter((s) => s.kind === 'unit');
  for (const step of unitSteps) {
    const st = nextStep(step.code);
    const before = stepState(current, step.code).doneQty;
    if (st.doneQty === before) continue; // untouched by this report
    const target = quantityOf(state.quantities, step.unitQuantityKey);
    if (target > 0 && st.doneQty > target) {
      soft(
        {
          code: 'CAP',
          message: MESSAGES.cap(
            step.code,
            st.doneQty,
            target,
            step.unitCode ?? '',
          ),
          stepCode: step.code,
        },
        lineFor(step.code),
      );
    }
  }
  if (phase.isSequential) {
    for (let i = 1; i < unitSteps.length; i++) {
      const prev = unitSteps[i - 1];
      const step = unitSteps[i];
      if (!prev || !step) continue;
      const prevDone = nextStep(prev.code).doneQty;
      const done = nextStep(step.code).doneQty;
      const touched =
        done !== stepState(current, step.code).doneQty ||
        prevDone !== stepState(current, prev.code).doneQty;
      if (!touched) continue;
      const prevTarget = quantityOf(state.quantities, prev.unitQuantityKey);
      const target = quantityOf(state.quantities, step.unitQuantityKey);
      // Same unit: ratio 1. pila -> tabela: pila per table (280 / 40 = 7).
      const ratio =
        prev.unitCode === step.unitCode || target <= 0 || prevTarget <= 0
          ? 1
          : prevTarget / target;
      const needed = round2(done * ratio);
      if (needed > prevDone + 1e-9) {
        soft(
          {
            code: 'ORDER',
            message:
              ratio === 1
                ? MESSAGES.order(
                    step.code,
                    done,
                    prev.code,
                    prevDone,
                    step.unitCode ?? '',
                  )
                : MESSAGES.orderRatio(
                    step.code,
                    done,
                    ratio,
                    needed,
                    prev.code,
                    prevDone,
                    prev.unitCode ?? '',
                    step.unitCode ?? '',
                  ),
            stepCode: step.code,
          },
          lineFor(step.code),
        );
      }
    }
  }

  if (applied) {
    if (next.status === 'planifikuar') next.status = 'ne_pune';
    if (!next.actualStart || reportDate < next.actualStart)
      next.actualStart = reportDate;
    if (phase.isSequential || phase.progressStepCode)
      next.doneQty = phaseDoneQty(phase, next);
  }
  return { phase: next, violations, overridden };
}

/** Only the violations that stop a submit (the rest are warnings). */
export const hardViolations = (result: ApplyResult) =>
  result.violations.filter((v) => !v.overridable);

export const warnings = (result: ApplyResult) =>
  result.violations.filter((v) => v.overridable);

// ---------- Closing a phase (§5.5) ----------

/** Why a phase cannot be marked done now (empty = it can). */
export function markDoneBlockers(progress: PhaseProgress): string[] {
  return progress.blockers;
}

// ---------- Harta: tables and trench segments ----------

export interface BlockInput {
  id: string; // "A"
  tables: number;
}

export interface TableState {
  block: string;
  nr: number;
  label: string;
  structureStep: number; // 0–6
  panelsMounted: number;
  clampsChecked: boolean;
}

export interface SegmentState {
  segIndex: number;
  fromM: number;
  toM: number;
  isOpen: boolean;
  layersDone: number; // 0–7
}

export const SEGMENT_LENGTH_M = 50;

export const STRUCTURE_STEPS = 6;
export const TRENCH_LAYERS = 7;

export function tablesFromBlocks(blocks: BlockInput[]): TableState[] {
  const tables: TableState[] = [];
  for (const block of blocks) {
    for (let nr = 1; nr <= Math.max(0, Math.floor(block.tables)); nr++) {
      tables.push({
        block: block.id,
        nr,
        label: `${block.id}${nr}`,
        structureStep: 0,
        panelsMounted: 0,
        clampsChecked: false,
      });
    }
  }
  return tables;
}

export function segmentsFromLength(
  totalM: number,
  segLen = SEGMENT_LENGTH_M,
): SegmentState[] {
  const n = totalM > 0 ? Math.ceil(totalM / segLen) : 0;
  return Array.from({ length: n }, (_, i) => ({
    segIndex: i,
    fromM: i * segLen,
    toM: Math.min(totalM, (i + 1) * segLen),
    isOpen: false,
    layersDone: 0,
  }));
}

/** The totals the Harta is filled from (after the lines were applied). */
export interface HartaTotals {
  /** F3.1 piles driven. */
  pilesDone: number;
  /** F3.2 … F3.6 tables done, in step order (index 0 = F3.2). */
  structureDone: number[];
  pilesPerTable: number;
  /** F4 panels mounted (phase level) and F4.1 tables with clamps tested. */
  panelsDone: number;
  panelsPerTable: number;
  clampsDone: number;
  /** F6 metres open (phase level) and F7.1 … F7.7 metres per layer. */
  trenchOpenM: number;
  layersM: number[];
}

/** A line that named its table or segment: applied before the auto fill. */
export interface ExplicitHartaLine {
  stepCode: string | null;
  phaseCode: string;
  qtyDelta: number;
  tableLabel?: string | null;
  segmentIndex?: number | null;
}

const byOrder = (a: TableState, b: TableState) =>
  a.block === b.block ? a.nr - b.nr : a.block < b.block ? -1 : 1;

/**
 * Updates the tables from the totals. Lines that named a table are applied
 * first (B7 gets its beams); what the totals still ask for is given to the
 * next tables in order ("shpërndahet automatikisht në tabelat e radhës").
 * Tables already further along are never pulled back.
 */
export function syncTables(
  tablesIn: TableState[],
  totals: HartaTotals,
  explicit: ExplicitHartaLine[] = [],
): TableState[] {
  const tables = tablesIn.map((t) => ({ ...t })).sort(byOrder);
  const find = (label: string | null | undefined) =>
    label ? tables.find((t) => t.label === label) : undefined;
  const ppt = totals.panelsPerTable > 0 ? totals.panelsPerTable : 0;

  for (const line of explicit) {
    const table = find(line.tableLabel);
    if (!table) continue;
    if (line.phaseCode === 'F3' && line.stepCode) {
      const k = Number(line.stepCode.split('.')[1]);
      if (k >= 1 && k <= STRUCTURE_STEPS)
        table.structureStep = Math.max(table.structureStep, k);
    } else if (line.phaseCode === 'F4' && line.stepCode === null) {
      table.panelsMounted =
        ppt > 0
          ? Math.min(ppt, table.panelsMounted + line.qtyDelta)
          : table.panelsMounted + line.qtyDelta;
    } else if (line.phaseCode === 'F4' && line.stepCode === 'F4.1') {
      table.clampsChecked = true;
    }
  }

  // Structure: how many tables should be at least at step k.
  const counts: number[] = [];
  counts[1] =
    totals.pilesPerTable > 0
      ? Math.floor(totals.pilesDone / totals.pilesPerTable + 1e-9)
      : 0;
  for (let k = 2; k <= STRUCTURE_STEPS; k++) {
    counts[k] = Math.floor((totals.structureDone[k - 2] ?? 0) + 1e-9);
  }
  for (let k = 1; k <= STRUCTURE_STEPS; k++) {
    let have = tables.filter((t) => t.structureStep >= k).length;
    for (const t of tables) {
      if (have >= (counts[k] ?? 0)) break;
      if (t.structureStep === k - 1) {
        t.structureStep = k;
        have += 1;
      }
    }
  }

  // Panels: fill tables in order, construction-ready tables (purlins on) first.
  if (ppt > 0) {
    let left =
      totals.panelsDone - tables.reduce((n, t) => n + t.panelsMounted, 0);
    const candidates = [
      ...tables.filter((t) => t.structureStep >= 3),
      ...tables.filter((t) => t.structureStep < 3),
    ];
    for (const t of candidates) {
      if (left <= 0) break;
      const room = ppt - t.panelsMounted;
      if (room <= 0) continue;
      const put = Math.min(room, left);
      t.panelsMounted = round2(t.panelsMounted + put);
      left = round2(left - put);
    }
  }

  // Clamps: tables with all panels first.
  let clamps = tables.filter((t) => t.clampsChecked).length;
  const clampCandidates = [
    ...tables.filter((t) => ppt > 0 && t.panelsMounted >= ppt),
    ...tables.filter((t) => !(ppt > 0 && t.panelsMounted >= ppt)),
  ];
  for (const t of clampCandidates) {
    if (clamps >= Math.floor(totals.clampsDone + 1e-9)) break;
    if (!t.clampsChecked) {
      t.clampsChecked = true;
      clamps += 1;
    }
  }
  return tables;
}

/**
 * Updates the trench segments: F6 opens the segments the metres cover,
 * F7 counts the layers fully laid on each segment (a segment is covered
 * only when all 7 layers reach its end). Named segments are applied first.
 */
export function syncSegments(
  segmentsIn: SegmentState[],
  totals: Pick<HartaTotals, 'trenchOpenM' | 'layersM'>,
  explicit: ExplicitHartaLine[] = [],
): SegmentState[] {
  const segments = segmentsIn
    .map((s) => ({ ...s }))
    .sort((a, b) => a.segIndex - b.segIndex);
  for (const line of explicit) {
    const seg = segments.find((s) => s.segIndex === line.segmentIndex);
    if (!seg) continue;
    if (line.phaseCode === 'F6') seg.isOpen = true;
    if (line.phaseCode === 'F7' && line.stepCode) {
      const layer = Number(line.stepCode.split('.')[1]);
      if (layer >= 1 && layer <= TRENCH_LAYERS)
        seg.layersDone = Math.max(seg.layersDone, layer);
    }
  }
  for (const seg of segments) {
    if (totals.trenchOpenM >= seg.toM - 1e-9) seg.isOpen = true;
    let layers = 0;
    for (let l = 0; l < TRENCH_LAYERS; l++) {
      if ((totals.layersM[l] ?? 0) >= seg.toM - 1e-9) layers = l + 1;
      else break;
    }
    seg.layersDone = Math.max(seg.layersDone, layers);
    if (seg.layersDone > 0) seg.isOpen = true;
  }
  return segments;
}

/** The totals for syncTables / syncSegments, read off the project state. */
export function hartaTotals(
  template: EngineTemplate,
  state: ProjectState,
): HartaTotals {
  const qty = state.quantities;
  const stepDone = (phaseCode: string, stepCode: string) => {
    const st = findPhaseState(state, phaseCode);
    return st ? stepState(st, stepCode).doneQty : 0;
  };
  const f3 = findPhase(template, 'F3');
  const f3Steps = (f3?.steps ?? [])
    .filter((s) => s.kind === 'unit')
    .map((s) => s.code);
  const f7 = findPhase(template, 'F7');
  const f7Steps = (f7?.steps ?? [])
    .filter((s) => s.kind === 'unit')
    .map((s) => s.code);
  return {
    pilesDone: stepDone('F3', f3Steps[0] ?? 'F3.1'),
    structureDone: f3Steps.slice(1).map((code) => stepDone('F3', code)),
    pilesPerTable: pilesPerTable(qty),
    panelsDone: findPhaseState(state, 'F4')?.doneQty ?? 0,
    panelsPerTable: panelsPerTable(qty),
    clampsDone: stepDone('F4', 'F4.1'),
    trenchOpenM: findPhaseState(state, 'F6')?.doneQty ?? 0,
    layersM: f7Steps.map((code) => stepDone('F7', code)),
  };
}

// ---------- Photos ----------

/**
 * Minimum photos a field report needs: 3 in the ground trench phase (8.7),
 * else 1. Phase codes repeat across templates, so a roof template says who
 * it is (`templateCode`): there F7 is the commissioning, 1 photo.
 */
export const minPhotosFor = (phaseCode: string, templateCode?: string) =>
  phaseCode === 'F7' && (!templateCode || templateCode === 'toke-v1') ? 3 : 1;

/* ---------- Raporti v2: the work in a few words ---------- */

/** One counted line, as the short summaries read it. */
export interface WorkLine {
  qty: number;
  /** The unit word: "inverterë", "pila", "m". */
  unit: string | null;
  /** The sub-phase title ("Lidhjet e kabllove AC në inverterë"). */
  title: string | null;
  /** The sub-phase nr ("8.10.1"), used only when two lines would read alike. */
  nr: string | null;
  /** Said as it is (a ✓ step, a roof line with its field or strings). */
  fixed?: string | null;
}

/**
 * The short word that tells sibling sub-phases apart: "AC" in "Lidhjet e
 * kabllove AC në inverterë", "DC" in "Shtrirja e kabllove DC me gypa".
 * Only an all-capitals word of 2–4 letters counts.
 */
export function stepTag(title: string | null | undefined): string | null {
  if (!title) return null;
  const word = title.split(/[\s,()/]+/).find((w) => /^[A-ZÇË]{2,4}$/.test(w));
  return word ?? null;
}

/**
 * The work of a report in short phrases (canvas p. 1, 4, 7):
 * "+3 AC · +3 DC inverterë", "+28 pila", "+4 tabela". Lines in a row on the
 * same unit share it; two lines that would read alike keep their nr.
 */
export function workPhrases(lines: WorkLine[]): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const first = lines[i]!;
    if (first.fixed) {
      out.push(first.fixed);
      i += 1;
      continue;
    }
    let j = i + 1;
    while (
      j < lines.length &&
      !lines[j]!.fixed &&
      lines[j]!.unit === first.unit
    ) {
      j += 1;
    }
    const group = lines.slice(i, j);
    const unit = first.unit ? ` ${first.unit}` : '';
    const tags = group.map((l) => stepTag(l.title));
    const tagged = tags.every(Boolean) && new Set(tags).size === tags.length;
    if (tagged && first.unit === 'm') {
      // metres read before the word: "+37,5 m AC · +20 m DC"
      out.push(
        group.map((l, k) => `+${fmtQty(l.qty)} m ${tags[k]}`).join(' · '),
      );
    } else if (tagged) {
      out.push(
        group.map((l, k) => `+${fmtQty(l.qty)} ${tags[k]}`).join(' · ') + unit,
      );
    } else if (group.length === 1) {
      out.push(`+${fmtQty(first.qty)}${unit}`);
    } else {
      for (const l of group) {
        out.push(`+${fmtQty(l.qty)}${unit}${l.nr ? ` (${l.nr})` : ''}`);
      }
    }
    i = j;
  }
  return out;
}

/** The parts of a report line the short summary needs (ReportLineView). */
export interface WorkLineSource {
  label: string;
  stepTitle: string | null;
  unitCode: string | null;
  qtyDelta: number;
  tableLabel?: string | null;
  segmentIndex?: number | null;
  fieldLabel?: string | null;
  stringLabels?: string[];
  vocLabels?: string[];
}

/** A report's lines in short phrases: "+3 AC · +3 DC inverterë". */
export function reportWorkPhrases(lines: WorkLineSource[]): string[] {
  return workPhrases(
    lines.map((l) => {
      const placed =
        !!l.tableLabel ||
        (l.segmentIndex !== null && l.segmentIndex !== undefined) ||
        !!l.fieldLabel ||
        !!l.stringLabels?.length ||
        !!l.vocLabels?.length;
      return {
        qty: l.qtyDelta,
        unit: l.unitCode,
        title: l.stepTitle,
        nr: /· (\d+(?:\.\d+)+)/.exec(l.label)?.[1] ?? null,
        fixed: placed || !l.label.startsWith('+') ? l.label : null,
      };
    }),
  );
}
