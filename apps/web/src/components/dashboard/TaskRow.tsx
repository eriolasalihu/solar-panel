import { Anchor, Box, Checkbox, Text } from '@mantine/core';
import { differenceInCalendarDays, isToday, parseISO } from 'date-fns';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmModal, TagPill } from '@/components/common';
import type { ITask } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import { formatDayLabel, isOverdue } from '@/utils';

/** "Vonuar 2 ditë" (red), "Afati sot" (amber), "Afati e enjte, 22 tetor". */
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
  onToggle: (done: boolean) => void;
  /** A small line before the due date, e.g. "Nga Edon". */
  from?: string | null;
  /** On the right, e.g. a delete button. */
  action?: ReactNode;
};

/**
 * One task on "Sot": a checkbox to tick it off, what to do, the note, then
 * who gave it, when it is due (late in red, today in amber) and its project.
 */
const TaskRow = ({ task, onToggle, from, action }: TaskRowProps) => {
  const done = task.doneAt !== null;
  const due = dueText(task);
  // A tick asks first: marking it done tells whoever gave it.
  const [asking, setAsking] = useState(false);
  return (
    <Box component='li' className='flex items-start gap-3 py-2.5'>
      <ConfirmModal
        opened={asking}
        title={done ? 'Rihap detyrën?' : 'Shëno si të kryer?'}
        message={
          done
            ? `«${task.title}» kthehet te detyrat e hapura.`
            : `«${task.title}» shënohet e kryer${task.createdBy ? ` dhe ${task.createdBy.fullName} njoftohet` : ''}.`
        }
        confirmLabel={done ? 'Po, rihape' : 'Po, u krye'}
        tone={done ? 'primary' : 'success'}
        onClose={() => setAsking(false)}
        onConfirm={() => {
          onToggle(!done);
          setAsking(false);
        }}
      />
      <Checkbox
        mt={2}
        size='md'
        checked={done}
        onChange={() => setAsking(true)}
        aria-label={`${done ? 'Rihap' : 'Shëno të kryer'}: ${task.title}`}
      />
      <Box className='min-w-0 flex-1'>
        <Text
          className={`break-words text-sm ${done ? 'text-secondary line-through' : 'font-medium text-default'}`}
        >
          {task.title}
        </Text>
        {task.notes && !done && (
          <Text className='whitespace-pre-wrap break-words text-sm text-secondary'>
            {task.notes}
          </Text>
        )}
        {/* When it's due as a coloured pill, then who gave it and the
            project on one small line. */}
        <Box className='mt-1 flex flex-wrap items-center gap-x-2 gap-y-1'>
          {!done && due && <TagPill label={due.text} tone={due.tone} />}
          <Text className='text-xs text-secondary'>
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
                  className='text-xs'
                >
                  {task.project.title}
                </Anchor>
              </>
            )}
          </Text>
        </Box>
      </Box>
      {action}
    </Box>
  );
};

export default TaskRow;
