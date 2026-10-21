import { ActionIcon, Box, Button, Text } from '@mantine/core';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { useState } from 'react';
import { useDeleteTask, useGivenTasks, useUpdateTask } from '@/api/queries';
import { ConfirmModal, Panel, PersonAvatar } from '@/components/common';
import { useTaskAccess } from '@/hooks';
import type { ITask } from '@/interfaces';
import { isOverdue, pluralize } from '@/utils';
import AssignTaskModal from './AssignTaskModal';
import TaskRow from './TaskRow';
import TaskToggleConfirm from './TaskToggleConfirm';

/**
 * "Detyrat që keni dhënë" on the owners' Sot (Edon, Vigan): every task
 * they gave, by person, with how many are open and late; open first, then
 * those done in the last week. "Jep detyrë" gives a new one. Only for the
 * owners (useTaskAccess).
 */
const GivenTasks = () => {
  const { canAssign } = useTaskAccess();
  const { data: tasks = [] } = useGivenTasks(canAssign);
  const update = useUpdateTask();
  const remove = useDeleteTask();
  const [giving, setGiving] = useState<{ assigneeId: number | null } | null>(
    null,
  );
  const [deleting, setDeleting] = useState<ITask | null>(null);
  const [asking, setAsking] = useState<ITask | null>(null);
  if (!canAssign) return null;

  // One group per person, the one with most open tasks first.
  const groups = new Map<
    number,
    { person: NonNullable<ITask['assignee']>; tasks: ITask[] }
  >();
  for (const t of tasks) {
    if (!t.assignee) continue;
    const g = groups.get(t.assignee.id) ?? { person: t.assignee, tasks: [] };
    g.tasks.push(t);
    groups.set(t.assignee.id, g);
  }
  const openOf = (list: ITask[]) => list.filter((t) => t.doneAt === null);
  const sorted = [...groups.values()].sort(
    (a, b) => openOf(b.tasks).length - openOf(a.tasks).length,
  );
  const openCount = openOf(tasks).length;
  const lateCount = tasks.filter((t) => isOverdue(t)).length;

  return (
    <>
      <Panel
        title='Detyrat që keni dhënë'
        description={
          tasks.length === 0
            ? 'Jepni një detyrë dikujt nga ekipi; secili i sheh te «Sot».'
            : `${pluralize(openCount, 'e hapur', 'të hapura')}${lateCount ? ` · ${lateCount} me vonesë` : ''}`
        }
        compact
        action={
          <Button
            size='sm'
            leftSection={<IconPlus size={16} aria-hidden />}
            onClick={() => setGiving({ assigneeId: null })}
          >
            Jep detyrë
          </Button>
        }
      >
        {sorted.length > 0 && (
          <Box className='grid gap-4 lg:grid-cols-2 xl:grid-cols-3'>
            {sorted.map(({ person, tasks: list }) => {
              const open = openOf(list).length;
              const late = list.filter((t) => isOverdue(t)).length;
              return (
                <Box
                  component='section'
                  key={person.id}
                  aria-label={person.fullName}
                  className='rounded-xl bg-surface-muted p-3'
                >
                  <Box className='flex items-center gap-2'>
                    <PersonAvatar person={person} size={28} />
                    <Box className='min-w-0 flex-1'>
                      <Text className='text-sm font-semibold text-default'>
                        {person.fullName}
                      </Text>
                      <Text className='text-xs text-secondary'>
                        {open === 0
                          ? 'Të gjitha të kryera'
                          : pluralize(open, 'e hapur', 'të hapura')}
                        {late > 0 && (
                          <span className='font-semibold text-danger-fg'>
                            {` · ${late} me vonesë`}
                          </span>
                        )}
                      </Text>
                    </Box>
                    <ActionIcon
                      variant='subtle'
                      color='neutral'
                      aria-label={`Jep detyrë për ${person.fullName}`}
                      onClick={() => setGiving({ assigneeId: person.id })}
                    >
                      <IconPlus size={16} />
                    </ActionIcon>
                  </Box>
                  <Box component='ul' className='mt-1 divide-y divide-line'>
                    {list.map((task) => (
                      <TaskRow
                        key={task.id}
                        task={task}
                        onToggle={setAsking}
                        pending={
                          update.isPending && update.variables?.id === task.id
                        }
                        action={
                          <ActionIcon
                            variant='subtle'
                            color='neutral'
                            size={28}
                            aria-label={`Fshi «${task.title}»`}
                            onClick={() => setDeleting(task)}
                          >
                            <IconTrash size={14} />
                          </ActionIcon>
                        }
                      />
                    ))}
                  </Box>
                </Box>
              );
            })}
          </Box>
        )}
      </Panel>
      <AssignTaskModal
        opened={giving !== null}
        assigneeId={giving?.assigneeId}
        onClose={() => setGiving(null)}
      />
      {/* The owner ticks his own task: nobody to tell (the creator hears
          only when the assignee completes it). */}
      <TaskToggleConfirm
        task={asking}
        notifiesCreator={false}
        onClose={() => setAsking(null)}
        onConfirm={(task, done) =>
          update.mutate({ id: task.id, payload: { done } })
        }
      />
      <ConfirmModal
        opened={deleting !== null}
        title='Fshi detyrën'
        message={`Të fshihet «${deleting?.title ?? ''}»? Mund ta rikthesh nga Koshi brenda 30 ditëve.`}
        submitLabel='Po, fshije'
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }
      />
    </>
  );
};

export default GivenTasks;
