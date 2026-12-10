import { useSearchParams } from 'react-router-dom';
import {
  MATERIAL_STAGE_TABS,
  PROJECT_PROFILE_TABS,
  STAGE_BY_KEY,
} from '@/config';
import { ProjectStage, type ProjectProfileTab } from '@/interfaces';
import { useFazatAccess } from '@/features/fazat/queries';
import { useTransportiMe } from '@/features/transporti/queries';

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
export function useProjectProfileTab(stage: ProjectStage, projectId?: number) {
  const [params, setParams] = useSearchParams();
  const number = STAGE_BY_KEY[stage].number;
  // "Transporti" only while the server's TRANSPORTI_V1 is on.
  const transport = useTransportiMe().on;
  // "Fazat" for logins that see Terreni (not the field reporters) and for
  // staff named on a phase or a supply of this project.
  const fazat = useFazatAccess(projectId).project;
  const tabs = PROJECT_PROFILE_TABS.filter(
    (t) =>
      (t.value !== 'transport' || transport) &&
      (t.value !== 'fazat' || fazat) &&
      (stage === ProjectStage.MATERIAL
        ? MATERIAL_STAGE_TABS.includes(t.value)
        : (t.fromStage === undefined || number >= t.fromStage) &&
          !t.skipStages?.includes(number)),
  );
  // Transporti is never the landing tab: the phase's own work comes first.
  const first =
    tabs.find(
      (t) => t.value !== 'field' && (t.value !== 'transport' || number >= 3),
    )?.value ?? 'documents';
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
