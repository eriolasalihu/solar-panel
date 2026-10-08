import { Button, Group, Modal, Select, TextInput } from '@mantine/core';
import { useEffect, useState } from 'react';
import {
  useCreateExternalParty,
  useEmployees,
  useUpdateExternalParty,
} from '@/api/queries';
import type { IExternalParty } from '@/interfaces';

type PartyFormModalProps = {
  opened: boolean;
  party?: IExternalParty;
  onClose: () => void;
};

const PartyFormModal = ({ opened, party, onClose }: PartyFormModalProps) => {
  const { data: employees = [] } = useEmployees();
  const createParty = useCreateExternalParty();
  const updateParty = useUpdateExternalParty();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [managedBy, setManagedBy] = useState<string | null>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!opened) return;
    setName(party?.name ?? '');
    setDescription(party?.description ?? '');
    setManagedBy(party?.managedById ? String(party.managedById) : null);
    setError(undefined);
  }, [opened, party]);

  const submit = () => {
    if (!name.trim()) {
      setError('Emri është i detyrueshëm');
      return;
    }
    const payload = {
      name: name.trim(),
      description: description.trim() || null,
      managedById: managedBy ? Number(managedBy) : null,
    };
    if (party) {
      updateParty.mutate({ id: party.id, payload }, { onSuccess: onClose });
    } else createParty.mutate(payload, { onSuccess: onClose });
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={party ? `Ndrysho ${party.name}` : 'Shto një palë të jashtme'}
      centered
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className='flex flex-col gap-3'
      >
        <TextInput
          label='Emri'
          withAsterisk
          placeholder='p.sh. Operatori i rrjetit'
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
          error={error}
        />
        <TextInput
          label='Çfarë janë'
          placeholder='p.sh. Operatori i shpërndarjes'
          value={description}
          onChange={(e) => setDescription(e.currentTarget.value)}
        />
        <Select
          label='Menaxhohet nga'
          placeholder='Kush kujdeset për këtë marrëdhënie?'
          clearable
          data={employees.map((e) => ({
            value: String(e.id),
            label: e.fullName,
          }))}
          value={managedBy}
          onChange={setManagedBy}
        />
        <Group justify='flex-end' mt='sm'>
          <Button variant='default' onClick={onClose}>
            Anulo
          </Button>
          <Button
            type='submit'
            loading={createParty.isPending || updateParty.isPending}
          >
            {party ? 'Ruaj' : 'Shto'}
          </Button>
        </Group>
      </form>
    </Modal>
  );
};

export default PartyFormModal;
