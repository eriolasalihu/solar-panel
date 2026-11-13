import { Anchor, Box, Checkbox, Text } from '@mantine/core';
import { differenceInCalendarDays, isToday, parseISO } from 'date-fns';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { TagPill } from '@/components/common';
import type { ITask } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import { formatDayLabel, isOverdue } from '@/utils';

/** "Vonuar 2 ditë" (red), "Sot" (amber), "e enjte, 22 tetor". */
const dueText = (task: ITask) => {
  if (!task.dueDate) return null;
  const due = parseISO(task.dueDate);
  if (isOverdue(task)) {
    const days = differenceInCalendarDays(new Date(), due);
    return { text: `Vonuar ${days} ditë`, tone: 'danger' as const };
  }
  if (!task.doneAt && isToday(due)) {
    return { text: 'Sot', tone: 'warning' as const };
  }
  return { text: formatDayLabel(task.dueDate), tone: 'neutral' as const };
};

type TaskRowProps = {
  task: ITask;
  /**
   * The box was ticked (or unticked): the list asks first, in its one
   * TaskToggleConfirm, then saves.
   */
  onToggle: (task: ITask) => void;
  /** Its change is being saved: the box waits, so it can't go twice. */
  pending?: boolean;
  /** A small line before the due date, e.g. "Nga Edon". */
  from?: string | null;
  /** On the right, e.g. a delete button. */
  action?: ReactNode;
};

/**
 * One task on "Sot": a checkbox to tick it off, what to do, the note, then
 * who gave it, when it is due (late in red, today in amber) and its project.
 */
const TaskRow = ({
  task,
  onToggle,
  pending = false,
  from,
  action,
}: TaskRowProps) => {
  const done = task.doneAt !== null;
  const due = dueText(task);
  return (
    <Box component='li' className='flex items-start gap-3 py-4'>
      <Checkbox
        size='22px'
        checked={done}
        disabled={pending}
        onChange={() => onToggle(task)}
        aria-label={`${done ? 'Rihap' : 'Shëno të kryer'}: ${task.title}`}
      />
      <Box className='min-w-0 flex-1'>
        <Text
          className={`break-words text-body ${done ? 'text-secondary line-through' : 'font-semibold text-default'}`}
        >
          {task.title}
        </Text>
        {task.notes && !done && (
          <Text className='mt-0.5 whitespace-pre-wrap break-words text-caption text-secondary'>
            {task.notes}
          </Text>
        )}
        {/* When it's due as a coloured pill, then who gave it and the
            project on one small line under it. */}
        <Box className='flex flex-col items-start'>
          {!done && due && (
            <Box className='mt-2'>
              <TagPill label={due.text} tone={due.tone} />
            </Box>
          )}
          {(from || done || task.project) && (
            <Text
              className={`text-caption text-secondary ${done ? 'mt-1' : 'mt-2'}`}
            >
              {[
                from,
                done
                  ? `U krye ${formatDayLabel(task.doneAt!, { time: true })}`
                  : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              {task.project && (
                <>
                  {from || done ? ' · ' : ''}
                  <Anchor
                    component={Link}
                    to={projectPath(task.project.id)}
                    className='text-caption font-semibold text-primary-fg'
                  >
                    {task.project.title}
                  </Anchor>
                </>
              )}
            </Text>
          )}
        </Box>
      </Box>
      {action}
    </Box>
  );
};

export default TaskRow;
