import { FieldPhaseKey, ProjectStage } from '@prisma/client';
import {
  FIELD_PHASE_BY_KEY,
  SUBPHASE_BY_CODE,
} from '../modules/field/field-process';

/**
 * Which field work ticks which line of a project stage's checklist, so the
 * two never disagree: a line is done once its field phase is done, or its
 * sub-phase is (a done phase counts all its sub-phases). Keyed by the
 * default labels (common/phases.ts); a renamed line is left to the team.
 * Lines that are not field work (KEDS's connection, the meter…) stay
 * manual.
 */
type FieldSource = { phase: FieldPhaseKey } | { subphase: string };

export const CHECKLIST_FIELD_LINKS: Partial<
  Record<ProjectStage, Record<string, FieldSource>>
> = {
  [ProjectStage.INSTALLATION]: {
    'Konstruksioni i montuar në çati': { phase: FieldPhaseKey.STRUCTURE },
    'Panelet e montuara': { phase: FieldPhaseKey.PANELS },
    'Kabllimi DC dhe konektorët MC4': { subphase: '6.4' },
    'Invertori i montuar': { subphase: '7.1' },
    'Kuti mbrojtëse DC/AC e montuar': { subphase: '7.3' },
    'Tokëzimi dhe mbrojtja nga rrufeja': { subphase: '4.5' },
    'Foto të çdo vargu panelesh': { phase: FieldPhaseKey.PANELS },
  },
  [ProjectStage.GRID]: {
    'Aprovimi nga KEDS': { subphase: '8.4' },
  },
  [ProjectStage.HANDOVER]: {
    'Matjet dhe testimi': { subphase: '8.2' },
    'Procesverbali i dorëzimit': { subphase: '9.4' },
    'Trajnimi i klientit': { subphase: '9.3' },
    'Fotot e dorëzimit': { phase: FieldPhaseKey.HANDOVER },
  },
};

/** "Terreni 4.5 · Tokëzimi i konstruksionit", for the checklist row. */
export const fieldSourceLabel = (stage: ProjectStage, label: string) => {
  const source = CHECKLIST_FIELD_LINKS[stage]?.[label];
  if (!source) return null;
  if ('phase' in source) {
    const t = FIELD_PHASE_BY_KEY[source.phase];
    return `Terreni faza ${t.number} · ${t.title}`;
  }
  const sub = SUBPHASE_BY_CODE.get(source.subphase);
  return sub ? `Terreni ${source.subphase} · ${sub.title}` : null;
};
