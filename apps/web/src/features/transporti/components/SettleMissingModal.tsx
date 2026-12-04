import { SegmentedControl, Text, Textarea } from '@mantine/core';
import { useEffect, useState, type FormEvent } from 'react';
import { FormModal } from '@/components/common';
import type { MissingOutcome } from '../api/transporti';
import { useSettleMissing } from '../queries';

export interface MissingLine {
  lineId: number;
  tripNumber: string;
  productName: string;
  missing: number;
}

/**
 * Pieces that did not arrive stay "në rrugë" until Besi settles them
 * (blueprint §6): they came after all, or they are lost (with the claim).
 */
const SettleMissingModal = ({
  line,
  onClose,
}: {
  line: MissingLine | null;
  onClose: () => void;
}) => {
  const settle = useSettleMissing();
  const [outcome, setOutcome] = useState<MissingOutcome>('ARRITEN');
  const [note, setNote] = useState('');
  useEffect(() => {
    if (!line) return;
    setOutcome('ARRITEN');
    setNote('');
  }, [line]);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!line || note.trim().length < 3) return;
    settle.mutate(
      { lineId: line.lineId, outcome, note: note.trim() },
      { onSuccess: onClose },
    );
  };
  return (
    <FormModal
      opened={!!line}
      onClose={onClose}
      title={`Copat që mungojnë · ${line?.tripNumber ?? ''}`}
      submitLabel='Ruaj vendimin'
      onSubmit={submit}
      loading={settle.isPending}
      disabled={note.trim().length < 3}
    >
      <Text className='text-sm'>
        {line?.missing} {line?.productName} nuk erdhën dhe janë ende «në rrugë».
      </Text>
      <SegmentedControl
        fullWidth
        value={outcome}
        onChange={(v) => setOutcome(v as MissingOutcome)}
        data={[
          { value: 'ARRITEN', label: 'Arritën më vonë' },
          { value: 'HUMBEN', label: 'Humbën' },
        ]}
      />
      <Text className='text-xs text-secondary'>
        {outcome === 'ARRITEN'
          ? 'Kalojnë «në objekt».'
          : 'Mbeten mungesë te projekti; hyjnë te ankesa për transportuesin.'}
      </Text>
      <Textarea
        label='Çka ndodhi'
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
        autosize
        minRows={2}
        required
      />
    </FormModal>
  );
};

export default SettleMissingModal;
