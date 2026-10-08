import { zodResolver } from '@hookform/resolvers/zod';
import { Select, TextInput } from '@mantine/core';
import { TimeInput } from '@mantine/dates';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useCreateAgendaItem } from '@/api/queries';
import { FormModal } from '@/components/common';
import { EVENT_KIND_OPTIONS } from '@/config';
import type { IEngineerProject } from '@/interfaces';
import { agendaSchema, type AgendaFormValues } from '@/schema';

type AgendaFormModalProps = {
  opened: boolean;
  onClose: () => void;
  projects: IEngineerProject[];
};

/** The next full hour, "15:00". */
const nextHour = () =>
  `${String((new Date().getHours() + 1) % 24).padStart(2, '0')}:00`;

const emptyValues = (): AgendaFormValues => ({
  time: nextHour(),
  title: '',
  detail: '',
  projectId: '',
  kind: '',
});

/**
 * "+ Shto në agjendë": the project, an hour and what it is; it goes into
 * the project's plan for today. The kind is optional.
 */
const AgendaFormModal = ({
  opened,
  onClose,
  projects,
}: AgendaFormModalProps) => {
  const create = useCreateAgendaItem();
  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<AgendaFormValues>({
    resolver: zodResolver(agendaSchema),
    defaultValues: emptyValues(),
  });

  useEffect(() => {
    if (opened) reset(emptyValues());
  }, [opened, reset]);

  const [time, title, projectId] = watch(['time', 'title', 'projectId']);
  const project = projects.find((p) => String(p.id) === projectId);

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Shto në agjendë'
      size='md'
      onSubmit={(e) =>
        void handleSubmit((v) =>
          create.mutate(
            {
              projectId: Number(v.projectId),
              time: v.time,
              title: v.title.trim(),
              detail: v.detail.trim(),
              kind: v.kind || undefined,
            },
            { onSuccess: onClose },
          ),
        )(e)
      }
      submitLabel='Shto në agjendë'
      summary={
        title.trim() && project
          ? `Sot në ${time}: ${title.trim()} · ${project.name}.`
          : 'Zgjidh projektin, orën dhe shkruaj çka është.'
      }
      loading={create.isPending}
    >
      <Controller
        control={control}
        name='projectId'
        render={({ field }) => (
          <Select
            size='md'
            label='Për cilin projekt?'
            placeholder='Zgjidh projektin'
            withAsterisk
            searchable
            data={projects
              .filter((p) => !p.finished)
              .map((p) => ({ value: String(p.id), label: p.name }))}
            value={field.value || null}
            onChange={(v) => field.onChange(v ?? '')}
            error={errors.projectId?.message}
          />
        )}
      />
      <TimeInput
        size='md'
        label='Në çfarë ore?'
        withAsterisk
        {...register('time')}
        error={errors.time?.message}
      />
      <TextInput
        size='md'
        label='Çka është?'
        placeholder='p.sh. Thirrje me KEDS'
        withAsterisk
        {...register('title')}
        error={errors.title?.message}
      />
      <TextInput
        size='md'
        label='Shënim (nuk është i detyrueshëm)'
        placeholder='p.sh. Sill njehsorin'
        {...register('detail')}
        error={errors.detail?.message}
      />
      <Controller
        control={control}
        name='kind'
        render={({ field }) => (
          <Select
            size='md'
            label='Lloji (nuk është i detyrueshëm)'
            placeholder='Zgjidh llojin'
            clearable
            data={EVENT_KIND_OPTIONS}
            value={field.value || null}
            onChange={(v) => field.onChange(v ?? '')}
          />
        )}
      />
    </FormModal>
  );
};

export default AgendaFormModal;
