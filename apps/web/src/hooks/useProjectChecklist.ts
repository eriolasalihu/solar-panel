import {
  useAddChecklistItem,
  useDeleteChecklistItem,
  useUpdateChecklistItem,
} from '@/api/queries';
import {
  ChecklistState,
  type IChecklistItem,
  type ProjectStage,
} from '@/interfaces';

/**
 * What a checklist row can do. A tap ticks an item (or unticks a done
 * one); "Pjesërisht" half-ticks it with a note like "64 nga 96".
 */
export function useProjectChecklist(projectId: number) {
  const update = useUpdateChecklistItem(projectId);
  const remove = useDeleteChecklistItem();
  const add = useAddChecklistItem();

  return {
    toggle: (item: IChecklistItem) =>
      update.mutate({
        id: item.id,
        payload: {
          state:
            item.state === ChecklistState.DONE
              ? ChecklistState.TODO
              : ChecklistState.DONE,
        },
      }),
    setPartial: (item: IChecklistItem, note: string) =>
      update.mutate({
        id: item.id,
        payload: { state: ChecklistState.PARTIAL, note: note || null },
      }),
    remove: (item: IChecklistItem) => remove.mutate(item.id),
    add: (stage: ProjectStage, label: string, onSuccess: () => void) =>
      add.mutate({ projectId, stage, label }, { onSuccess }),
    adding: add.isPending,
  };
}
