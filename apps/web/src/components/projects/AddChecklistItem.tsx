import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Button, TextInput } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useForm } from 'react-hook-form';
import { PROJECT_ACTIONS } from '@/config';
import { checklistItemSchema, type ChecklistItemFormValues } from '@/schema';

type AddChecklistItemProps = {
  /** e.g. "Instalimi", for the field's name. */
  stageLabel: string;
  adding: boolean;
  onAdd: (label: string, onSuccess: () => void) => void;
};

/** "Shto pikë": a new item at the end of a stage's list. */
const AddChecklistItem = ({
  stageLabel,
  adding,
  onAdd,
}: AddChecklistItemProps) => {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChecklistItemFormValues>({
    resolver: zodResolver(checklistItemSchema),
    defaultValues: { label: '' },
  });

  return (
    <Box
      component='form'
      noValidate
      onSubmit={(e) =>
        void handleSubmit((v) => onAdd(v.label.trim(), () => reset()))(e)
      }
      className='flex flex-col gap-2 sm:flex-row sm:items-start'
    >
      <TextInput
        size='md'
        className='flex-1'
        aria-label={`Pikë e re për «${stageLabel}»`}
        placeholder='Pikë e re në listë'
        enterKeyHint='done'
        {...register('label')}
        error={errors.label?.message}
      />
      <Button
        type='submit'
        size='md'
        variant='light'
        loading={adding}
        leftSection={<IconPlus size={20} aria-hidden />}
      >
        {PROJECT_ACTIONS.addItem}
      </Button>
    </Box>
  );
};

export default AddChecklistItem;
