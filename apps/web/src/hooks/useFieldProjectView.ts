import { useParams, useSearchParams } from 'react-router-dom';
import { useFieldProjectDetail } from '@/api/queries';
import { FieldPhaseKey } from '@/interfaces';

/** The project field view's tabs. */
export type FieldViewTab = 'faza' | 'harta' | 'plani' | 'raportet';

const TABS: FieldViewTab[] = ['faza', 'harta', 'plani', 'raportet'];
const PHASES = new Set<string>(Object.values(FieldPhaseKey));

/**
 * '/engineer/field/:projectId': the project, the picked phase (`?faza=`,
 * else the current one) and tab (`?tab=`), both kept in the URL so back
 * and reload land on the same place.
 */
export function useFieldProjectView() {
  const { projectId: raw } = useParams();
  const id = Number(raw);
  const valid = Number.isInteger(id) && id > 0;
  const query = useFieldProjectDetail(valid ? id : null);
  const [params, setParams] = useSearchParams();

  const rawPhase = params.get('faza');
  const rawTab = params.get('tab');
  const tab: FieldViewTab = TABS.includes(rawTab as FieldViewTab)
    ? (rawTab as FieldViewTab)
    : 'faza';
  const phase =
    rawPhase && PHASES.has(rawPhase)
      ? (rawPhase as FieldPhaseKey)
      : (query.data?.currentPhase ?? FieldPhaseKey.SURVEY);

  const set = (next: { faza?: FieldPhaseKey; tab?: FieldViewTab }) =>
    setParams(
      (prev) => {
        const copy = new URLSearchParams(prev);
        if (next.faza) copy.set('faza', next.faza);
        if (next.tab) copy.set('tab', next.tab);
        return copy;
      },
      { replace: true },
    );

  return {
    valid,
    projectId: valid ? id : null,
    project: query.data,
    loading: valid && query.isLoading,
    failed: query.isError,
    phase,
    tab,
    setPhase: (faza: FieldPhaseKey) => set({ faza }),
    setTab: (t: FieldViewTab) => set({ tab: t }),
  };
}
