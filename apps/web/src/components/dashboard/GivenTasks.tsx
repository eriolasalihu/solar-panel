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
        action={
          <Button
            leftSection={<IconPlus size={18} aria-hidden />}
            onClick={() => setGiving({ assigneeId: null })}
          >
            Jep detyrë
          </Button>
        }
      >
        {sorted.length > 0 && (
          <Box className='grid items-start gap-4 lg:grid-cols-2 xl:grid-cols-3 xl:gap-5'>
            {sorted.map(({ person, tasks: list }) => {
              const open = openOf(list).length;
              const late = list.filter((t) => isOverdue(t)).length;
              return (
                <Box
                  component='section'
                  key={person.id}
                  aria-label={person.fullName}
                  className='rounded-tile bg-surface-muted px-4 pb-1 pt-4 sm:px-[18px] sm:pt-[18px]'
                >
                  <Box className='flex items-center gap-3'>
                    <PersonAvatar person={person} size={34} />
                    <Box className='min-w-0 flex-1'>
                      <Text className='truncate text-lead font-bold text-default'>
                        {person.fullName}
                      </Text>
                      <Text className='text-sub text-secondary'>
                        {open === 0
                          ? 'Të gjitha të kryera'
                          : pluralize(open, 'e hapur', 'të hapura')}
                        {late > 0 && (
                          <span className='font-bold text-danger-fg'>
                            {` · ${late} me vonesë`}
                          </span>
                        )}
                      </Text>
                    </Box>
                    <ActionIcon
                      variant='subtle'
                      color='neutral'
                      size={32}
                      className='-mr-1.5 text-tertiary'
                      aria-label={`Jep detyrë për ${person.fullName}`}
                      onClick={() => setGiving({ assigneeId: person.id })}
                    >
                      <IconPlus size={18} />
                    </ActionIcon>
                  </Box>
                  <Box
                    component='ul'
                    className='mt-3.5 divide-y divide-line border-t border-line'
                  >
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
                            size={32}
                            className='-mr-1.5 -mt-1 text-tertiary'
                            aria-label={`Fshi «${task.title}»`}
                            onClick={() => setDeleting(task)}
                          >
                            <IconTrash size={16} />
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
