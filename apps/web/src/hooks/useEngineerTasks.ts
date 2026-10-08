import { useState } from 'react';
import { useUpdateEngineerTask } from '@/api/queries';
import type { IEngineerProject, IEngineerTask } from '@/interfaces';

/**
 * Ticking the current phase's checklist (project page and Terreni). A
 * plain item flips on tap; measured work ("Kanali 40 m nga 60 m") opens
 * a sheet to say how much is done.
 */
export function useEngineerTasks(project: IEngineerProject) {
  const update = useUpdateEngineerTask();
  const [measuring, setMeasuring] = useState<IEngineerTask | null>(null);

  const toggle = (task: IEngineerTask) => {
    if (task.target !== null) {
      setMeasuring(task);
      return;
    }
    update.mutate({ projectId: project.id, taskId: task.id, done: !task.done });
  };

  const saveProgress = (progress: number, target: number) => {
    if (!measuring || measuring.target === null) return;
    update.mutate(
      // The server sets it done once the target is reached.
      { projectId: project.id, taskId: measuring.id, progress, target },
      { onSuccess: () => setMeasuring(null) },
    );
  };

  return {
    open: project.tasks.filter((t) => !t.done),
    toggle,
    /** The item being saved, to show it busy. */
    pendingId: update.isPending ? update.variables.taskId : null,
    measuring,
    closeMeasuring: () => setMeasuring(null),
    saveProgress,
    saving: update.isPending,
  };
}
