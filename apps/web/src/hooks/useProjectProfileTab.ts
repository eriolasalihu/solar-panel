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
 * are offered: Puna, Dokumentet, Paratë and Problemet in stages 1–2, all
 * of them from 4 Instalimi on, and in 3 Materiali only Dokumentet (with
 * the project's material) and Historiku. A tab that isn't offered (or
 * unknown) falls back to the first one. The stage picked on the stepper
 * (`?faza=`) stays when the tab changes.
 */
export function useProjectProfileTab(stage: ProjectStage) {
  const [params, setParams] = useSearchParams();
  const number = STAGE_BY_KEY[stage].number;
  const tabs = PROJECT_PROFILE_TABS.filter((t) =>
    stage === ProjectStage.MATERIAL
      ? MATERIAL_STAGE_TABS.includes(t.value)
      : t.fromStage === undefined || number >= t.fromStage,
  );
  const first = tabs[0]?.value ?? 'work';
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
