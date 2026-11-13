import {
  ActionIcon,
  Box,
  Button,
  Collapse,
  Text,
  UnstyledButton,
} from '@mantine/core';
import { IconCheck, IconPlus, IconTrash } from '@tabler/icons-react';
import { useState, type ReactNode } from 'react';
import { useDeleteTask, useGivenTasks, useUpdateTask } from '@/api/queries';
import { ConfirmModal, Panel, PersonAvatar } from '@/components/common';
import { useTaskAccess } from '@/hooks';
import type { ITask } from '@/interfaces';
import { isOverdue, pluralize } from '@/utils';
import AssignTaskModal from './AssignTaskModal';
import TaskRow from './TaskRow';
import TaskToggleConfirm from './TaskToggleConfirm';

type Person = NonNullable<ITask['assignee']>;

/**
 * One person's tasks: who, how many are open and late, "+" for a new one,
 * the open tasks, and the done ones folded under "✓ N të kryera" (open
 * the fold to untick or delete one).
 */
const PersonTasks = ({
  person,
  tasks,
  onGive,
  row,
}: {
  person: Person;
  tasks: ITask[];
  onGive: () => void;
  row: (task: ITask) => ReactNode;
}) => {
  const [showDone, setShowDone] = useState(false);
  const open = tasks.filter((t) => t.doneAt === null);
  const done = tasks.filter((t) => t.doneAt !== null);
  const late = tasks.filter((t) => isOverdue(t)).length;
  return (
    <Box
      component='section'
      aria-label={person.fullName}
      className='rounded-tile bg-surface-muted px-4 pb-1 pt-4 sm:px-[18px] sm:pt-[18px]'
    >
      <Box className='flex items-center gap-3'>
        <PersonAvatar person={person} size={38} />
        <Box className='min-w-0 flex-1'>
          <Text className='truncate text-lead font-bold text-default'>
            {person.fullName}
          </Text>
          <Text className='text-sub text-secondary'>
            {open.length === 0
              ? 'Të gjitha të kryera'
              : pluralize(open.length, 'e hapur', 'të hapura')}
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
          onClick={onGive}
        >
          <IconPlus size={18} />
        </ActionIcon>
      </Box>
      {open.length > 0 && (
        <Box
          component='ul'
          className='mt-3.5 divide-y divide-line border-t border-line'
        >
          {open.map(row)}
        </Box>
      )}
      {done.length > 0 && (
        <Box className='mt-3.5 border-t border-line pb-2 pt-1.5'>
          <UnstyledButton
            onClick={() => setShowDone((v) => !v)}
            aria-expanded={showDone}
            className='flex min-h-[40px] w-full items-center gap-2 rounded-lg text-sub font-semibold text-primary-fg hover:text-default focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
          >
            <IconCheck size={16} stroke={2.2} aria-hidden />
            {pluralize(done.length, 'e kryer', 'të kryera')}
          </UnstyledButton>
          <Collapse in={showDone}>
            <Box component='ul' className='divide-y divide-line'>
              {done.map(row)}
            </Box>
          </Collapse>
        </Box>
      )}
    </Box>
  );
};

/**
 * "Detyrat që keni dhënë" on the owners' Sot (Edon, Vigan): every task
 * they gave, by person, with how many are open and late; the open ones,
 * then those done in the last week under a fold. "Jep detyrë" gives a new
 * one. Only for the owners (useTaskAccess).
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
  const groups = new Map<number, { person: Person; tasks: ITask[] }>();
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
  const doneCount = tasks.length - openCount;
  const row = (task: ITask) => (
    <TaskRow
      key={task.id}
      task={task}
      onToggle={setAsking}
      pending={update.isPending && update.variables?.id === task.id}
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
  );

  return (
    <>
      <Panel
        title='Detyrat që keni dhënë'
        description={
          tasks.length === 0
            ? 'Jepni një detyrë dikujt nga ekipi; secili i sheh te «Sot».'
            : `${pluralize(openCount, 'e hapur', 'të hapura')}${lateCount ? ` · ${lateCount} me vonesë` : ''}${doneCount ? ` · ${pluralize(doneCount, 'e kryer', 'të kryera')}` : ''}`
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
            {sorted.map(({ person, tasks: list }) => (
              <PersonTasks
                key={person.id}
                person={person}
                tasks={list}
                onGive={() => setGiving({ assigneeId: person.id })}
                row={row}
              />
            ))}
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
