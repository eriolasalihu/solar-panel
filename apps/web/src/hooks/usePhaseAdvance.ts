import { useState } from 'react';
import { useAdvanceEngineerPhase } from '@/api/queries';
import type { IEngineerProject } from '@/interfaces';
import { nextPhaseOf } from '@/utils';

/**
 * "Kalo në fazën tjetër": allowed only when the current phase's list is
 * closed (rule 5a: Dorëzimi too), after a confirmation sheet.
 */
export function usePhaseAdvance(project: IEngineerProject) {
  const advance = useAdvanceEngineerPhase();
  const [confirming, setConfirming] = useState(false);
  const openCount = project.tasks.filter((t) => !t.done).length;

  return {
    canAdvance: openCount === 0 && !project.finished,
    /** The phase after this one; null when this is the last (Dorëzimi). */
    next: nextPhaseOf(project),
    confirming,
    ask: () => setConfirming(true),
    cancel: () => setConfirming(false),
    confirm: () =>
      advance.mutate(project.id, { onSuccess: () => setConfirming(false) }),
    loading: advance.isPending,
  };
}
