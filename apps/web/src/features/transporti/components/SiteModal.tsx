import { NumberInput, Select, Textarea, TextInput } from '@mantine/core';
import { useEffect, useState, type FormEvent } from 'react';
import { FormModal } from '@/components/common';
import type { Person, SiteProfile } from '../api/transporti';
import { useSaveSite } from '../queries';
import type { TruckAccess, Unloading } from '../shared/transporti-load';
import { TRUCK_ACCESS, UNLOADING } from '../text';

interface Props {
  projectId: number;
  site: SiteProfile | null;
  users: Person[];
  opened: boolean;
  onClose: () => void;
}

const options = <K extends string>(labels: Record<K, string>) =>
  (Object.keys(labels) as K[]).map((value) => ({
    value,
    label: labels[value],
  }));

/**
 * "Objekti: si pranohet materiali", filled once per project (blueprint
 * §2a.6): every request takes these, and no truck is planned without them.
 */
const SiteModal = ({ projectId, site, users, opened, onClose }: Props) => {
  const save = useSaveSite(projectId);
  const [truckAccess, setTruckAccess] = useState<TruckAccess | null>(null);
  const [unloading, setUnloading] = useState<Unloading | null>(null);
  const [liftingNote, setLiftingNote] = useState('');
  const [palletPlace, setPalletPlace] = useState('');
  const [receiverId, setReceiverId] = useState<string | null>(null);
  const [backupId, setBackupId] = useState<string | null>(null);
  const [hours, setHours] = useState('07:00–15:00');
  const [maxPallets, setMaxPallets] = useState<number | string>('');
  const [distance, setDistance] = useState<number | string>('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!opened) return;
    setTruckAccess(site?.truckAccess ?? null);
    setUnloading(site?.unloading ?? null);
    setLiftingNote(site?.liftingNote ?? '');
    setPalletPlace(site?.palletPlace ?? '');
    setReceiverId(site ? String(site.receiver.id) : null);
    setBackupId(site?.backupReceiver ? String(site.backupReceiver.id) : null);
    setHours(site?.receivingHours ?? '07:00–15:00');
    setMaxPallets(site?.maxPalletsOnSite ?? '');
    setDistance(site?.distanceKm ?? '');
    setNote(site?.note ?? '');
  }, [opened, site]);

  const people = users.map((u) => ({ value: String(u.id), label: u.fullName }));
  const ready =
    truckAccess && unloading && palletPlace.trim().length >= 2 && receiverId;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ready) return;
    save.mutate(
      {
        truckAccess,
        unloading,
        liftingNote: liftingNote.trim() || null,
        palletPlace: palletPlace.trim(),
        receiverId: Number(receiverId),
        backupReceiverId: backupId ? Number(backupId) : null,
        receivingHours: hours.trim(),
        maxPalletsOnSite: typeof maxPallets === 'number' ? maxPallets : null,
        distanceKm: typeof distance === 'number' ? distance : null,
        note: note.trim() || null,
      },
      { onSuccess: onClose },
    );
  };

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Objekti: si pranohet materiali'
      submitLabel='Ruaj'
      onSubmit={submit}
      loading={save.isPending}
      disabled={!ready}
      size='lg'
    >
      <Select
        label='Deri ku arrin kamioni'
        data={options(TRUCK_ACCESS)}
        value={truckAccess}
        onChange={(v) => setTruckAccess(v as TruckAccess | null)}
        required
      />
      <Select
        label='Si shkarkohen paletat'
        data={options(UNLOADING)}
        value={unloading}
        onChange={(v) => setUnloading(v as Unloading | null)}
        required
      />
      <TextInput
        label='Mjeti i ngritjes dhe deri kur është i rezervuar'
        placeholder='p.sh. Vinç 25 t, i rezervuar deri më 30 nëntor'
        value={liftingNote}
        onChange={(e) => setLiftingNote(e.currentTarget.value)}
      />
      <TextInput
        label='Ku vendosen paletat'
        description='I thatë dhe i rrafshët, pjerrtësi nën 10°, 30 cm mes kutive (Jinko).'
        placeholder='p.sh. Para halles, në pllakë betoni'
        value={palletPlace}
        onChange={(e) => setPalletPlace(e.currentTarget.value)}
        required
      />
      <Select
        label='Marrësi në objekt'
        data={people}
        value={receiverId}
        onChange={setReceiverId}
        searchable
        required
      />
      <Select
        label='Zëvendësi'
        data={people.filter((p) => p.value !== receiverId)}
        value={backupId}
        onChange={setBackupId}
        searchable
        clearable
      />
      <TextInput
        label='Orët e pranimit'
        value={hours}
        onChange={(e) => setHours(e.currentTarget.value)}
        required
      />
      <NumberInput
        label='Sa paleta mund të presin në objekt'
        value={maxPallets}
        onChange={setMaxPallets}
        min={1}
        max={1000}
        allowDecimal={false}
      />
      <NumberInput
        label='Largësia nga depoja (km, një drejtim)'
        description='Për automjetin e ACE-s që paguhet për km.'
        value={distance}
        onChange={setDistance}
        min={1}
        max={1000}
        allowDecimal={false}
      />
      <Textarea
        label='Shënim'
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
        autosize
        minRows={2}
      />
    </FormModal>
  );
};

export default SiteModal;
