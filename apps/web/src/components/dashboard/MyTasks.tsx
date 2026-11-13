import { Box, Collapse, Text, UnstyledButton } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import { useState } from 'react';
import { useMyTasks, useUpdateTask } from '@/api/queries';
import { Panel } from '@/components/common';
import { useTaskAccess } from '@/hooks';
import type { ITask } from '@/interfaces';
import { isOverdue, pluralize } from '@/utils';
import TaskRow from './TaskRow';
import TaskToggleConfirm from './TaskToggleConfirm';

/**
 * "Detyrat e mia" on Sot: what the owners gave the signed-in person,
 * late ones first, then by due date, each ticked
 * off with one tap; the done ones fold under "N të kryera". Hidden for
 * a login with no employee record and for owners with nothing given to
 * them.
 */
const MyTasks = () => {
  const { employeeId, canAssign } = useTaskAccess();
  // A login with no employee record has no tasks: don't ask.
  const { data: tasks = [] } = useMyTasks(employeeId !== null);
  const update = useUpdateTask();
  const [showDone, setShowDone] = useState(false);
  const [asking, setAsking] = useState<ITask | null>(null);
  if (employeeId === null) return null;
  const open = tasks.filter((t) => t.doneAt === null);
  if (canAssign && tasks.length === 0) return null;
  const late = open.filter((t) => isOverdue(t)).length;
  const done = tasks.filter((t) => t.doneAt !== null);
  const row = (task: (typeof tasks)[number]) => (
    <TaskRow
      key={task.id}
      task={task}
      from={task.createdBy ? `Nga ${task.createdBy.fullName}` : null}
      onToggle={setAsking}
      pending={update.isPending && update.variables?.id === task.id}
    />
  );

  return (
    <>
      <Panel
        title='Detyrat e mia'
        description={
          open.length === 0
            ? 'Asnjë detyrë e hapur.'
            : `${pluralize(open.length, 'detyrë e hapur', 'detyra të hapura')}${late ? ` · ${late} me vonesë` : ''}`
        }
      >
        {tasks.length === 0 ? (
          <Text className='text-sm text-secondary'>
            Kur pronarët ju japin një detyrë, ajo del këtu.
          </Text>
        ) : (
          <>
            {open.length > 0 && (
              <Box component='ul' className='-my-4 divide-y divide-line'>
                {open.map(row)}
              </Box>
            )}
            {done.length > 0 && (
              <Box
                className={
                  open.length > 0 ? 'mt-4 border-t border-line pt-3' : ''
                }
              >
                <UnstyledButton
                  onClick={() => setShowDone((v) => !v)}
                  aria-expanded={showDone}
                  className='flex min-h-[32px] items-center gap-1 text-caption font-semibold text-secondary hover:text-default'
                >
                  <IconChevronRight
                    size={14}
                    aria-hidden
                    className={`transition-transform ${showDone ? 'rotate-90' : ''}`}
                  />
                  {pluralize(done.length, 'e kryer', 'të kryera')}
                </UnstyledButton>
                <Collapse in={showDone}>
                  <Box component='ul' className='divide-y divide-line'>
                    {done.map(row)}
                  </Box>
                </Collapse>
              </Box>
            )}
          </>
        )}
      </Panel>
      {/* Ticking it done tells whoever gave it. */}
      <TaskToggleConfirm
        task={asking}
        notifiesCreator
        onClose={() => setAsking(null)}
        onConfirm={(task, done) =>
          update.mutate({ id: task.id, payload: { done } })
        }
      />
    </>
  );
};

export default MyTasks;
