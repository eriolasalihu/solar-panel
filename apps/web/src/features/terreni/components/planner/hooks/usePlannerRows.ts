import { useMemo } from 'react';
import type { PhaseView } from '../../../shared/terreni-types';
import { plannerRange } from '../model/plannerLayout';
import { toPlannerRow } from '../model/plannerRows';
import type { ChartRange, IsoDay, PlannerRow } from '../model/types';

export interface PlannerInput {
  /** The field ("terren") phases, in order. */
  phases: PhaseView[];
  /** The server's today (Europe/Belgrade). */
  today: IsoDay;
  /** The field window from the blueprint; null falls back to the phases' dates. */
  fieldStart: IsoDay | null;
  fieldEnd: IsoDay | null;
}

export interface PlannerRows {
  rows: PlannerRow[];
  /** Null while no phase has dates and no field window is set. */
  range: ChartRange | null;
}

/** The planner's rows and date range, recomputed only when the data changes. */
export function usePlannerRows({
  phases,
  today,
  fieldStart,
  fieldEnd,
}: PlannerInput): PlannerRows {
  return useMemo(() => {
    const rows = phases.map((phase) => toPlannerRow(phase, today));
    return { rows, range: plannerRange(rows, { fieldStart, fieldEnd, today }) };
  }, [phases, today, fieldStart, fieldEnd]);
}
