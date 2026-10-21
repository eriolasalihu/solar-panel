import { useState } from 'react';
import { ConfirmModal } from '@/components/common';
import type { ITask } from '@/interfaces';

type TaskToggleConfirmProps = {
  /** The task whose box was ticked; closed while null. */
  task: ITask | null;
  /**
   * Whether ticking it tells whoever gave it: true on "Detyrat e mia"
   * (the creator hears when it is done), false on "Detyrat që keni
   * dhënë", where the one ticking is the creator himself.
   */
  notifiesCreator: boolean;
  onClose: () => void;
  /** Saves the new state (done or open again). */
  onConfirm: (task: ITask, done: boolean) => void;
};

/**
 * "Shëno si të kryer?" / "Rihap detyrën?": one per list (not one per
 * row), opened for the task whose box was ticked.
 */
const TaskToggleConfirm = ({
  task,
  notifiesCreator,
  onClose,
  onConfirm,
}: TaskToggleConfirmProps) => {
  // The last task asked about stays on screen while the dialog fades out.
  const [shown, setShown] = useState(task);
  if (task && task !== shown) setShown(task);
  const done = shown?.doneAt != null;
  const creator = notifiesCreator ? shown?.createdBy?.fullName : null;
  return (
    <ConfirmModal
      opened={task !== null}
      title={done ? 'Rihap detyrën?' : 'Shëno si të kryer?'}
      message={
        done
          ? `«${shown?.title ?? ''}» kthehet te detyrat e hapura.`
          : `«${shown?.title ?? ''}» shënohet e kryer${creator ? ` dhe ${creator} njoftohet` : ''}.`
      }
      submitLabel={done ? 'Po, rihape' : 'Po, u krye'}
      tone={done ? 'primary' : 'success'}
      onClose={onClose}
      onConfirm={() => {
        if (task) onConfirm(task, !done);
        onClose();
      }}
    />
  );
};

export default TaskToggleConfirm;
