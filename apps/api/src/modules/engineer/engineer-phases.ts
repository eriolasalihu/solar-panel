import {
  ChecklistState,
  DealOutcome,
  ProjectEventKind,
  ProjectStage,
} from '@prisma/client';
import { OFFER_STEP, STAGE_BY_KEY } from '../../common/phases';

// The engineer's 7 phases (the client's PDF, p.6), worked out from the 5
// stages of the Projects workspace and their steps: Project.stage stays the
// only truth. Two stages hold two engineer phases each: Oferta & kontrata
// (DESIGN until a calculation is saved, then OFFER) and Kyçja & dorëzimi
// (GRID until 5.1 Kyçja me KEDS is done, then HANDOVER).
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

/**
 * Where "advance" takes a project: the next stage. null: the phase moves
 * on by itself (DESIGN with a saved calculation, GRID with 5.1 done,
 * HANDOVER is finished with 5.3 Dorëzimi).
 */
export const NEXT_STAGE: Record<EngineerPhase, ProjectStage | null> = {
  VISIT: ProjectStage.OFFER, // → DESIGN
  DESIGN: null,
  OFFER: ProjectStage.MATERIAL,
  STOCK: ProjectStage.INSTALLATION,
  INSTALL: ProjectStage.HANDOVER, // → GRID
  GRID: null,
  HANDOVER: null,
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
  code: string | null;
  label: string;
  position: number;
  state: ChecklistState;
}

/** A step of the project by its code ("2.1"). */
const step = <T extends ChecklistLine>(items: T[], code: string) =>
  items.find((i) => i.code === code);

/** 2.1 Oferta: under way once a calculation is saved (design done). */
export const offerStep = <T extends ChecklistLine>(items: T[]) =>
  step(items, OFFER_STEP);

/** 5.1 Kyçja me KEDS. */
const GRID_STEP = '5.1';
/** 5.4 Garancia: months later; never blocks the handover. */
const WARRANTY_STEP = '5.4';

const isOpen = (line?: ChecklistLine) =>
  line !== undefined && line.state === ChecklistState.TODO;

/** Stage (+ its steps) -> the engineer's phase. */
export function engineerPhase(
  stage: ProjectStage,
  items: ChecklistLine[],
): EngineerPhase {
  switch (stage) {
    case ProjectStage.REQUEST:
      return EngineerPhase.VISIT;
    case ProjectStage.OFFER:
      return isOpen(offerStep(items))
        ? EngineerPhase.DESIGN
        : EngineerPhase.OFFER;
    case ProjectStage.MATERIAL:
      return EngineerPhase.STOCK;
    case ProjectStage.INSTALLATION:
      return EngineerPhase.INSTALL;
    case ProjectStage.HANDOVER: {
      const grid = step(items, GRID_STEP);
      return grid && grid.state !== ChecklistState.DONE
        ? EngineerPhase.GRID
        : EngineerPhase.HANDOVER;
    }
  }
}

/**
 * The current phase's checklist, by position: the stage's lines, except
 * that DESIGN is just 2.1, GRID just 5.1, and HANDOVER the rest of the stage
 * without 5.4 Garancia (it comes months later).
 */
export function phaseTasks<T extends ChecklistLine>(
  phase: EngineerPhase,
  stage: ProjectStage,
  items: T[],
): T[] {
  return items
    .filter((i) => {
      if (i.stage !== stage) return false;
      if (phase === EngineerPhase.DESIGN) return i.code === OFFER_STEP;
      if (phase === EngineerPhase.GRID) return i.code === GRID_STEP;
      if (phase === EngineerPhase.HANDOVER) {
        return i.code !== GRID_STEP && i.code !== WARRANTY_STEP;
      }
      return true;
    })
    .sort((a, b) => a.position - b.position || a.id - b.id);
}

/** Won (handed over, 5.3) or lost. */
export const isFinished = (outcome: DealOutcome) =>
  outcome !== DealOutcome.OPEN;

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
