import { FieldPhaseKey } from '@prisma/client';
import {
  FIELD_PHASE_BY_KEY,
  SUBPHASE_BY_CODE,
} from '../modules/field/field-process';

/**
 * Which field work (Terreni) ticks which step of a project stage, so the
 * two never disagree: a step is done once its field phase is done, or its
 * field sub-phase is (a done phase counts all its sub-phases). Keyed by the
 * step code (common/phases.ts). Steps without field work (2.2 Kontrata,
 * 5.4 Garancia…) are ticked by the team, the 3.x ones by the stock.
 */
type FieldSource = { phase: FieldPhaseKey } | { subphase: string };

export const STEP_FIELD_LINKS: Record<string, FieldSource> = {
  // 4 Instalimi: the daily reports' work, confirmed by Rroni.
  '4.1': { phase: FieldPhaseKey.SITE }, // Organizimi i terrenit
  '4.2': { phase: FieldPhaseKey.STRUCTURE }, // Konstruksioni dhe profilet
  '4.3': { phase: FieldPhaseKey.PANELS }, // Montimi i paneleve
  '4.4': { phase: FieldPhaseKey.TRENCHES }, // Kanalet dhe kabllot
  '4.5': { phase: FieldPhaseKey.INVERTERS }, // Inverterët dhe lidhja elektrike
  '4.6': { subphase: '8.2' }, // Testet elektrike bazë
  // 5 Kyçja & dorëzimi
  '5.1': { subphase: '8.4' }, // Pranimi teknik nga KEDS
  '5.2': { phase: FieldPhaseKey.TESTING }, // Testimi dhe vënia në punë
  '5.3': { phase: FieldPhaseKey.HANDOVER }, // Dorëzimi te klienti
};

/** "Terreni faza 6 · Montimi i paneleve", shown on the step. */
export const fieldSourceLabel = (code: string | null) => {
  const source = code ? STEP_FIELD_LINKS[code] : undefined;
  if (!source) return null;
  if ('phase' in source) {
    const t = FIELD_PHASE_BY_KEY[source.phase];
    return `Terreni faza ${t.number} · ${t.title}`;
  }
  const sub = SUBPHASE_BY_CODE.get(source.subphase);
  return sub ? `Terreni ${source.subphase} · ${sub.title}` : null;
};
