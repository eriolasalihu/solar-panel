import { Box, FileInput, TextInput } from '@mantine/core';
import { IconPaperclip } from '@tabler/icons-react';
import { useState } from 'react';
import { DayInput, FormModal } from '@/components/common';
import { useAddSalary } from '../../queries';
import { ACCEPT, type Close, submit } from '../../shared/form';
import { cents } from './payText';
import { EuroInput } from '.';

export const SalaryModal = ({
  opened,
  onClose,
  employeeId,
  today,
}: Close & { employeeId: number; today: string }) => {
  const add = useAddSalary(employeeId);
  const [amount, setAmount] = useState<string | number>('');
  const [fromOn, setFromOn] = useState<string | null>(today);
  const [reason, setReason] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const value = cents(amount);
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Ndrysho pagën'
      submitLabel='Ruaj ndryshimin'
      submitColor='navy'
      loading={add.isPending}
      disabled={!value || value <= 0 || !fromOn || reason.trim().length < 2}
      summary='Paga e vjetër mbetet në histori. Financa → Pagat merr pagën e re nga data e saj.'
      onSubmit={submit(
        () =>
          value &&
          fromOn &&
          add.mutate(
            {
              input: { grossCents: value, fromOn, reason: reason.trim() },
              file,
            },
            { onSuccess: onClose },
          ),
      )}
    >
      <Box className='grid gap-4 sm:grid-cols-2'>
        <EuroInput
          label='Paga bruto në muaj'
          value={amount}
          onChange={setAmount}
        />
        <DayInput
          label='Nga data'
          required
          value={fromOn}
          onChange={setFromOn}
        />
      </Box>
      <TextInput
        label='Arsyeja'
        required
        placeholder='p.sh. Rritje vjetore'
        value={reason}
        onChange={(e) => setReason(e.currentTarget.value)}
      />
      <FileInput
        label='Aneksi i kontratës'
        placeholder='Opsionale · PDF ose foto'
        accept={ACCEPT}
        clearable
        leftSection={<IconPaperclip size={16} aria-hidden />}
        value={file}
        onChange={setFile}
      />
    </FormModal>
  );
};
