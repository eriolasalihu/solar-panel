import { Box, Loader, Text, UnstyledButton } from '@mantine/core';
import { CHECKLIST_STATE_LOOKS } from '@/config';
import { ChecklistState, type IEngineerTask } from '@/interfaces';
import { taskProgress } from '@/utils';

type TaskListProps = {
  tasks: IEngineerTask[];
  onToggle: (task: IEngineerTask) => void;
  /** The item being saved. */
  pendingId: number | null;
};

const stateOf = (task: IEngineerTask) =>
  task.done
    ? ChecklistState.DONE
    : (task.progress ?? 0) > 0
      ? ChecklistState.PARTIAL
      : ChecklistState.TODO;

/**
 * A phase's checklist: each row is one big checkbox. Measured work shows
 * how far it is ("40 m nga 60 m") and opens a sheet to update it.
 */
const TaskList = ({ tasks, onToggle, pendingId }: TaskListProps) => (
  <Box component='ul' className='flex flex-col gap-1'>
    {tasks.map((task) => {
      const state = stateOf(task);
      const look = CHECKLIST_STATE_LOOKS[state];
      const progress = taskProgress(task);
      return (
        <li key={task.id}>
          <UnstyledButton
            role='checkbox'
            aria-checked={
              state === ChecklistState.DONE
                ? 'true'
                : state === ChecklistState.PARTIAL
                  ? 'mixed'
                  : 'false'
            }
            aria-busy={pendingId === task.id}
            onClick={() => onToggle(task)}
            className='flex min-h-[56px] w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
          >
            {pendingId === task.id ? (
              <Loader size={30} className='shrink-0' aria-hidden />
            ) : (
              <look.icon
                size={32}
                className={`shrink-0 ${look.className}`}
                aria-hidden
              />
            )}
            <Box className='min-w-0'>
              <Text
                className={`text-base ${
                  task.done
                    ? 'text-secondary line-through'
                    : 'font-medium text-default'
                }`}
              >
                {task.label}
              </Text>
              {progress && (
                <Text className='text-sm text-secondary'>{progress}</Text>
              )}
            </Box>
          </UnstyledButton>
        </li>
      );
    })}
  </Box>
);

export default TaskList;
