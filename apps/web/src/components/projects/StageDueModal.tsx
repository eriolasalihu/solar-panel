import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useChangeStageDue } from '@/api/queries';
import { DayInput, FormModal } from '@/components/common';
import { PROJECT_ACTIONS, STAGE_BY_KEY } from '@/config';
import type { IProjectDetail } from '@/interfaces';
import { stageDueSchema, type StageDueFormValues } from '@/schema';
import { formatDayLabel } from '@/utils';

type StageDueModalProps = {
  project: IProjectDetail;
  opened: boolean;
  onClose: () => void;
};

/** "Ndrysho afatin": when the current stage should be finished. */
const StageDueModal = ({ project, opened, onClose }: StageDueModalProps) => {
  const update = useChangeStageDue();
  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<StageDueFormValues>({
    resolver: zodResolver(stageDueSchema),
    defaultValues: { stageDueAt: project.stageDueAt },
  });

  useEffect(() => {
    if (opened) reset({ stageDueAt: project.stageDueAt });
  }, [opened, project.stageDueAt, reset]);

  const stage = STAGE_BY_KEY[project.stage].label;
  const due = watch('stageDueAt');

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title={PROJECT_ACTIONS.changeDue}
      size='md'
      onSubmit={(e) =>
        void handleSubmit(
          (v) =>
            v.stageDueAt &&
            update.mutate(
              {
                id: project.id,
                stage: project.stage,
                stageDueAt: v.stageDueAt,
              },
              { onSuccess: onClose },
            ),
        )(e)
      }
      submitLabel='Ruaj afatin'
      summary={
        due
          ? `Faza "${stage}" duhet të përfundojë ${formatDayLabel(due)}.`
          : 'Zgjidhni datën.'
      }
      loading={update.isPending}
    >
      <Controller
        control={control}
        name='stageDueAt'
        render={({ field }) => (
          <DayInput
            label={`Kur duhet të përfundojë faza "${stage}"?`}
            withAsterisk
            value={field.value}
            onChange={field.onChange}
            error={errors.stageDueAt?.message}
          />
        )}
      />
    </FormModal>
  );
};

export default StageDueModal;
