import { Box, TextInput } from '@mantine/core';
import { useState } from 'react';
import { DayInput, FormModal } from '@/components/common';
import { useAddBonus } from '../../queries';
import { type Close, submit } from '../../shared/form';
import { cents } from './payText';
import { EuroInput } from '.';

export const BonusModal = ({
  opened,
  onClose,
  employeeId,
  today,
}: Close & { employeeId: number; today: string }) => {
  const add = useAddBonus(employeeId);
  const [amount, setAmount] = useState<string | number>('');
  const [paidOn, setPaidOn] = useState<string | null>(today);
  const [reason, setReason] = useState('');
  const value = cents(amount);
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Shto bonus'
      submitLabel='Shto bonusin'
      submitColor='navy'
      loading={add.isPending}
      disabled={!value || value <= 0 || !paidOn || reason.trim().length < 2}
      onSubmit={submit(
        () =>
          value &&
          paidOn &&
          add.mutate(
            { amountCents: value, paidOn, reason: reason.trim() },
            { onSuccess: onClose },
          ),
      )}
    >
      <Box className='grid gap-4 sm:grid-cols-2'>
        <EuroInput label='Shuma' value={amount} onChange={setAmount} />
        <DayInput label='Data' required value={paidOn} onChange={setPaidOn} />
      </Box>
      <TextInput
        label='Arsyeja'
        required
        placeholder='p.sh. Projekti u dorëzua në kohë'
        value={reason}
        onChange={(e) => setReason(e.currentTarget.value)}
      />
    </FormModal>
  );
};
