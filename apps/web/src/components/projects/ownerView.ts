import type { ProjectStage } from '@/interfaces';

// What the owner's project page shows, as one small state: the shell
// (the compact card or the expanded overview), an open detail view, and
// a phase opened for inspection. Pure, so the four buttons, the phases
// and a change of project are tested (ownerView.test.ts). The page keys
// it by the project's id, so another project starts fresh.

export type OwnerShell = 'card' | 'overview';

/** The three sections of the bottom strip. */
export type OwnerNavSection = 'documents' | 'money' | 'issues';

/**
 * A detail view in place of the shell's main content: the strip's three,
 * plus the full screens the overview's cards open (no button of their own).
 */
export type OwnerSection =
  OwnerNavSection | 'material' | 'transport' | 'history' | 'fazat' | 'field';

export interface OwnerViewState {
  shell: OwnerShell;
  section: OwnerSection | null;
  /** Inspected only: never the project's real stage. */
  phase: ProjectStage | null;
}

export type OwnerViewAction =
  | { type: 'summary' }
  | { type: 'card' }
  | { type: 'section'; section: OwnerSection }
  | { type: 'closeSection' }
  | { type: 'phase'; stage: ProjectStage }
  | { type: 'closePhase' };

// `?pamja=` words a link may carry.
const PARAM_SECTIONS: Record<string, OwnerNavSection> = {
  dokumentet: 'documents',
  parate: 'money',
  problemet: 'issues',
};

/**
 * The first view: the compact card, or what a link asks for. A word the
 * page no longer knows (the removed «Leja & kyçja» section, say) opens
 * the same project's summary.
 */
export function initialView(param: string | null): OwnerViewState {
  const word = param?.trim().toLowerCase() ?? '';
  if (!word || word === 'kartela') {
    return { shell: 'card', section: null, phase: null };
  }
  return {
    shell: 'overview',
    section: PARAM_SECTIONS[word] ?? null,
    phase: null,
  };
}

export function ownerViewReducer(
  state: OwnerViewState,
  action: OwnerViewAction,
): OwnerViewState {
  switch (action.type) {
    // «Përmbledhja»: always the expanded overview, nothing else open.
    case 'summary':
      return { shell: 'overview', section: null, phase: null };
    // «Kartela»: back to the compact card.
    case 'card':
      return { shell: 'card', section: null, phase: null };
    // A detail view keeps the shell. On the card it also keeps the chosen
    // phase marked, so closing the section goes back to that phase.
    case 'section':
      return { ...state, section: action.section };
    // «Kthehu te përmbledhja»: the shell (and phase) it was opened from.
    case 'closeSection':
      return { ...state, section: null };
    // A phase opens only on the card; it never advances the project.
    case 'phase':
      return { shell: 'card', section: null, phase: action.stage };
    case 'closePhase':
      return { ...state, phase: null };
    default:
      return state;
  }
}

/**
 * Which strip button is highlighted: an open section's, else «Hapat»
 * while a phase is open, else «Përmbledhja».
 */
export function activeNav(state: OwnerViewState): string {
  if (state.section !== null) return state.section;
  return state.phase !== null ? 'steps' : 'summary';
}
