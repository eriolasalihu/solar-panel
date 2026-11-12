import { zodResolver } from '@hookform/resolvers/zod';
import {
  Box,
  Button,
  SegmentedControl,
  Select,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { TimeInput } from '@mantine/dates';
import { IconTrash } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  useDeleteProjectEvent,
  useProjects,
  useSaveProjectEvent,
} from '@/api/queries';
import { ConfirmModal, DayInput, FormModal } from '@/components/common';
import {
  EVENT_KIND_LABELS,
  EVENT_KIND_OPTIONS,
  EVENT_STATUS_OPTIONS,
} from '@/config';
import {
  DealOutcome,
  ProjectEventKind,
  ProjectEventStatus,
  type IProjectEvent,
} from '@/interfaces';
import { projectEventSchema, type ProjectEventFormValues } from '@/schema';
import { emptyToNull, formatDayLabel, toApiDate } from '@/utils';

type EventFormModalProps = {
  opened: boolean;
  onClose: () => void;
  /** The project it belongs to; without it the form asks which one. */
  projectId?: number;
  /** Set when editing. */
  event?: IProjectEvent;
};

const toFormValues = (
  projectId?: number,
  event?: IProjectEvent,
): ProjectEventFormValues => ({
  projectId: String(event?.projectId ?? projectId ?? ''),
  date: event?.date ?? toApiDate(new Date()),
  time: event?.time ?? '',
  title: event?.title ?? '',
  note: event?.note ?? '',
  kind: event?.kind ?? ProjectEventKind.INSTALL,
  status: event?.status ?? ProjectEventStatus.PLANNED,
});

/**
 * "Shto ditë në plan": a day of work on a project (a visit, an install
 * day, a delivery…). Editing also marks it done or as a problem.
 */
const EventFormModal = ({
  opened,
  onClose,
  projectId,
  event,
}: EventFormModalProps) => {
  const askProject = projectId === undefined && !event;
  const { data: projects = [] } = useProjects({}, opened);
  const save = useSaveProjectEvent();
  const remove = useDeleteProjectEvent();
  const [removing, setRemoving] = useState(false);

  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ProjectEventFormValues>({
    resolver: zodResolver(projectEventSchema),
    defaultValues: toFormValues(projectId, event),
  });

  useEffect(() => {
    if (opened) reset(toFormValues(projectId, event));
  }, [opened, projectId, event, reset]);

  const v = watch();
  const project = projects.find((p) => String(p.id) === v.projectId);
  const summary = v.date
    ? `${EVENT_KIND_LABELS[v.kind]} ${formatDayLabel(v.date)}${v.time ? ` në ${v.time}` : ''}${
        project ? ` · ${project.title}` : ''
      }.`
    : 'Zgjidhni ditën.';

  const onSubmit = (values: ProjectEventFormValues) =>
    save.mutate(
      {
        projectId: Number(values.projectId),
        id: event?.id,
        payload: {
          date: values.date ?? toApiDate(new Date()),
          time: values.time || null,
          title: values.title.trim(),
          note: emptyToNull(values.note),
          kind: values.kind,
          ...(event && { status: values.status }),
        },
      },
      { onSuccess: onClose },
    );

  return (
    <>
      <FormModal
        opened={opened}
        onClose={onClose}
        title={event ? 'Dita në plan' : 'Shto ditë në plan'}
        onSubmit={(e) => void handleSubmit(onSubmit)(e)}
        submitLabel={event ? 'Ruaj' : 'Shto në plan'}
        summary={summary}
        loading={save.isPending}
      >
        {askProject && (
          <Controller
            control={control}
            name='projectId'
            render={({ field }) => (
              <Select
                size='md'
                label='Për cilin projekt?'
                withAsterisk
                searchable
                placeholder='Zgjidhni projektin'
                nothingFoundMessage='Nuk u gjet asnjë projekt'
                data={projects
                  .filter((p) => p.outcome === DealOutcome.OPEN)
                  .map((p) => ({ value: String(p.id), label: p.title }))}
                value={field.value || null}
                onChange={(value) => field.onChange(value ?? '')}
                error={errors.projectId?.message}
              />
            )}
          />
        )}
        {event && (
          <Controller
            control={control}
            name='status'
            render={({ field }) => (
              <Box>
                <Text
                  id='event-status-label'
                  className='pb-1 text-base font-medium text-default'
                >
                  Si shkoi?
                </Text>
                <SegmentedControl
                  aria-labelledby='event-status-label'
                  fullWidth
                  size='md'
                  data={EVENT_STATUS_OPTIONS}
                  value={field.value}
                  onChange={(value) => field.onChange(value)}
                />
              </Box>
            )}
          />
        )}
        <Controller
          control={control}
          name='date'
          render={({ field }) => (
            <DayInput
              label='Cilën ditë?'
              withAsterisk
              value={field.value}
              onChange={field.onChange}
              error={errors.date?.message}
            />
          )}
        />
        <TimeInput
          size='md'
          label='Në çfarë ore? (nuk është e detyrueshme)'
          {...register('time')}
          error={errors.time?.message}
        />
        <Controller
          control={control}
          name='kind'
          render={({ field }) => (
            <Select
              size='md'
              label='Çfarë pune?'
              allowDeselect={false}
              data={EVENT_KIND_OPTIONS}
              value={field.value}
              onChange={(value) => value && field.onChange(value)}
            />
          )}
        />
        <TextInput
          size='md'
          label='Çka do të bëhet?'
          placeholder='p.sh. Montimi i paneleve, dita 2'
          withAsterisk
          {...register('title')}
          error={errors.title?.message}
        />
        <Textarea
          size='md'
          label='Shënim (nuk është e detyrueshme)'
          autosize
          minRows={2}
          {...register('note')}
          error={errors.note?.message}
        />
        {event && (
          <Button
            size='md'
            variant='subtle'
            color='danger'
            leftSection={<IconTrash size={20} aria-hidden />}
            onClick={() => setRemoving(true)}
            className='self-start'
          >
            Hiq nga plani
          </Button>
        )}
      </FormModal>
      <ConfirmModal
        opened={removing && Boolean(event)}
        title='Hiq nga plani'
        message={`Të hiqet «${event?.title ?? ''}» (${event ? formatDayLabel(event.date) : ''}) nga plani i projektit? Mund ta rikthesh nga Koshi brenda 30 ditëve.`}
        submitLabel='Po, hiqe'
        loading={remove.isPending}
        onClose={() => setRemoving(false)}
        onConfirm={() =>
          event &&
          remove.mutate(event.id, {
            onSuccess: onClose,
            onSettled: () => setRemoving(false),
          })
        }
      />
    </>
  );
};

export default EventFormModal;
