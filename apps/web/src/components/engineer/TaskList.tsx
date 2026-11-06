import { Box, Loader, Text, UnstyledButton } from '@mantine/core';
import { CHECKLIST_STATE_LOOKS } from '@/config';
import { ChecklistState, type IEngineerTask } from '@/interfaces';
import { cx } from '@/components/common/cx';
import { taskProgress } from '@/utils';

type TaskListProps = {
  tasks: IEngineerTask[];
  onToggle: (task: IEngineerTask) => void;
  /** The item being saved. */
  pendingId: number | null;
  /** The split view on a computer: 20px boxes, 14px text, 36px rows (otherwise 32px boxes and 56px rows; 24px and 48px on phones). */
  compact?: boolean;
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
const TaskList = ({
  tasks,
  onToggle,
  pendingId,
  compact = false,
}: TaskListProps) => (
  <Box component='ul' className={cx('flex flex-col', !compact && 'gap-1')}>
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
            className={cx(
              'flex w-full items-center text-left hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
              compact
                ? 'min-h-[36px] gap-2 rounded-lg px-1.5 py-1'
                : 'min-h-[56px] gap-3 rounded-xl px-2 py-2 max-sm:min-h-[48px] max-sm:py-1.5',
            )}
          >
            {pendingId === task.id ? (
              <Loader
                size={compact ? 18 : 30}
                className={cx('shrink-0', !compact && 'max-sm:size-6')}
                aria-hidden
              />
            ) : (
              <look.icon
                size={compact ? 20 : 32}
                className={cx(
                  'shrink-0',
                  !compact && 'max-sm:size-6',
                  look.className,
                )}
                aria-hidden
              />
            )}
            <Box className='min-w-0'>
              <Text
                className={cx(
                  compact ? 'text-sm' : 'text-base',
                  task.done
                    ? 'text-secondary line-through'
                    : 'font-medium text-default',
                )}
              >
                {task.label}
              </Text>
              {progress && (
                <Text
                  className={cx(
                    'text-secondary',
                    compact ? 'text-xs' : 'text-sm',
                  )}
                >
                  {progress}
                </Text>
              )}
            </Box>
          </UnstyledButton>
        </li>
      );
    })}
  </Box>
);

export default TaskList;
