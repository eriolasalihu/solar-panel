import { Box, Collapse, Text, UnstyledButton } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import { useState } from 'react';
import { useMyTasks, useUpdateTask } from '@/api/queries';
import { Panel } from '@/components/common';
import { useTaskAccess } from '@/hooks';
import { isOverdue, pluralize } from '@/utils';
import TaskRow from './TaskRow';

/**
 * "Detyrat e mia" on Sot: what Edon or Vigan gave the signed-in person
 * (Rroni, Agoni, Besi…), late ones first, then by due date, each ticked
 * off with one tap; the done ones fold under "N të kryera". Hidden for
 * a login with no employee record and for owners with nothing given to
 * them.
 */
const MyTasks = () => {
  const { employeeId, canAssign } = useTaskAccess();
  const { data: tasks = [] } = useMyTasks();
  const update = useUpdateTask();
  const [showDone, setShowDone] = useState(false);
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
      onToggle={(on) => update.mutate({ id: task.id, payload: { done: on } })}
    />
  );

  return (
    <Panel
      title='Detyrat e mia'
      description={
        open.length === 0
          ? 'Asnjë detyrë e hapur.'
          : `${pluralize(open.length, 'detyrë e hapur', 'detyra të hapura')}${late ? ` · ${late} me vonesë` : ''}`
      }
      compact
    >
      {tasks.length === 0 ? (
        <Text className='text-sm text-secondary'>
          Kur Edon ose Vigan ju japin një detyrë, ajo del këtu.
        </Text>
      ) : (
        <>
          {open.length > 0 && (
            <Box component='ul' className='-my-2 divide-y divide-line'>
              {open.map(row)}
            </Box>
          )}
          {done.length > 0 && (
            <Box
              className={
                open.length > 0 ? 'mt-3 border-t border-line pt-2' : ''
              }
            >
              <UnstyledButton
                onClick={() => setShowDone((v) => !v)}
                aria-expanded={showDone}
                className='flex items-center gap-1 text-xs font-medium text-secondary hover:text-default'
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
  );
};

export default MyTasks;
