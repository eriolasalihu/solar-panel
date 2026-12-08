import {
  Box,
  FileInput,
  NumberInput,
  Select,
  Textarea,
  TextInput,
} from '@mantine/core';
import { IconPaperclip } from '@tabler/icons-react';
import { useState } from 'react';
import { DayInput, FormModal } from '@/components/common';
import type {
  ContractKind,
  ContractType,
  ProfilePayload,
} from '../../api/employeeProfile';
import { useAddContract } from '../../queries';
import { CONTRACT_TYPE_LABEL } from '../../shared/profileText';
import { ACCEPT, type Close, submit, trim } from '../../shared/form';

type ContractForm = {
  type: ContractType | null;
  number: string;
  signedOn: string | null;
  startsOn: string | null;
  endsOn: string | null;
  probationEndsOn: string | null;
  hoursPerWeek: string | number;
  workplace: string;
  noticeDays: string | number;
  note: string;
};

export const ContractModal = ({
  opened,
  onClose,
  profile,
  kind: initialKind = 'CONTRACT',
}: Close & { profile: ProfilePayload; kind?: ContractKind }) => {
  const add = useAddContract(profile.header.id);
  const current = profile.employment.contract;
  // A renewal starts the day after the current contract ends; an annex today.
  const startFor = (k: ContractKind) =>
    k === 'CONTRACT' && current?.endsOn
      ? nextDay(current.endsOn)
      : profile.today;
  const [kind, setKind] = useState<ContractKind>(initialKind);
  const [file, setFile] = useState<File | null>(null);
  const [form, setForm] = useState<ContractForm>({
    type: current?.type ?? 'ME_AFAT',
    number: '',
    signedOn: null,
    startsOn: startFor(initialKind),
    endsOn: null,
    probationEndsOn: null,
    hoursPerWeek: current?.hoursPerWeek ?? 40,
    workplace: current?.workplace ?? '',
    noticeDays: current?.noticeDays ?? 30,
    note: '',
  });
  const set = (patch: Partial<typeof form>) =>
    setForm((f) => ({ ...f, ...patch }));
  const isContract = kind === 'CONTRACT';
  const needsEnd = isContract && form.type === 'ME_AFAT';
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title={isContract ? 'Kontratë e re' : 'Aneks i ri'}
      submitLabel={isContract ? 'Ruaj kontratën' : 'Ruaj aneksin'}
      submitColor='navy'
      loading={add.isPending}
      disabled={!form.startsOn || (needsEnd && !form.endsOn)}
      summary={
        isContract
          ? 'Kontrata e re bëhet kontrata aktuale. E vjetra mbetet në listë.'
          : 'Aneksi shtohet te kontrata aktuale dhe te Dokumentet.'
      }
      onSubmit={submit(
        () =>
          form.startsOn &&
          add.mutate(
            {
              input: {
                kind,
                type: isContract ? form.type : null,
                number: trim(form.number) || null,
                signedOn: form.signedOn,
                startsOn: form.startsOn,
                endsOn:
                  isContract && form.type !== 'PA_AFAT' ? form.endsOn : null,
                probationEndsOn: isContract ? form.probationEndsOn : null,
                hoursPerWeek:
                  isContract && form.hoursPerWeek !== ''
                    ? Number(form.hoursPerWeek)
                    : null,
                workplace: isContract ? trim(form.workplace) || null : null,
                noticeDays:
                  isContract && form.noticeDays !== ''
                    ? Number(form.noticeDays)
                    : null,
                note: trim(form.note) || null,
              },
              file,
            },
            { onSuccess: onClose },
          ),
      )}
    >
      <Select
        label='Çfarë po shtoni'
        allowDeselect={false}
        data={[
          { value: 'CONTRACT', label: 'Kontratë pune' },
          { value: 'ANNEX', label: 'Aneks i kontratës' },
        ]}
        value={kind}
        onChange={(v) => {
          if (!v) return;
          setKind(v as ContractKind);
          set({ startsOn: startFor(v as ContractKind) });
        }}
      />
      {isContract && (
        <Select
          label='Lloji i kontratës'
          allowDeselect={false}
          data={Object.entries(CONTRACT_TYPE_LABEL).map(([value, label]) => ({
            value,
            label,
          }))}
          value={form.type}
          onChange={(v) => set({ type: v as ContractType })}
        />
      )}
      <Box className='grid gap-4 sm:grid-cols-2'>
        <TextInput
          label='Numri'
          placeholder='p.sh. K-2026-004'
          value={form.number}
          onChange={(e) => set({ number: e.currentTarget.value })}
        />
        <DayInput
          label='Nënshkruar më'
          clearable
          value={form.signedOn}
          onChange={(v) => set({ signedOn: v })}
        />
        <DayInput
          label={isContract ? 'Data e fillimit' : 'Vlen nga'}
          required
          value={form.startsOn}
          onChange={(v) => set({ startsOn: v })}
        />
        {isContract && form.type !== 'PA_AFAT' && (
          <DayInput
            label='Përfundon më'
            required={needsEnd}
            clearable
            value={form.endsOn}
            onChange={(v) => set({ endsOn: v })}
          />
        )}
      </Box>
      {isContract && (
        <>
          <Box className='grid gap-4 sm:grid-cols-3'>
            <DayInput
              label='Puna provuese deri'
              clearable
              value={form.probationEndsOn}
              onChange={(v) => set({ probationEndsOn: v })}
            />
            <NumberInput
              label='Orë në javë'
              min={1}
              max={60}
              allowDecimal={false}
              value={form.hoursPerWeek}
              onChange={(v) => set({ hoursPerWeek: v })}
            />
            <NumberInput
              label='Afati i njoftimit (ditë)'
              min={0}
              max={180}
              allowDecimal={false}
              value={form.noticeDays}
              onChange={(v) => set({ noticeDays: v })}
            />
          </Box>
          <TextInput
            label='Vendi i punës'
            placeholder='p.sh. Zyra në Prishtinë dhe terreni'
            value={form.workplace}
            onChange={(e) => set({ workplace: e.currentTarget.value })}
          />
        </>
      )}
      <FileInput
        label='Skedari i nënshkruar'
        placeholder='PDF, foto ose Word · deri 20 MB'
        accept={ACCEPT}
        clearable
        leftSection={<IconPaperclip size={16} aria-hidden />}
        value={file}
        onChange={setFile}
      />
      <Textarea
        label='Shënim'
        placeholder={isContract ? 'Opsionale' : 'p.sh. Paga 2026'}
        autosize
        minRows={2}
        value={form.note}
        onChange={(e) => set({ note: e.currentTarget.value })}
      />
    </FormModal>
  );
};

const nextDay = (day: string) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};
