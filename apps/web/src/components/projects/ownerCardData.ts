import {
  ChecklistState,
  ProjectStage,
  ProjectStatus,
  type IChecklistItem,
  type IProjectDetail,
} from '@/interfaces';

// The owner's project card (Kartela), worked out from the project record
// alone: how far it is, its five phases, the next action and the two key
// figures. Kept free of React so every rule is tested
// (ownerCardData.test.ts).

/** The five stages, in order. */
export const STAGE_ORDER: ProjectStage[] = [
  ProjectStage.REQUEST,
  ProjectStage.OFFER,
  ProjectStage.MATERIAL,
  ProjectStage.INSTALLATION,
  ProjectStage.HANDOVER,
];

const STAGE_NAMES: Record<ProjectStage, string> = {
  [ProjectStage.REQUEST]: 'Kërkesa & vizita',
  [ProjectStage.OFFER]: 'Oferta & kontrata',
  [ProjectStage.MATERIAL]: 'Materiali',
  [ProjectStage.INSTALLATION]: 'Instalimi',
  [ProjectStage.HANDOVER]: 'Kyçja & dorëzimi',
};

export const stageName = (stage: ProjectStage) => STAGE_NAMES[stage];

// Albanian numbers: "437.780", "668,16".
const formatters = new Map<number, Intl.NumberFormat>();
export const formatAl = (value: number, decimals = 0) => {
  let f = formatters.get(decimals);
  if (!f) {
    f = new Intl.NumberFormat('de-DE', { maximumFractionDigits: decimals });
    formatters.set(decimals, f);
  }
  return f.format(value);
};

const roundTo = (value: number, decimals: number) => {
  const k = 10 ** decimals;
  return Math.round(value * k) / k;
};

// ---------- A. With an effort plan (planned person-hours per phase) ----------

/** One phase's approved planned person-hours. */
export type EffortPlanRow = { stage: ProjectStage; plannedPersonHours: number };

export type WeightedResult =
  | {
      ok: true;
      /** 0–100, one decimal; at most 99.9 until every phase is done. */
      overall: number;
      weights: Record<ProjectStage, number>;
      points: Record<ProjectStage, number>;
      hours: Record<ProjectStage, number>;
    }
  | { ok: false };

/**
 * weight = hours / all hours; points = weight × phase percent; the total
 * is rounded to one decimal only at the end. A plan that misses or
 * repeats a phase, a non-positive or non-finite hour, or a percent that
 * is unknown, non-finite or outside 0–100 makes the result invalid: no
 * other method is put in its place.
 */
export function weightedProgress(
  plan: EffortPlanRow[],
  percents: Record<ProjectStage, number | null>,
): WeightedResult {
  if (plan.length !== STAGE_ORDER.length) return { ok: false };
  const hours = {} as Record<ProjectStage, number>;
  for (const row of plan) {
    if (!STAGE_ORDER.includes(row.stage) || row.stage in hours) {
      return { ok: false };
    }
    const h = row.plannedPersonHours;
    if (!Number.isFinite(h) || h <= 0) return { ok: false };
    hours[row.stage] = h;
  }
  for (const stage of STAGE_ORDER) {
    const pct = percents[stage];
    if (pct === null || !Number.isFinite(pct) || pct < 0 || pct > 100) {
      return { ok: false };
    }
  }
  const total = STAGE_ORDER.reduce((sum, s) => sum + hours[s], 0);
  const weights = {} as Record<ProjectStage, number>;
  const points = {} as Record<ProjectStage, number>;
  let sum = 0;
  for (const stage of STAGE_ORDER) {
    weights[stage] = hours[stage] / total;
    points[stage] = weights[stage] * (percents[stage] as number);
    sum += points[stage];
  }
  const allDone = STAGE_ORDER.every((s) => percents[s] === 100);
  const overall = allDone ? 100 : Math.min(99.9, roundTo(sum, 1));
  return { ok: true, overall, weights, points, hours };
}

