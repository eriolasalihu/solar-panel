import { useSearchParams } from 'react-router-dom';
import {
  MATERIAL_STAGE_TABS,
  PROJECT_PROFILE_TABS,
  STAGE_BY_KEY,
} from '@/config';
import { ProjectStage, type ProjectProfileTab } from '@/interfaces';

/**
 * The open tab of a project's profile, kept in `?tab=` so a link (or a
 * reload) lands on it. Only the tabs of the stage on view (the stepper's)
 * are offered: Dokumentet, Paratë and Problemet in stages 1–2, all of
 * them from 4 Instalimi on (but Materiali not in 4–5), and in 3 Materiali
 * only Dokumentet (with the project's material), Paratë and Historiku.
 * Paratë is in every stage, so the margin table's links always land on it. A tab that
 * isn't offered (or unknown) falls back to the first one other than
 * Terreni (that tab opens another page). The stage picked on the stepper
 * (`?faza=`) stays when the tab changes.
 */
export function useProjectProfileTab(stage: ProjectStage) {
  const [params, setParams] = useSearchParams();
  const number = STAGE_BY_KEY[stage].number;
  const tabs = PROJECT_PROFILE_TABS.filter((t) =>
    stage === ProjectStage.MATERIAL
      ? MATERIAL_STAGE_TABS.includes(t.value)
      : (t.fromStage === undefined || number >= t.fromStage) &&
        !t.skipStages?.includes(number),
  );
  const first = tabs.find((t) => t.value !== 'field')?.value ?? 'documents';
  const tab = tabs.find((t) => t.value === params.get('tab'))?.value ?? first;

  const setTab = (next: ProjectProfileTab) =>
    setParams(
      (prev) => {
        const nextParams = new URLSearchParams(prev);
        if (next === first) nextParams.delete('tab');
        else nextParams.set('tab', next);
        return nextParams;
      },
      { replace: true },
    );

  return { tabs, tab, setTab };
}
