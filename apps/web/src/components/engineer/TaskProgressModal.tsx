import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@mantine/core';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { FormModal } from '@/components/common';
import { ENGINEER_BUTTON } from '@/config';
import type { IEngineerTask } from '@/interfaces';
import { taskProgressSchema, type TaskProgressFormValues } from '@/schema';
import { formatNumber, parseDecimal } from '@/utils';
import { DecimalInput } from '@/components/engineer';

type TaskProgressModalProps = {
  /** The measured item; the sheet is open while it is set. */
  task: IEngineerTask | null;
  onClose: () => void;
  /** The amount done, and the whole (it can be corrected here). */
  onSave: (progress: number, target: number) => void;
  loading: boolean;
};

/** "Kanali: sa metra janë kryer?" — or all of it with one tap. */
const TaskProgressModal = ({
  task,
  onClose,
  onSave,
  loading,
}: TaskProgressModalProps) => {
  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<TaskProgressFormValues>({
    resolver: zodResolver(taskProgressSchema),
    defaultValues: { progress: '', target: '' },
  });

  useEffect(() => {
    if (task) {
      reset({
        progress: formatNumber(task.progress ?? 0),
        target: task.target === null ? '' : formatNumber(task.target),
      });
    }
  }, [task, reset]);

  const unit = task?.unit ?? '';
  const amount = parseDecimal(watch('progress'));
  const target = parseDecimal(watch('target')) ?? task?.target ?? 0;

  return (
    <FormModal
      opened={task !== null}
      onClose={onClose}
      title={task ? `${task.label}: sa është kryer?` : ''}
      size='md'
      onSubmit={(e) =>
        void handleSubmit((v) =>
          onSave(parseDecimal(v.progress) ?? 0, parseDecimal(v.target) ?? 0),
        )(e)
      }
      submitLabel='Ruaj'
      submitColor={ENGINEER_BUTTON.ink.color}
      summary={
        amount !== null &&
        (amount >= target
          ? `${task?.label ?? ''} shënohet e kryer.`
          : `Mbeten ${formatNumber(target - amount)} ${unit}.`)
      }
      loading={loading}
    >
      <Controller
        control={control}
        name='progress'
        render={({ field }) => (
          <DecimalInput
            label={`Sa ${unit} janë kryer?`}
            description={`Nga ${formatNumber(target)} ${unit} gjithsej.`}
            rightSection={unit}
            decimals={0}
            data-autofocus
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            error={errors.progress?.message}
          />
        )}
      />
      <Controller
        control={control}
        name='target'
        render={({ field }) => (
          <DecimalInput
            label={`Sa ${unit} janë gjithsej?`}
            description='Ndryshoje nëse puna doli më e madhe ose më e vogël.'
            rightSection={unit}
            decimals={2}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            error={errors.target?.message}
          />
        )}
      />
      <Button
        size='lg'
        variant='light'
        {...ENGINEER_BUTTON.inkText}
        disabled={target <= 0}
        onClick={() => onSave(target, target)}
        loading={loading}
      >
        E gjitha: {formatNumber(target)} {unit}
      </Button>
    </FormModal>
  );
};

export default TaskProgressModal;