// ---------- B. Without a plan: the recorded checklist items ----------

export type ChecklistCount = {
  done: number;
  total: number;
  /** Whole percent, at most 99 until every item is done; null: no items. */
  percent: number | null;
};

const countPercent = (done: number, total: number): ChecklistCount => {
  if (total === 0) return { done, total, percent: null };
  const pct = Math.round((100 * done) / total);
  return { done, total, percent: done < total ? Math.min(99, pct) : 100 };
};

/** Only DONE counts; a partly done item stays an open item. */
const countItems = (items: IChecklistItem[]) =>
  countPercent(
    items.filter((i) => i.state === ChecklistState.DONE).length,
    items.length,
  );

export function checklistProgress(
  checklist: Partial<Record<ProjectStage, IChecklistItem[]>>,
) {
  const phases = {} as Record<ProjectStage, ChecklistCount>;
  let done = 0;
  let total = 0;
  for (const stage of STAGE_ORDER) {
    const c = countItems(checklist[stage] ?? []);
    phases[stage] = c;
    done += c.done;
    total += c.total;
  }
  return { overall: countPercent(done, total), phases };
}

// ---------- The progress the card shows ----------

export type ProgressMethod = 'plan' | 'checklist' | 'invalid-plan';

export interface PhaseProgress {
  stage: ProjectStage;
  number: number;
  name: string;
  /** 0–100 or null (unknown: "—"). */
  percent: number | null;
  done: number;
  total: number;
  /** Only with a valid plan. */
  weight: number | null;
  points: number | null;
  plannedHours: number | null;
}

export interface OwnerProgress {
  method: ProgressMethod;
  /** 0–100 or null (unknown: "—"). */
  overall: number | null;
  /** "60,6%", "48%" or "—". */
  overallText: string;
  /** Phases at exactly 100%. */
  complete: number;
  phases: PhaseProgress[];
  /** For the ring's accessible name and tooltip. */
  basis: string;
}

export const percentText = (value: number | null, decimals = 0) =>
  value === null ? '—' : `${formatAl(value, decimals)}%`;

/**
 * Plan A when an effort plan is given (and valid), else B. Changing what
 * the card shows never moves or finishes the project.
 */
export function ownerProgress(
  project: Pick<IProjectDetail, 'checklist'>,
  plan: EffortPlanRow[] | null = null,
  /** Measured phase percents for plan A; by default the checklists'. */
  measured?: Record<ProjectStage, number | null>,
): OwnerProgress {
  const list = checklistProgress(project.checklist);
  const phasePercents =
    measured ??
    (Object.fromEntries(
      STAGE_ORDER.map((s) => [s, list.phases[s].percent]),
    ) as Record<ProjectStage, number | null>);

  const base = (stage: ProjectStage, i: number): PhaseProgress => ({
    stage,
    number: i + 1,
    name: STAGE_NAMES[stage],
    percent: phasePercents[stage],
    done: list.phases[stage].done,
    total: list.phases[stage].total,
    weight: null,
    points: null,
    plannedHours: null,
  });

  if (plan) {
    const result = weightedProgress(plan, phasePercents);
    if (!result.ok) {
      return {
        method: 'invalid-plan',
        overall: null,
        overallText: '—',
        complete: 0,
        phases: STAGE_ORDER.map((s, i) => ({ ...base(s, i), percent: null })),
        basis: 'Plani i orëve nuk është i plotë',
      };
    }
    const phases = STAGE_ORDER.map((s, i) => ({
      ...base(s, i),
      weight: result.weights[s],
      points: result.points[s],
      plannedHours: result.hours[s],
    }));
    return {
      method: 'plan',
      overall: result.overall,
      overallText: percentText(result.overall, 1),
      complete: phases.filter((p) => p.percent === 100).length,
      phases,
      basis: 'Sipas orëve të planifikuara për secilën fazë',
    };
  }

  const phases = STAGE_ORDER.map(base);
  return {
    method: 'checklist',
    overall: list.overall.percent,
    overallText: percentText(list.overall.percent),
    complete: phases.filter((p) => p.percent === 100).length,
    phases,
    basis: `Sipas hapave të listës: ${list.overall.done} nga ${list.overall.total} të kryer`,
  };
}

