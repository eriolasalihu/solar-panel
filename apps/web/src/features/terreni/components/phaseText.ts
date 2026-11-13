import type { ChipTone } from './ui';
import { formatDay, formatQty } from '../format/format';
import { PHASE_STATUS_LABELS } from '../shared/terreni-blueprint';
import type { PhaseStatus } from '../shared/terreni-progress';
import type { PhaseView } from '../shared/terreni-types';

// The words of a phase's state, shared by the rail, the hero, the list
// and the reporter's cards (the prototype's STATUS_TXT / renderPhaseCard).

/** Office phases and checklist phases count their steps as "hapa". */
export const isUnitPhase = (phase: PhaseView) =>
  phase.unit !== null && phase.progress.unitCode !== null;

/** "tabela", "m", or "hapa". */
export const unitOf = (phase: PhaseView) =>
  phase.progress.unitCode ?? (phase.steps.length ? 'hapa' : null);

/** "12/40 tabela" / "2/4 hapa"; null for a phase without a measure. */
export const doneOfTarget = (phase: PhaseView) => {
  const p = phase.progress;
  if (isUnitPhase(phase) && p.target !== null) {
    return `${formatQty(p.doneQty)}/${formatQty(p.target)} ${p.unitCode}`;
  }
  if (phase.steps.length) return `${p.stepsDone}/${p.stepsApplicable} hapa`;
  return null;
};

/** The status word with "Me vonesë" taking over when late. */
export const statusLabel = (phase: PhaseView) =>
  phase.progress.isLate
    ? PHASE_STATUS_LABELS.vonese
    : PHASE_STATUS_LABELS[phase.progress.status];

export const statusChipTone = (phase: PhaseView): ChipTone => {
  if (phase.progress.isLate) return 'danger';
  return STATUS_TONE[phase.progress.status];
};

const STATUS_TONE: Record<PhaseStatus, ChipTone> = {
  kryer: 'success',
  ne_pune: 'primary',
  planifikuar: 'soft',
  nuk_aplikohet: 'soft',
};

/** The day an office phase was closed, or a field phase's actual/plan end. */
export const doneDay = (phase: PhaseView) =>
  phase.actualEnd ?? (phase.section === 'para' ? null : phase.planEnd);

/** The rail's second line and its colour: "në punë · 12/40 tabela". */
export const railLine = (
  phase: PhaseView,
): { text: string; tone: 'muted' | 'primary' | 'good' | 'bad' } => {
  const p = phase.progress;
  if (p.status === 'nuk_aplikohet') {
    return { text: 'nuk aplikohet për këtë projekt', tone: 'muted' };
  }
  if (p.status === 'kryer') {
    const day = doneDay(phase);
    return {
      text: day ? `e kryer · ${formatDay(day)}` : 'e kryer',
      tone: 'good',
    };
  }
  if (p.status === 'ne_pune') {
    if (p.isLate && phase.planEnd) {
      return {
        text: `me vonesë · afati ${formatDay(phase.planEnd)}`,
        tone: 'bad',
      };
    }
    const measure = doneOfTarget(phase);
    return {
      text: measure ? `në punë · ${measure}` : 'në punë',
      tone: 'primary',
    };
  }
  return {
    text: phase.planStart
      ? `e planifikuar · ${formatDay(phase.planStart)}`
      : 'e planifikuar',
    tone: 'muted',
  };
};

/** "Faza 8.3 nga 8.12 · Montimi i konstruksionit" (the list's "Faza aktive"). */
export const activePhasesText = (
  phases: { nr: string; shortTitle: string; section: 'para' | 'terren' }[],
) => {
  if (phases.length === 0) return 'Përfunduar';
  if (phases.length > 1) {
    const [first] = phases;
    return `Fazat ${phases.map((p) => p.nr).join(', ')} · ${first?.shortTitle ?? ''} +${phases.length - 1}`;
  }
  const only = phases[0]!;
  return `Faza ${only.nr} nga ${only.section === 'para' ? '7 (para terrenit)' : '8.12'} · ${only.shortTitle}`;
};

/** The header chip: "Në punë: fazat 8.3, 8.4", or where the project stands. */
export const inWorkText = (inProgress: { nr: string }[], gateOpen: boolean) =>
  inProgress.length
    ? `Në punë: ${inProgress.length > 1 ? 'fazat' : 'faza'} ${inProgress.map((p) => p.nr).join(', ')}`
    : gateOpen
      ? 'Terreni: gati për fillim'
      : 'Në përgatitje (para terrenit)';
