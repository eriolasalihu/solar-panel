import { PasswordInput, Select, TextInput } from '@mantine/core';
import { useEffect, useState, type FormEvent } from 'react';
import { useCreateReporter, useUpdateReporter } from '@/api/queries';
import { FormModal } from '@/components/common';
import { ENGINEER_BUTTON, FIELD_PIN } from '@/config';
import { useTerreniProjects } from '@/features/terreni/queries';
import type { ReporterView } from '@/interfaces';

type WorkerFormModalProps = {
  opened: boolean;
  onClose: () => void;
  /** Edit this reporter; add a new one when null. */
  worker: ReporterView | null;
};

const PIN_RE = new RegExp(`^\\d{${FIELD_PIN.min},${FIELD_PIN.max}}$`);
const PHONE_RE = /^\+?[\d\s]{8,16}$/;

/**
 * A field reporter's login: name, phone (he logs in with it), PIN (only
 * when adding; "PIN i ri" changes it later) and the one ground project
 * he reports for. His subcontractor stays as the API knows it.
 */
const WorkerFormModal = ({ opened, onClose, worker }: WorkerFormModalProps) => {
  const { data: projects } = useTerreniProjects();
  const create = useCreateReporter();
  const update = useUpdateReporter();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [projectId, setProjectId] = useState<string | null>(null);
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (!opened) return;
    setFullName(worker?.fullName ?? '');
    setPhone(worker?.phone ?? '');
    setPin('');
    setProjectId(worker?.project ? String(worker.project.id) : null);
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

  // The projects that have field phases (ground; roofs once their phases
  // are on), plus the one he is on if it is no longer listed.
  const ground = (projects?.rows ?? []).filter(
    (p) => p.phasesAvailable ?? p.mountType === 'TOKE',
  );
  const options = [
    ...ground.map((p) => ({ value: String(p.id), label: p.title })),
    ...(worker?.project && !ground.some((p) => p.id === worker.project?.id)
      ? [{ value: String(worker.project.id), label: worker.project.title }]
      : []),
  ];

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setTried(true);
    if (!valid) return;
    const fields = {
      fullName: fullName.trim(),
      phone: phone.trim(),
      projectId: projectId ? Number(projectId) : null,
    };
    if (worker) {
      update.mutate({ id: worker.id, ...fields }, { onSuccess: onClose });
    } else {
      create.mutate({ ...fields, pin }, { onSuccess: onClose });
    }
  };

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title={worker ? 'Ndrysho raportuesin' : 'Shto raportues terreni'}
      size='md'
      onSubmit={submit}
      submitLabel={worker ? 'Ruaj' : 'Shto raportuesin'}
      submitColor={ENGINEER_BUTTON.ink.color}
      loading={create.isPending || update.isPending}
      summary={
        !worker &&
        'Ai hyn te /raportuesi me këtë numër telefoni dhe PIN-in. Jepja PIN-in vetë.'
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
      <Select
        label='Projekti ku raporton'
        description='Një raportues raporton për një projekt në tokë; pa projekt nuk dërgon raporte.'
        placeholder='Zgjidh projektin'
        data={options}
        value={projectId}
        onChange={setProjectId}
        searchable
        clearable
      />
    </FormModal>
  );
};

export default WorkerFormModal;
