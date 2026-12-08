import { Box, FileInput } from '@mantine/core';
import { IconPaperclip } from '@tabler/icons-react';
import { useState } from 'react';
import { DayInput, FormModal } from '@/components/common';
import { useAddAbsence } from '../../queries';
import { longDay } from '../../shared/profileText';
import { PAPER_ACCEPT, type Close, submit } from '../../shared/form';

export const SickModal = ({
  opened,
  onClose,
  employeeId,
  today,
}: Close & { employeeId: number; today: string }) => {
  const [toOn, setToOn] = useState<string | null>(today);
  const [paper, setPaper] = useState<File | null>(null);
  const save = useAddAbsence(employeeId, 'U ruajt. Pronarët u njoftuan.');
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      size='md'
      title='Jam i sëmurë'
      submitLabel='Ruaj'
      submitColor='navy'
      loading={save.isPending}
      disabled={!toOn || toOn < today}
      summary='Ruhet menjëherë dhe pronarët njoftohen. Nuk shkruhet asnjë diagnozë.'
      onSubmit={submit(
        () =>
          toOn &&
          save.mutate(
            {
              input: { kind: 'MJEKESOR', fromOn: today, toOn },
              file: paper,
            },
            { onSuccess: onClose },
          ),
      )}
    >
      <Box className='text-body text-secondary'>Nga sot, {longDay(today)}.</Box>
      <DayInput
        label='Deri më'
        required
        value={toOn}
        minDate={new Date(`${today}T00:00:00`)}
        onChange={setToOn}
      />
      <FileInput
        label='Foto e raportit të mjekut'
        description='Opsionale; mund ta shtoni më vonë.'
        placeholder='Zgjidh foton'
        leftSection={<IconPaperclip size={16} aria-hidden />}
        accept={PAPER_ACCEPT}
        capture='environment'
        clearable
        value={paper}
        onChange={setPaper}
      />
    </FormModal>
  );
};
