import { MultiSelect, PasswordInput, Select, TextInput } from '@mantine/core';
import { useEffect, useState, type FormEvent } from 'react';
import {
  useCreateFieldWorker,
  useEngineerProjects,
  useFieldContractors,
  useUpdateFieldWorker,
} from '@/api/queries';
import { FormModal } from '@/components/common';
import { ENGINEER_BUTTON, FIELD_PIN } from '@/config';
import type { FieldWorker } from '@/interfaces';

type WorkerFormModalProps = {
  opened: boolean;
  onClose: () => void;
  /** Edit this worker; add a new one when null. */
  worker: FieldWorker | null;
};

const PIN_RE = new RegExp(`^\\d{${FIELD_PIN.min},${FIELD_PIN.max}}$`);
const PHONE_RE = /^\+?[\d\s]{8,16}$/;

/**
 * A field worker's login: name, phone (he logs in with it), contractor,
 * PIN (only when adding; "PIN i ri" changes it later) and the projects
 * he reports on.
 */
const WorkerFormModal = ({ opened, onClose, worker }: WorkerFormModalProps) => {
  const { data: contractors = [] } = useFieldContractors();
  const { data: projects = [] } = useEngineerProjects();
  const create = useCreateFieldWorker();
  const update = useUpdateFieldWorker();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [contractorId, setContractorId] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (!opened) return;
    setFullName(worker?.fullName ?? '');
    setPhone(worker?.phone ?? '');
    setContractorId(worker?.contractor ? String(worker.contractor.id) : null);
    setPin('');
    setProjectIds(worker?.projects.map((p) => String(p.id)) ?? []);
    setTried(false);
  }, [opened, worker]);

  const errors = {
    fullName: fullName.trim() ? null : 'Shkruaj emrin.',
    phone: PHONE_RE.test(phone.trim()) ? null : 'Numri p.sh. 044 111 222.',
    pin:
      worker || PIN_RE.test(pin)
        ? null
        : `PIN-i ka ${FIELD_PIN.min}–${FIELD_PIN.max} shifra.`,
  };
  const valid = !errors.fullName && !errors.phone && !errors.pin;

  // The projects list plus any assigned project no longer in it.
  const options = [
    ...projects.map((p) => ({ value: String(p.id), label: p.name })),
    ...(worker?.projects ?? [])
      .filter((p) => !projects.some((x) => x.id === p.id))
      .map((p) => ({ value: String(p.id), label: p.title })),
  ];

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setTried(true);
    if (!valid) return;
    const payload = {
      fullName: fullName.trim(),
      phone: phone.trim(),
      contractorId: contractorId ? Number(contractorId) : null,
      projectIds: projectIds.map(Number),
    };
    if (worker) {
      update.mutate({ id: worker.id, ...payload }, { onSuccess: onClose });
    } else {
      create.mutate({ ...payload, pin }, { onSuccess: onClose });
    }
  };

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title={worker ? 'Ndrysho punëtorin' : 'Shto punëtor terreni'}
      size='md'
      onSubmit={submit}
      submitLabel={worker ? 'Ruaj' : 'Shto punëtorin'}
      submitColor={ENGINEER_BUTTON.ink.color}
      loading={create.isPending || update.isPending}
      summary={
        !worker &&
        'Ai hyn te /terren me këtë numër telefoni dhe PIN-in. Jepja PIN-in vetë.'
      }
    >
      <TextInput
        label='Emri dhe mbiemri'
        required
        value={fullName}
        onChange={(e) => setFullName(e.currentTarget.value)}
        error={tried && errors.fullName}
        autoComplete='off'
      />
      <TextInput
        label='Telefoni'
        required
        type='tel'
        inputMode='tel'
        placeholder='044 111 222'
        value={phone}
        onChange={(e) => setPhone(e.currentTarget.value)}
        error={tried && errors.phone}
        autoComplete='off'
      />
      <Select
        label='Kontraktori'
        placeholder='Zgjidh kontraktorin'
        data={contractors.map((c) => ({ value: String(c.id), label: c.name }))}
        value={contractorId}
        onChange={setContractorId}
        clearable
      />
      {!worker && (
        <PasswordInput
          label='PIN-i'
          description={`${FIELD_PIN.min}–${FIELD_PIN.max} shifra`}
          required
          inputMode='numeric'
          maxLength={FIELD_PIN.max}
          value={pin}
          onChange={(e) => setPin(e.currentTarget.value.replace(/\D/g, ''))}
          error={tried && errors.pin}
          autoComplete='new-password'
        />
      )}
      <MultiSelect
        label='Projektet ku raporton'
        placeholder={projectIds.length ? undefined : 'Zgjidh projektet'}
        data={options}
        value={projectIds}
        onChange={setProjectIds}
        searchable
        hidePickedOptions
      />
    </FormModal>
  );
};

export default WorkerFormModal;
