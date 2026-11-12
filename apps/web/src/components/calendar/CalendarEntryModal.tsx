import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Button, Select, Textarea, TextInput } from '@mantine/core';
import { TimeInput } from '@mantine/dates';
import { IconTrash } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  useCreateCalendarEntry,
  useDeleteCalendarEntry,
  useProjects,
  useUpdateCalendarEntry,
} from '@/api/queries';
import { ConfirmModal, DayInput, FormModal } from '@/components/common';
import { CALENDAR_CATEGORIES, CALENDAR_CATEGORY_OPTIONS } from '@/config';
import {
  DealOutcome,
  type CalendarEntryPayload,
  type ICalendarItem,
} from '@/interfaces';
import { calendarEntrySchema, type CalendarEntryFormValues } from '@/schema';
import { calendarHours, emptyToNull, formatDayLabel } from '@/utils';

type CalendarEntryModalProps = {
  opened: boolean;
  onClose: () => void;
  /** An ENTRY item to edit; without it the form adds a new one. */
  item?: ICalendarItem | null;
  /** The day a new entry starts on ('yyyy-MM-dd'): the selected day. */
  day: string;
};

const toFormValues = (
  day: string,
  item?: ICalendarItem | null,
): CalendarEntryFormValues => ({
  title: item?.title ?? '',
  date: item?.date ?? day,
  time: item?.time ?? '',
  endTime: item?.endTime ?? '',
  category: item?.category ?? 'MEETING',
  projectId: item?.project ? String(item.project.id) : '',
  note: item?.entry?.note ?? '',
});

const toPayload = (v: CalendarEntryFormValues): CalendarEntryPayload => ({
  title: v.title.trim(),
  date: v.date ?? '',
  time: v.time || null,
  // An end hour only goes with a start hour (the schema checks it).
  endTime: (v.time && v.endTime) || null,
  category: v.category,
  note: emptyToNull(v.note),
  projectId: v.projectId ? Number(v.projectId) : null,
});

/**
 * "Shto në kalendar" / editing an entry: a title and a day, optionally an
 * hour, the kind, a project and a note. Only entries added here can be
 * changed; everything else is edited in its own module.
 */
const CalendarEntryModal = ({
  opened,
  onClose,
  item,
  day,
}: CalendarEntryModalProps) => {
  const entryId = item?.entry?.id;
  const { data: projects = [] } = useProjects({}, opened);
  const create = useCreateCalendarEntry();
  const update = useUpdateCalendarEntry();
  const remove = useDeleteCalendarEntry();
  const [confirming, setConfirming] = useState(false);

  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<CalendarEntryFormValues>({
    resolver: zodResolver(calendarEntrySchema),
    defaultValues: toFormValues(day, item),
  });

  useEffect(() => {
    if (opened) reset(toFormValues(day, item));
  }, [opened, day, item, reset]);

  // Open projects, plus the entry's own one if it has closed since.
  const projectOptions = projects
    .filter((p) => p.outcome === DealOutcome.OPEN || p.id === item?.project?.id)
    .map((p) => ({ value: String(p.id), label: p.title }));

  const v = watch();
  const hours = calendarHours({
    time: v.time || null,
    endTime: v.endTime || null,
  });
  const summary =
    v.title.trim() && v.date
      ? `${CALENDAR_CATEGORIES[v.category].label}: ${v.title.trim()}, ${formatDayLabel(
          v.date,
        )}${hours ? ` në ${hours}` : ', gjithë ditën'}.`
      : 'Shkruani çka është dhe zgjidhni ditën.';

  const onSubmit = (values: CalendarEntryFormValues) => {
    const payload = toPayload(values);
    if (entryId) {
      update.mutate({ id: entryId, payload }, { onSuccess: onClose });
    } else {
      create.mutate(payload, { onSuccess: onClose });
    }
  };

  return (
    <>
      <FormModal
        opened={opened}
        onClose={onClose}
        title={entryId ? 'Ndrysho në kalendar' : 'Shto në kalendar'}
        size='md'
        onSubmit={(e) => void handleSubmit(onSubmit)(e)}
        submitLabel={entryId ? 'Ruaj' : 'Shto në kalendar'}
        summary={summary}
        loading={create.isPending || update.isPending}
      >
        <TextInput
          size='md'
          label='Titulli'
          placeholder='p.sh. Takim me KEDS'
          withAsterisk
          data-autofocus
          {...register('title')}
          error={errors.title?.message}
        />
        <Controller
          control={control}
          name='date'
          render={({ field }) => (
            <DayInput
              label='Data'
              withAsterisk
              value={field.value}
              onChange={field.onChange}
              error={errors.date?.message}
            />
          )}
        />
        <Box className='grid grid-cols-2 gap-3'>
          <TimeInput
            size='md'
            label='Ora'
            description='Bosh = gjithë ditën'
            {...register('time')}
            error={errors.time?.message}
          />
          <TimeInput
            size='md'
            label='Ora e mbarimit'
            description='Nuk është e detyrueshme'
            {...register('endTime')}
            error={errors.endTime?.message}
          />
        </Box>
        <Controller
          control={control}
          name='category'
          render={({ field }) => (
            <Select
              size='md'
              label='Lloji'
              allowDeselect={false}
              data={CALENDAR_CATEGORY_OPTIONS}
              value={field.value}
              onChange={(value) => value && field.onChange(value)}
            />
          )}
        />
        <Controller
          control={control}
          name='projectId'
          render={({ field }) => (
            <Select
              size='md'
              label='Projekti (nuk është i detyrueshëm)'
              placeholder='Zgjidhni projektin'
              searchable
              clearable
              nothingFoundMessage='Nuk u gjet asnjë projekt'
              data={projectOptions}
              value={field.value || null}
              onChange={(value) => field.onChange(value ?? '')}
            />
          )}
        />
        <Textarea
          size='md'
          label='Shënim (nuk është i detyrueshëm)'
          autosize
          minRows={2}
          maxRows={6}
          {...register('note')}
          error={errors.note?.message}
        />
        {entryId && (
          <Button
            size='md'
            variant='subtle'
            color='danger'
            leftSection={<IconTrash size={20} aria-hidden />}
            onClick={() => setConfirming(true)}
            className='self-start'
          >
            Fshije
          </Button>
        )}
      </FormModal>

      <ConfirmModal
        opened={confirming}
        title='Fshi nga kalendari'
        submitLabel='Po, fshije'
        message={`Të fshihet "${item?.title}" nga kalendari?`}
        loading={remove.isPending}
        onClose={() => setConfirming(false)}
        onConfirm={() =>
          entryId &&
          remove.mutate(entryId, {
            onSuccess: onClose,
            onSettled: () => setConfirming(false),
          })
        }
      />
    </>
  );
};

export default CalendarEntryModal;
