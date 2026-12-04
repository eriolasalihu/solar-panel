import { Text, TextInput, Textarea } from '@mantine/core';
import { useEffect, useState, type FormEvent } from 'react';
import { FormModal } from '@/components/common';
import type { TripView } from '../api/transporti';
import { useCloseTrip } from '../queries';
import { formatEuro } from '../shared/transporti-load';
import { eurosToCents } from '../text';

/**
 * «Mbyll»: the trip's final price goes to the project's cost. An extra
 * (waiting hours, a second crane) needs its reason; admins and finance
 * are told.
 */
const CloseTripModal = ({
  trip,
  onClose,
}: {
  trip: TripView | null;
  onClose: () => void;
}) => {
  const close = useCloseTrip();
  const [price, setPrice] = useState('');
  const [extra, setExtra] = useState('');
  const [reason, setReason] = useState('');
  useEffect(() => {
    if (!trip) return;
    setPrice(trip.priceCents !== null ? String(trip.priceCents / 100) : '');
    // «E kthyer» may already have set the extra and its reason: keep them.
    setExtra(trip.extraCents ? String(trip.extraCents / 100) : '');
    setReason(trip.extraReason ?? '');
  }, [trip]);
  const priceCents = eurosToCents(price);
  const extraCents = extra.trim() ? eurosToCents(extra) : 0;
  const valid =
    priceCents !== null &&
    extraCents !== null &&
    (extraCents === 0 || reason.trim().length >= 3);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!trip || !valid || priceCents === null || extraCents === null) return;
    close.mutate(
      {
        id: trip.id,
        input: {
          priceCents,
          extraCents: extraCents || null,
          extraReason: extraCents ? reason.trim() : null,
        },
      },
      { onSuccess: onClose },
    );
  };
  return (
    <FormModal
      opened={trip !== null}
      onClose={onClose}
      title={trip ? `Mbyll ${trip.number}` : 'Mbyll'}
      submitLabel='Mbyll transportin'
      onSubmit={submit}
      loading={close.isPending}
      disabled={!valid}
      summary={
        priceCents !== null && (
          <Text className='text-sm text-secondary'>
            Te kostoja e projektit: {formatEuro(priceCents + (extraCents ?? 0))}
          </Text>
        )
      }
    >
      <TextInput
        label='Çmimi përfundimtar (€)'
        value={price}
        onChange={(e) => setPrice(e.currentTarget.value)}
        required
        error={
          price.trim() && priceCents === null
            ? 'Shkruani një shumë.'
            : undefined
        }
      />
      <TextInput
        label='Shtesë (€)'
        description='Orë pritjeje, vinç i dytë… bosh kur s’ka.'
        value={extra}
        onChange={(e) => setExtra(e.currentTarget.value)}
        error={
          extra.trim() && extraCents === null
            ? 'Shkruani një shumë.'
            : undefined
        }
      />
      {!!extraCents && (
        <Textarea
          label='Pse shtesa?'
          value={reason}
          onChange={(e) => setReason(e.currentTarget.value)}
          required
          autosize
          minRows={2}
          description='Administratorët dhe financat njoftohen.'
        />
      )}
    </FormModal>
  );
};

export default CloseTripModal;