// ---------- The phase cards ----------

export type PhaseTone = 'done' | 'current' | 'future' | 'earlier';

/** The rules in order: 100% first, then where the phase sits. */
export function phaseLook(
  index: number,
  currentIndex: number,
  percent: number | null,
): { tone: PhaseTone; label: string } {
  if (percent === 100) return { tone: 'done', label: 'Përfunduar' };
  if (index === currentIndex) return { tone: 'current', label: 'Në punë' };
  if (index > currentIndex) return { tone: 'future', label: 'Në vijim' };
  return { tone: 'earlier', label: 'E paplotë' };
}

export const stageIndex = (stage: ProjectStage) => STAGE_ORDER.indexOf(stage);

// ---------- «Hapi i radhës» ----------

export type PillTone = 'late' | 'ok' | 'wait' | 'neutral' | 'done';

const STATUS_PILL: Record<ProjectStatus, { text: string; tone: PillTone }> = {
  [ProjectStatus.LATE]: { text: 'Me vonesë', tone: 'late' },
  [ProjectStatus.WAITING]: { text: 'Në pritje', tone: 'wait' },
  [ProjectStatus.ON_TIME]: { text: 'Në kohë', tone: 'ok' },
  [ProjectStatus.NEW]: { text: 'E re', tone: 'neutral' },
  [ProjectStatus.DONE]: { text: 'Përfunduar', tone: 'done' },
};

export function statusPill(
  project: Pick<IProjectDetail, 'daysLate' | 'status'>,
): { text: string; tone: PillTone } {
  if (project.daysLate > 0) {
    return { text: `${project.daysLate} ditë vonesë`, tone: 'late' };
  }
  return STATUS_PILL[project.status];
}

export function nextAction(
  project: Pick<IProjectDetail, 'nextStep' | 'checklistProgress'>,
): {
  text: string;
  known: boolean;
  steps: { done: number; total: number } | null;
} {
  const { done, total } = project.checklistProgress;
  const steps = total > 0 ? { done, total } : null;
  const step = project.nextStep?.trim();
  if (step) return { text: step, known: true, steps };
  if (total > 0 && done === total) {
    return { text: 'Lista e plotësuar', known: false, steps };
  }
  return { text: 'Pa hap të caktuar', known: false, steps };
}

export const warningsLabel = (count: number) =>
  count === 1 ? '1 paralajmërim' : `${count} paralajmërime`;

// ---------- The two figures ----------

export const powerText = (capacityKw: number | null) =>
  capacityKw === null ? 'E pacaktuar' : `${formatAl(capacityKw, 2)} kWp`;

export const valueText = (valueEur: number | null, stage: ProjectStage) => {
  if (valueEur !== null) return `${formatAl(valueEur, 2)} €`;
  return stage === ProjectStage.REQUEST ? 'Ende pa ofertë' : 'E pacaktuar';
};

// ---------- An opened phase ----------

export const ITEM_STATE_LABEL: Record<ChecklistState, string> = {
  [ChecklistState.DONE]: 'Përfunduar',
  [ChecklistState.PARTIAL]: 'Pjesërisht',
  [ChecklistState.TODO]: 'Pa përfunduar',
};

/** The plan's three lines of an opened phase, only with a valid plan. */
export function phasePlanLines(phase: PhaseProgress): string[] | null {
  if (
    phase.plannedHours === null ||
    phase.weight === null ||
    phase.points === null
  ) {
    return null;
  }
  return [
    `${formatAl(phase.plannedHours)} orë të planifikuara`,
    `Pesha në projekt ${formatAl(roundTo(phase.weight * 100, 1), 1)}%`,
    `Kontributi ${formatAl(roundTo(phase.points, 1), 1)} pikë përqindjeje`,
  ];
}
