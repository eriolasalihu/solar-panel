import { Box, Text, TextInput } from '@mantine/core';
import { useState } from 'react';
import { DayInput, FormModal } from '@/components/common';
import type { ProfilePayload } from '../../api/employeeProfile';
import { useUpdatePersonal } from '../../queries';
import { type Close, submit, trim } from '../../shared/form';

export const PersonalModal = ({
  opened,
  onClose,
  profile,
}: Close & { profile: ProfilePayload }) => {
  const p = profile.personal;
  const all = profile.can.editPersonal;
  const save = useUpdatePersonal(profile.header.id);
  const [form, setForm] = useState({
    legalName: p?.legalName ?? '',
    bornOn: p?.bornOn ?? null,
    personalNo: '',
    address: p?.address ?? '',
    privatePhone: p?.privatePhone ?? '',
    privateEmail: p?.privateEmail ?? '',
    emergencyName: p?.emergency.name ?? '',
    emergencyRelation: p?.emergency.relation ?? '',
    emergencyPhone: p?.emergency.phone ?? '',
  });
  const set = (patch: Partial<typeof form>) =>
    setForm((f) => ({ ...f, ...patch }));
  const contacts = {
    address: trim(form.address) || null,
    privatePhone: trim(form.privatePhone) || null,
    privateEmail: trim(form.privateEmail) || null,
    emergencyName: trim(form.emergencyName) || null,
    emergencyRelation: trim(form.emergencyRelation) || null,
    emergencyPhone: trim(form.emergencyPhone) || null,
  };
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Të dhënat personale'
      submitLabel='Ruaj'
      submitColor='navy'
      loading={save.isPending}
      summary={
        all
          ? 'Numri personal ruhet i enkriptuar dhe shfaqet vetëm me 4 shifrat e fundit.'
          : 'Ju ndryshoni kontaktet tuaja. Emrin, datëlindjen dhe numrin personal i ndryshon pronari.'
      }
      onSubmit={submit(() =>
        save.mutate(
          all
            ? {
                ...contacts,
                legalName: trim(form.legalName) || null,
                bornOn: form.bornOn,
                // Empty: keep the stored number.
                ...(trim(form.personalNo) && {
                  personalNo: trim(form.personalNo),
                }),
              }
            : contacts,
          { onSuccess: onClose },
        ),
      )}
    >
      {all && (
        <>
          <TextInput
            label='Emri dhe mbiemri (si në letërnjoftim)'
            value={form.legalName}
            onChange={(e) => set({ legalName: e.currentTarget.value })}
          />
          <Box className='grid gap-4 sm:grid-cols-2'>
            <DayInput
              label='Datëlindja'
              clearable
              value={form.bornOn}
              onChange={(v) => set({ bornOn: v })}
            />
            <TextInput
              label='Numri personal'
              inputMode='numeric'
              placeholder={p?.personalNoMasked ?? 'Vetëm shifra'}
              description={
                p?.personalNoMasked ? 'Bosh: mbetet ai që është' : undefined
              }
              value={form.personalNo}
              onChange={(e) => set({ personalNo: e.currentTarget.value })}
            />
          </Box>
        </>
      )}
      <TextInput
        label='Adresa'
        value={form.address}
        onChange={(e) => set({ address: e.currentTarget.value })}
      />
      <Box className='grid gap-4 sm:grid-cols-2'>
        <TextInput
          label='Telefoni privat'
          value={form.privatePhone}
          onChange={(e) => set({ privatePhone: e.currentTarget.value })}
        />
        <TextInput
          label='Email privat'
          type='email'
          value={form.privateEmail}
          onChange={(e) => set({ privateEmail: e.currentTarget.value })}
        />
      </Box>
      <Text className='text-sm font-bold text-secondary'>
        Kontakti në rast emergjence
      </Text>
      <Box className='grid gap-4 sm:grid-cols-3'>
        <TextInput
          label='Emri'
          value={form.emergencyName}
          onChange={(e) => set({ emergencyName: e.currentTarget.value })}
        />
        <TextInput
          label='Lidhja'
          placeholder='p.sh. vëlla'
          value={form.emergencyRelation}
          onChange={(e) => set({ emergencyRelation: e.currentTarget.value })}
        />
        <TextInput
          label='Telefoni'
          value={form.emergencyPhone}
          onChange={(e) => set({ emergencyPhone: e.currentTarget.value })}
        />
      </Box>
    </FormModal>
  );
};
