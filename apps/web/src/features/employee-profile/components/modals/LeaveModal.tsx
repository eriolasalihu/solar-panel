import { Textarea } from '@mantine/core';
import { useState } from 'react';
import { DayInput, FormModal } from '@/components/common';
import { useLeaveCompany } from '../../queries';
import { type Close, submit, trim } from '../../shared/form';

export const LeaveModal = ({
  opened,
  onClose,
  employeeId,
  fullName,
  today,
}: Close & { employeeId: number; fullName: string; today: string }) => {
  const leave = useLeaveCompany(employeeId);
  const [leftOn, setLeftOn] = useState<string | null>(today);
  const [note, setNote] = useState('');
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Shëno si të larguar'
      submitLabel='Shëno si të larguar'
      submitColor='danger'
      loading={leave.isPending}
      disabled={!leftOn}
      summary={`${fullName} del nga lista e aktivëve. Profili, kontratat dhe dokumentet mbeten.`}
      onSubmit={submit(
        () =>
          leftOn &&
          leave.mutate(
            { leftOn, note: trim(note) || undefined },
            { onSuccess: onClose },
          ),
      )}
    >
      <DayInput
        label='Dita e fundit e punës'
        required
        value={leftOn}
        onChange={setLeftOn}
      />
      <Textarea
        label='Shënim'
        placeholder='Opsionale'
        autosize
        minRows={2}
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
      />
    </FormModal>
  );
};
