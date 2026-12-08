import { Textarea } from '@mantine/core';
import { useState } from 'react';
import { FormModal } from '@/components/common';
import { useUpdateDuties } from '../../queries';
import { type Close, submit, trim } from '../../shared/form';

export const DutiesModal = ({
  opened,
  onClose,
  employeeId,
  duties,
}: Close & { employeeId: number; duties: string[] }) => {
  const save = useUpdateDuties(employeeId);
  const [text, setText] = useState(duties.join('\n'));
  const lines = text.split('\n').map(trim).filter(Boolean);
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Përgjegjësitë'
      submitLabel='Ruaj'
      submitColor='navy'
      loading={save.isPending}
      disabled={lines.length > 12 || lines.some((l) => l.length > 300)}
      summary={`${lines.length} përgjegjësi. Një për rresht, deri në 12.`}
      onSubmit={submit(() => save.mutate(lines, { onSuccess: onClose }))}
    >
      <Textarea
        label='Një përgjegjësi për rresht'
        autosize
        minRows={6}
        value={text}
        onChange={(e) => setText(e.currentTarget.value)}
      />
    </FormModal>
  );
};
