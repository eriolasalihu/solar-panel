import { Box, Text, TextInput } from '@mantine/core';
import { TimeInput } from '@mantine/dates';
import { useEffect, useState, type FormEvent } from 'react';
import { DayInput, FormModal } from '@/components/common';
import type { TripView } from '../api/transporti';
import { useRescheduleTrip } from '../queries';

/**
 * Besi: another day for a held trip («E mbajtur»), a bounced one («E
 * kthyer», still loaded) or any trip not loaded yet. A new day needs a new
 * «Gati për pranim»; the receivers are told.
 */
const RescheduleModal = ({
  trip,
  today,
  onClose,
}: {
  trip: TripView | null;
  today: string;
  onClose: () => void;
}) => {
  const move = useRescheduleTrip();
  const [day, setDay] = useState<string | null>(null);
  const [from, setFrom] = useState('07:00');
  const [to, setTo] = useState('09:00');
  const [note, setNote] = useState('');
  useEffect(() => {
    if (!trip) return;
    setDay(trip.day >= today ? trip.day : today);
    setFrom(trip.windowFrom);
    setTo(trip.windowTo);
    setNote('');
  }, [trip, today]);
  const valid = !!day && from < to;
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!trip || !day || !valid) return;
    move.mutate(
      {
        id: trip.id,
        day,
        windowFrom: from,
        windowTo: to,
        note: note.trim() || null,
      },
      { onSuccess: onClose },
    );
  };
  return (
    <FormModal
      opened={!!trip}
      onClose={onClose}
      title={`Ditë tjetër · ${trip?.number ?? ''}`}
      submitLabel='Ruaj ditën e re'
      onSubmit={submit}
      loading={move.isPending}
      disabled={!valid}
    >
      {trip?.held && (
        <Text className='text-sm text-secondary'>
          E mbajtur: {trip.held.reason}
        </Text>
      )}
      {trip?.bounced && (
        <Text className='text-sm text-secondary'>
          E kthyer: {trip.bounced.reason}. Materiali është ende në kamion.
        </Text>
      )}
      <DayInput
        label='Dita'
        value={day}
        onChange={setDay}
        minDate={today}
        required
      />
      <Box className='grid grid-cols-2 gap-3'>
        <TimeInput
          label='Shkarkimi nga'
          value={from}
          onChange={(e) => setFrom(e.currentTarget.value)}
        />
        <TimeInput
          label='deri'
          value={to}
          onChange={(e) => setTo(e.currentTarget.value)}
          error={from >= to ? 'Ora e fundit duhet pas së parës.' : undefined}
        />
      </Box>
      <TextInput
        label='Shënim për marrësin'
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
      />
    </FormModal>
  );
};

export default RescheduleModal;
