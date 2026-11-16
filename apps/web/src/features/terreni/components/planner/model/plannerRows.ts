// From the project's phases (the API's PhaseView) to the planner's rows.

import type { PhaseView } from '../../../shared/terreni-types';
import { phaseState, shortDay } from './plannerModel';
import type { IsoDay, PhaseDates, PlannerRow, ScheduledRow } from './types';

const datesOf = (
  phase: PhaseView,
  plannedStart: IsoDay,
  plannedEnd: IsoDay,
): PhaseDates => ({
  plannedStart,
  plannedEnd,
  actualEnd: phase.actualEnd,
  done: phase.progress.status === 'kryer',
  progress: phase.progress.pct,
  started:
    phase.progress.status === 'ne_pune' ||
    phase.actualStart !== null ||
    phase.reportsCount > 0,
});

/** A phase as the planner draws it: undated, not applicable or scheduled. */
export function toPlannerRow(phase: PhaseView, today: IsoDay): PlannerRow {
  const notApplicable = phase.progress.status === 'nuk_aplikohet';
  if (!phase.planStart || !phase.planEnd) {
    return { kind: 'undated', phase, notApplicable };
  }
  const dates = datesOf(phase, phase.planStart, phase.planEnd);
  if (notApplicable) {
    return { kind: 'not_applicable', phase, dates };
  }
  return { kind: 'scheduled', phase, dates, ...phaseState(dates, today) };
}

/** Marked "nuk aplikohet", with or without dates. */
export const isNotApplicable = (row: PlannerRow) =>
  row.kind === 'not_applicable' ||
  (row.kind === 'undated' && row.notApplicable);

/** The row's planned dates, or null while it has none. */
export const rowDates = (row: PlannerRow): PhaseDates | null =>
  row.kind === 'undated' ? null : row.dates;

/** The bar's name for screen readers: "8.7 Punimet në kanal, 23 sht deri 8 nën". */
export const barName = ({ phase, dates }: ScheduledRow) =>
  `${phase.nr} ${phase.shortTitle}, ${shortDay(dates.plannedStart)} deri ${shortDay(dates.plannedEnd)}`;
