import { format, parseISO } from 'date-fns';
import { useStageSummary } from '@/api/queries';
import { STAGE_BY_KEY } from '@/config';
import type { IStageSummary } from '@/interfaces';
import { formatDate } from '@/utils';
import { useProjectActions } from './useProjectActions';
import { useProjectStageView } from './useProjectStageView';

/** "5 Tetor – 6 Tetor", "Që nga 2 Tetor (tani)"; several visits joined. */
export const stagePeriodText = (periods: IStageSummary['periods']) =>
  periods
    .map((p) =>
      p.to
        ? `${formatDate(p.from, 'd MMMM')} – ${formatDate(p.to, 'd MMMM')}`
        : `Që nga ${formatDate(p.from, 'd MMMM')} (tani)`,
    )
    .join(' · ');

const dayOf = (iso: string) => format(parseISO(iso), 'yyyy-MM-dd');

/**
 * When an earlier or later stage is picked on the stepper, every tab
 * shows only what happened while the project was in it. `inStage(…dates)`
 * is true when any of the dates falls in one of the stage's periods
 * (timestamps exactly; a 'yyyy-MM-dd' day counts on the days at both
 * ends). On the current stage nothing is filtered.
 */
export function useStageFilter() {
  const { project } = useProjectActions();
  const view = useProjectStageView(project.stage);
  const active = !view.isCurrent;
  const summary = useStageSummary(project.id, view.stage, { enabled: active });
  const periods = summary.data?.periods ?? [];
  const label = STAGE_BY_KEY[view.stage].label;

  const matches = (date: string) =>
    date.includes('T')
      ? periods.some((p) => date >= p.from && (p.to === null || date < p.to))
      : periods.some(
          (p) =>
            date >= dayOf(p.from) && (p.to === null || date <= dayOf(p.to)),
        );

  // Timestamps compared as strings need one format (the server's ISO).
  const inStage = (...dates: (string | null | undefined)[]) =>
    !active ||
    dates.some(
      (d) => !!d && matches(d.includes('T') ? new Date(d).toISOString() : d),
    );

  return {
    active,
    stage: view.stage,
    label,
    periods,
    summary: summary.data,
    loading: active && summary.isLoading,
    failed: active && summary.isError,
    inStage,
    /** The empty line of a tab filtered to a stage. */
    emptyText: `Asgjë gjatë fazës «${label}».`,
    showAll: () => view.setStage(project.stage),
  };
}
