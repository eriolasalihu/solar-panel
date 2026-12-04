import { Text, Textarea, TextInput } from '@mantine/core';
import { useEffect, useState, type FormEvent } from 'react';
import { FormModal } from '@/components/common';
import type { TripView } from '../api/transporti';
import { useBounceTrip } from '../queries';
import { eurosToCents } from '../text';

/**
 * «E kthyer» (blueprint §6): the truck got to the site and could not
 * unload. The material stays on it, "në rrugë"; Besi sets the new day. An
 * extra cost for the wasted trip goes with its reason.
 */
const BounceModal = ({
  trip,
  seeCost,
  onClose,
}: {
  trip: TripView | null;
  seeCost: boolean;
  onClose: () => void;
}) => {
  const bounce = useBounceTrip();
  const [reason, setReason] = useState('');
  const [extra, setExtra] = useState('');
  useEffect(() => {
    if (!trip) return;
    setReason('');
    setExtra('');
  }, [trip]);
  const extraCents = extra.trim() ? eurosToCents(extra) : null;
  const valid =
    reason.trim().length >= 3 && (extra.trim() === '' || extraCents !== null);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!trip || !valid) return;
    bounce.mutate(
      { id: trip.id, reason: reason.trim(), extraCents },
      { onSuccess: onClose },
    );
  };
  return (
    <FormModal
      opened={!!trip}
      onClose={onClose}
      title={`Kamioni nuk u shkarkua · ${trip?.number ?? ''}`}
      submitLabel='Shëno «E kthyer»'
      onSubmit={submit}
      loading={bounce.isPending}
      disabled={!valid}
    >
      <Text className='text-sm text-secondary'>
        Materiali mbetet në kamion, «në rrugë». Besi njoftohet dhe cakton ditën
        e re.
      </Text>
      <Textarea
        label='Pse nuk u shkarkua'
        placeholder='Pirun i prishur, hyrja e bllokuar…'
        value={reason}
        onChange={(e) => setReason(e.currentTarget.value)}
        autosize
        minRows={2}
        required
      />
      {seeCost && (
        <TextInput
          label='Kostoja shtesë (€)'
          description='Rruga e kotë, pritja. Admini dhe Financa njoftohen.'
          value={extra}
          onChange={(e) => setExtra(e.currentTarget.value)}
          error={
            extra.trim() && extraCents === null ? 'Shkruani një shumë.' : null
          }
        />
      )}
    </FormModal>
  );
};

export default BounceModal;
