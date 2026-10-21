import { useSearchParams } from 'react-router-dom';
import { PROJECT_STAGES } from '@/config';
import type { ProjectStage } from '@/interfaces';

/**
 * The stage picked on the stepper, kept in `?faza=` so a link (or a
 * reload) lands on it and every tab shows that stage. The project's
 * current stage needs no param; the open tab (`?tab=`) is kept.
 */
export function useProjectStageView(current: ProjectStage) {
  const [params, setParams] = useSearchParams();
  const asked = params.get('faza');
  const stage = PROJECT_STAGES.find((s) => s.stage === asked)?.stage ?? current;

  const setStage = (next: ProjectStage) =>
    setParams(
      (prev) => {
        const nextParams = new URLSearchParams(prev);
        if (next === current) nextParams.delete('faza');
        else nextParams.set('faza', next);
        return nextParams;
      },
      { replace: true },
    );

  return { stage, isCurrent: stage === current, setStage };
}
