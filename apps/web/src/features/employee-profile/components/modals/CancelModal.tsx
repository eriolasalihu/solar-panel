import { Textarea } from '@mantine/core';
import { useState } from 'react';
import { FormModal } from '@/components/common';
import {
  useCancelBonus,
  useCancelCertificate,
  useCancelContract,
  useCancelDocument,
  useCancelEducation,
  useCancelSalary,
} from '../../queries';
import { submit, trim } from '../../shared/form';

export type CancelTarget = {
  what:
    'document' | 'contract' | 'education' | 'salary' | 'bonus' | 'certificate';
  id: number;
  name: string;
};

export const CancelModal = ({
  target,
  onClose,
}: {
  target: CancelTarget | null;
  onClose: () => void;
}) => {
  const doc = useCancelDocument();
  const contract = useCancelContract();
  const education = useCancelEducation();
  const salary = useCancelSalary();
  const bonus = useCancelBonus();
  const certificate = useCancelCertificate();
  const [note, setNote] = useState('');
  const mutation = {
    document: doc,
    contract,
    education,
    salary,
    bonus,
    certificate,
  }[target?.what ?? 'education'];
  const close = () => {
    setNote('');
    onClose();
  };
  return (
    <FormModal
      opened={Boolean(target)}
      onClose={close}
      title='Anulo'
      submitLabel='Anulo rreshtin'
      submitColor='danger'
      cancelLabel='Mbyll'
      loading={mutation.isPending}
      disabled={trim(note).length < 3}
      summary={`«${target?.name ?? ''}» nuk fshihet: mbetet në historik si e anuluar.`}
      onSubmit={submit(
        () =>
          target &&
          mutation.mutate(
            { id: target.id, note: trim(note) },
            { onSuccess: close },
          ),
      )}
    >
      <Textarea
        label='Pse anulohet'
        required
        autosize
        minRows={2}
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
      />
    </FormModal>
  );
};
