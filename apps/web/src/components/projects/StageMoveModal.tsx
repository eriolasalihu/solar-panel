import { zodResolver } from '@hookform/resolvers/zod';
import { Textarea } from '@mantine/core';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { DayInput, FormModal } from '@/components/common';
import { toneToMantine } from '@/config';
import { stageMoveSchema, type StageMoveFormValues } from '@/schema';
import { formatDayLabel } from '@/utils';

type StageMoveModalProps = {
  opened: boolean;
  onClose: () => void;
  /** The next stage's name. */
  nextLabel: string;
  /** Moving on although the checklist isn't done: asks for a reason. */
  force: boolean;
  /** "3 nga 7". */
  progress: string;
  loading: boolean;
  onConfirm: (move: { stageDueAt: string | null; reason?: string }) => void;
};

/**
 * Confirms "Kalo te faza tjetër" and asks for the new stage's deadline.
 * "Kalo gjithsesi…" also needs a reason, kept in the project's history.
 */
const StageMoveModal = ({
  opened,
  onClose,
  nextLabel,
  force,
  progress,
  loading,
  onConfirm,
}: StageMoveModalProps) => {
  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<StageMoveFormValues>({
    resolver: zodResolver(stageMoveSchema),
    defaultValues: { force, stageDueAt: null, reason: '' },
  });

  useEffect(() => {
    if (opened) reset({ force, stageDueAt: null, reason: '' });
  }, [opened, force, reset]);

  const due = watch('stageDueAt');
  const summary = [
    `Projekti kalon te "${nextLabel}"`,
    due ? `me afat ${formatDayLabel(due)}.` : 'pa afat.',
    force && `Lista e kontrollit është ${progress}; arsyeja ruhet në historik.`,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title={force ? 'Kalo pa plotësuar listën' : `Kalo te "${nextLabel}"`}
      size='md'
      onSubmit={(e) =>
        void handleSubmit((v) =>
          onConfirm({
            stageDueAt: v.stageDueAt,
            reason: force ? v.reason.trim() : undefined,
          }),
        )(e)
      }
      submitLabel={`Kalo te "${nextLabel}"`}
      submitColor={force ? toneToMantine('warning') : undefined}
      summary={summary}
      loading={loading}
    >
      <Controller
        control={control}
        name='stageDueAt'
        render={({ field }) => (
          <DayInput
            label={`Kur duhet të përfundojë "${nextLabel}"?`}
            description='Nuk është e detyrueshme, por ndihmon të shihen vonesat.'
            clearable
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      {force && (
        <Textarea
          size='md'
          label='Pse kalon pa e plotësuar listën?'
          placeholder='p.sh. Klienti e solli kontratën me vete, e skanojmë nesër.'
          withAsterisk
          autosize
          minRows={3}
          {...register('reason')}
          error={errors.reason?.message}
        />
      )}
    </FormModal>
  );
};

export default StageMoveModal;
