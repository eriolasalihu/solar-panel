import {
  ChecklistState,
  DealOutcome,
  ProjectEventKind,
  ProjectStage,
} from '@prisma/client';
import { CALCULATION_ITEM_LABEL, STAGE_BY_KEY } from '../../common/phases';

// The engineer's 7 phases (the client's PDF, p.6), worked out from the 9
// stages of the Projects workspace: Project.stage stays the only truth.
// Pure functions over rows already loaded, like project-insights.ts.

export const EngineerPhase = {
  VISIT: 'VISIT',
  DESIGN: 'DESIGN',
  OFFER: 'OFFER',
  STOCK: 'STOCK',
  INSTALL: 'INSTALL',
  GRID: 'GRID',
  HANDOVER: 'HANDOVER',
} as const;
export type EngineerPhase = (typeof EngineerPhase)[keyof typeof EngineerPhase];

export const ENGINEER_PHASE_ORDER: EngineerPhase[] = [
  'VISIT',
  'DESIGN',
  'OFFER',
  'STOCK',
  'INSTALL',
  'GRID',
  'HANDOVER',
];

export const ENGINEER_PHASE_LABELS: Record<EngineerPhase, string> = {
  VISIT: 'Vizita',
  DESIGN: 'Projekti',
  OFFER: 'Oferta',
  STOCK: 'Stoku',
  INSTALL: 'Instalimi',
  GRID: 'Kyçja (KEDS)',
  HANDOVER: 'Dorëzimi',
};

/** Where "advance" takes a project: the first stage of the next phase. */
export const NEXT_STAGE: Record<EngineerPhase, ProjectStage | null> = {
  VISIT: ProjectStage.OFFER, // → DESIGN
  DESIGN: null, // only a saved calculation moves it on
  OFFER: ProjectStage.MATERIAL,
  STOCK: ProjectStage.INSTALLATION,
  INSTALL: ProjectStage.GRID,
  GRID: ProjectStage.HANDOVER,
  HANDOVER: ProjectStage.WARRANTY, // finished
};

export const EngineerProjectStatus = {
  ON_SITE: 'ON_SITE',
  OFFER: 'OFFER',
  LATE: 'LATE',
  VISIT_TODAY: 'VISIT_TODAY',
  ON_TRACK: 'ON_TRACK',
  DONE: 'DONE',
} as const;
export type EngineerProjectStatus =
  (typeof EngineerProjectStatus)[keyof typeof EngineerProjectStatus];

export interface ChecklistLine {
  id: number;
  stage: ProjectStage;
  label: string;
  position: number;
  state: ChecklistState;
}

/**
 * The OFFER stage's "Kalkulimi i sistemit" line: by its label, else the
 * OFFER stage's first line (if someone renamed it).
 */
export function calculationItem<T extends ChecklistLine>(items: T[]) {
  const offer = items
    .filter((i) => i.stage === ProjectStage.OFFER)
    .sort((a, b) => a.position - b.position || a.id - b.id);
  return offer.find((i) => i.label === CALCULATION_ITEM_LABEL) ?? offer[0];
}

/** Stage (+ whether the calculation is done) -> the engineer's phase. */
export function engineerPhase(
  stage: ProjectStage,
  items: ChecklistLine[],
): EngineerPhase {
  switch (stage) {
    case ProjectStage.REQUEST:
    case ProjectStage.VISIT:
      return EngineerPhase.VISIT;
    case ProjectStage.OFFER: {
      const calc = calculationItem(items);
      return calc && calc.state !== ChecklistState.DONE
        ? EngineerPhase.DESIGN
        : EngineerPhase.OFFER;
    }
    case ProjectStage.CONTRACT:
      return EngineerPhase.OFFER;
    case ProjectStage.MATERIAL:
      return EngineerPhase.STOCK;
    case ProjectStage.INSTALLATION:
      return EngineerPhase.INSTALL;
    case ProjectStage.GRID:
      return EngineerPhase.GRID;
    case ProjectStage.HANDOVER:
    case ProjectStage.WARRANTY:
      return EngineerPhase.HANDOVER;
  }
}

const PHASE_STAGES: Record<EngineerPhase, ProjectStage[]> = {
  VISIT: [ProjectStage.REQUEST, ProjectStage.VISIT],
  DESIGN: [ProjectStage.OFFER],
  OFFER: [ProjectStage.OFFER, ProjectStage.CONTRACT],
  STOCK: [ProjectStage.MATERIAL],
  INSTALL: [ProjectStage.INSTALLATION],
  GRID: [ProjectStage.GRID],
  HANDOVER: [ProjectStage.HANDOVER, ProjectStage.WARRANTY],
};

