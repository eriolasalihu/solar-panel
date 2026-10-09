import {
  ActionIcon,
  Box,
  Button,
  Checkbox,
  Select,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { format } from 'date-fns';
import { useState } from 'react';
import {
  useCreateTask,
  useDeleteTask,
  useEmployees,
  useUpdateTask,
} from '@/api/queries';
import { ConfirmModal, PersonAvatar } from '@/components/common';
import type { ITask } from '@/interfaces';
import { formatDate, isOverdue } from '@/utils';

type TaskListProps = {
  tasks: ITask[];
  /** New tasks are linked to this deal. */
  projectId?: number;
  /** Show which deal each task belongs to (for lists across deals). */
  showDeal?: boolean;
  emptyText?: string;
  /** Hide the quick-add row. */
  readOnly?: boolean;
};

// Tick-off list of tasks with an inline "add task" row.
const TaskList = ({
  tasks,
  projectId,
  showDeal = false,
  emptyText = 'Nuk ka detyra.',
  readOnly = false,
}: TaskListProps) => {
  const { data: employees = [] } = useEmployees();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const createTask = useCreateTask();

  const [title, setTitle] = useState('');
  const [assigneeId, setAssigneeId] = useState<string | null>(null);
  const [dueDate, setDueDate] = useState<Date | null>(null);
  const [deleting, setDeleting] = useState<ITask | null>(null);

  const add = () => {
    if (!title.trim()) return;
    createTask.mutate(
      {
        title: title.trim(),
        assigneeId: assigneeId ? Number(assigneeId) : null,
        dueDate: dueDate ? format(dueDate, 'yyyy-MM-dd') : null,
        projectId: projectId ?? null,
      },
      {
        onSuccess: () => {
          setTitle('');
          setAssigneeId(null);
          setDueDate(null);
        },
      },
    );
  };

  return (
    <Box>
      {tasks.length === 0 ? (
        <Text className='text-sm text-secondary'>{emptyText}</Text>
      ) : (
        <Box component='ul' className='flex flex-col divide-y divide-line'>
          {tasks.map((task) => {
            const overdue = isOverdue(task);
            return (
              <Box
                component='li'
                key={task.id}
                className='group flex items-start gap-3 py-2.5'
              >
                <Checkbox
                  mt={2}
                  checked={Boolean(task.doneAt)}
                  aria-label={`Kryer: ${task.title}`}
                  onChange={(e) =>
                    updateTask.mutate({
                      id: task.id,
                      payload: { done: e.currentTarget.checked },
                    })
                  }
                />
                <Box className='min-w-0 flex-1'>
                  <Text
                    className={`text-sm ${task.doneAt ? 'text-tertiary line-through' : 'text-default'}`}
                  >
                    {task.title}
                  </Text>
                  <Text
                    className={`text-xs ${overdue ? 'font-medium text-danger-fg' : 'text-secondary'}`}
                  >
                    {[
                      task.dueDate &&
                        `${overdue ? 'Me vonesë · ' : 'Afati '}${formatDate(task.dueDate, 'd MMM')}`,
                      showDeal && task.project?.title,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Pa afat'}
                  </Text>
                </Box>
                {overdue && <span className='sr-only'>Me vonesë</span>}
                <PersonAvatar person={task.assignee} size={24} />
                {!readOnly && (
                  <Tooltip label='Fshi detyrën'>
                    <ActionIcon
                      variant='subtle'
                      color='neutral'
                      size='sm'
                      className='opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100'
                      aria-label={`Fshi ${task.title}`}
                      onClick={() => setDeleting(task)}
                    >
                      <IconTrash size={14} />
                    </ActionIcon>
                  </Tooltip>
                )}
              </Box>
            );
          })}
        </Box>
      )}

      {!readOnly && (
        <Box
          component='form'
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
          className='mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_140px_130px_auto]'
        >
          <TextInput
            size='xs'
            placeholder='Shto një detyrë…'
            aria-label='Detyrë e re'
            value={title}
            onChange={(e) => setTitle(e.currentTarget.value)}
          />
          <Select
            size='xs'
            placeholder='Kush'
            aria-label='Përgjegjësi'
            clearable
            data={employees.map((e) => ({
              value: String(e.id),
              label: e.fullName,
            }))}
            value={assigneeId}
            onChange={setAssigneeId}
          />
          <DateInput
            size='xs'
            placeholder='Afati'
            aria-label='Afati'
            valueFormat='D MMM'
            clearable
            value={dueDate}
            onChange={(v) => setDueDate(v ? new Date(v) : null)}
          />
          <Button
            type='submit'
            size='xs'
            variant='light'
            leftSection={<IconPlus size={14} />}
            disabled={!title.trim()}
            loading={createTask.isPending}
          >
            Shto
          </Button>
        </Box>
      )}

      <ConfirmModal
        opened={deleting !== null}
        title='Fshi detyrën'
        message={`Të fshihet detyra «${deleting?.title ?? ''}»? Mund ta rikthesh nga Koshi brenda 30 ditëve.`}
        confirmLabel='Po, fshije'
        loading={deleteTask.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          deleteTask.mutate(deleting.id, { onSettled: () => setDeleting(null) })
        }
      />
    </Box>
  );
};

export default TaskList;
