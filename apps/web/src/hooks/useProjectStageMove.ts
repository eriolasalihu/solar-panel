import { useChangeProjectStage } from '@/api/queries';
import { PROJECT_STAGES, STAGE_BY_KEY } from '@/config';
import { ChecklistState, type IProjectDetail } from '@/interfaces';

/**
 * Where the project stands and where it can go: the current stage, the
 * next and previous ones, and how much of the current checklist is done.
 * Moving forward needs the whole list done, or a reason ("Kalo
 * gjithsesi…"); moving back is always allowed. Every move clears the
 * deadline unless a new one is given.
 */
export function useProjectStageMove(project: IProjectDetail) {
  const change = useChangeProjectStage();
  const current = STAGE_BY_KEY[project.stage];
  // Stage numbers start at 1, so the next stage sits at index `number`.
  const next = PROJECT_STAGES[current.number];
  const previous = PROJECT_STAGES[current.number - 2];
  // Counted from the items (not checklistProgress) so a tick shows at once.
  const items = project.checklist[project.stage];
  const done = items.filter((i) => i.state === ChecklistState.DONE).length;
  const total = items.length;

  return {
    current,
    next,
    previous,
    done,
    total,
    complete: done >= total,
    pending: change.isPending,
    advance: (
      { stageDueAt, reason }: { stageDueAt: string | null; reason?: string },
      onSuccess: () => void,
    ) => {
      if (!next) return;
      change.mutate(
        {
          id: project.id,
          payload: {
            stage: next.stage,
            stageDueAt,
            ...(reason && { force: true, reason }),
          },
        },
        { onSuccess },
      );
    },
    /** Asked first (ProjectMoreMenu's ConfirmModal); `onSettled` closes it. */
    back: (onSettled?: () => void) => {
      if (!previous) return;
      change.mutate(
        { id: project.id, payload: { stage: previous.stage } },
        { onSettled },
      );
    },
  };
}