/**
 * The current phase's checklist, by stage then position. DESIGN is just
 * the calculation line, OFFER the rest of OFFER plus CONTRACT. HANDOVER
 * leaves out the warranty's lines until the project is in warranty (they
 * come months later and must not block the handover).
 */
export function phaseTasks<T extends ChecklistLine>(
  phase: EngineerPhase,
  stage: ProjectStage,
  items: T[],
): T[] {
  const calc = calculationItem(items);
  let stages = PHASE_STAGES[phase];
  if (phase === EngineerPhase.HANDOVER && stage !== ProjectStage.WARRANTY) {
    stages = [ProjectStage.HANDOVER];
  }
  return items
    .filter((i) => {
      if (!stages.includes(i.stage)) return false;
      if (phase === EngineerPhase.DESIGN) return i.id === calc?.id;
      if (phase === EngineerPhase.OFFER) return i.id !== calc?.id;
      return true;
    })
    .sort(
      (a, b) =>
        STAGE_BY_KEY[a.stage].number - STAGE_BY_KEY[b.stage].number ||
        a.position - b.position ||
        a.id - b.id,
    );
}

export const isFinished = (stage: ProjectStage, outcome: DealOutcome) =>
  stage === ProjectStage.WARRANTY || outcome !== DealOutcome.OPEN;

const ON_SITE_KINDS: ProjectEventKind[] = [
  ProjectEventKind.INSTALL,
  ProjectEventKind.VISIT,
  ProjectEventKind.DELIVERY,
];

export interface StatusInput {
  finished: boolean;
  phase: EngineerPhase;
  stage: ProjectStage;
  stageDueAt: string | null; // yyyy-MM-dd
  /** Kinds of the project's events today. */
  todayKinds: ProjectEventKind[];
  /** The oldest open EXTERNAL dependency's "waiting for". */
  externalWait: string | null;
}

/** Checked in this order: DONE, LATE, VISIT_TODAY, ON_SITE, OFFER, ON_TRACK. */
export function engineerStatus(
  p: StatusInput,
  today: string,
): { status: EngineerProjectStatus; lateReason: string | null } {
  const status = (s: EngineerProjectStatus) => ({
    status: s,
    lateReason: null,
  });
  if (p.finished) return status(EngineerProjectStatus.DONE);
  if (p.stageDueAt && p.stageDueAt < today) {
    return {
      status: EngineerProjectStatus.LATE,
      lateReason: p.externalWait ?? STAGE_BY_KEY[p.stage].label,
    };
  }
  if (p.phase === EngineerPhase.VISIT && p.todayKinds.length > 0) {
    return status(EngineerProjectStatus.VISIT_TODAY);
  }
  if (
    p.todayKinds.some((k) => ON_SITE_KINDS.includes(k)) ||
    p.phase === EngineerPhase.INSTALL
  ) {
    return status(EngineerProjectStatus.ON_SITE);
  }
  if (p.phase === EngineerPhase.DESIGN || p.phase === EngineerPhase.OFFER) {
    return status(EngineerProjectStatus.OFFER);
  }
  return status(EngineerProjectStatus.ON_TRACK);
}

// ---------- Agenda ----------

export const AgendaKind = {
  VISIT: 'VISIT',
  WORK: 'WORK',
  OFFER: 'OFFER',
  DEADLINE: 'DEADLINE',
} as const;
export type AgendaKind = (typeof AgendaKind)[keyof typeof AgendaKind];

export const AGENDA_KIND: Record<ProjectEventKind, AgendaKind> = {
  VISIT: AgendaKind.VISIT,
  INSTALL: AgendaKind.WORK,
  DELIVERY: AgendaKind.WORK,
  OFFER: AgendaKind.OFFER,
  DOCUMENTS: AgendaKind.WORK,
  CALL: AgendaKind.WORK,
  MEETING: AgendaKind.WORK,
  OTHER: AgendaKind.WORK,
};

/** "Vizitë – Klienti A": the first word of an agenda row. */
export const EVENT_KIND_WORD: Record<ProjectEventKind, string> = {
  VISIT: 'Vizitë',
  INSTALL: 'Instalim',
  DELIVERY: 'Dorëzim',
  OFFER: 'Ofertë',
  DOCUMENTS: 'Dokumente',
  CALL: 'Thirrje',
  MEETING: 'Takim',
  OTHER: 'Punë',
};

export const DEADLINE_WORD = 'Afati';
