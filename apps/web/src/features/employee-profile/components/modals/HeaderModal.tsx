import { Box, Select, TextInput } from '@mantine/core';
import { useState } from 'react';
import { FormModal } from '@/components/common';
import { DEPARTMENT_OPTIONS } from '@/config';
import type { Department } from '@/interfaces';
import type { ProfilePayload, ProfilePerson } from '../../api/employeeProfile';
import { useUpdateHeader } from '../../queries';
import { type Close, submit, trim } from '../../shared/form';

export const HeaderModal = ({
  opened,
  onClose,
  profile,
  people,
}: Close & { profile: ProfilePayload; people: ProfilePerson[] }) => {
  const h = profile.header;
  const save = useUpdateHeader(h.id);
  const [form, setForm] = useState({
    fullName: h.fullName,
    role: h.role,
    department: h.department,
    reportsToId: h.reportsTo ? String(h.reportsTo.id) : null,
    email: h.email ?? '',
    phone: h.phone ?? '',
  });
  const set = (patch: Partial<typeof form>) =>
    setForm((f) => ({ ...f, ...patch }));
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Ndrysho profilin'
      submitLabel='Ruaj profilin'
      submitColor='navy'
      loading={save.isPending}
      disabled={trim(form.fullName).length < 2 || trim(form.role).length < 2}
      onSubmit={submit(() =>
        save.mutate(
          {
            fullName: trim(form.fullName),
            role: trim(form.role),
            department: form.department,
            reportsToId: form.reportsToId ? Number(form.reportsToId) : null,
            email: trim(form.email) || null,
            phone: trim(form.phone) || null,
          },
          { onSuccess: onClose },
        ),
      )}
    >
      <TextInput
        label='Emri dhe mbiemri'
        required
        value={form.fullName}
        onChange={(e) => set({ fullName: e.currentTarget.value })}
      />
      <TextInput
        label='Pozita'
        required
        value={form.role}
        onChange={(e) => set({ role: e.currentTarget.value })}
      />
      <Select
        label='Departamenti'
        data={DEPARTMENT_OPTIONS}
        allowDeselect={false}
        value={form.department}
        onChange={(v) => v && set({ department: v as Department })}
      />
      <Select
        label='Raporton te'
        placeholder='Askush'
        clearable
        searchable
        data={people
          .filter((p) => p.id !== h.id && p.status === 'AKTIV')
          .map((p) => ({
            value: String(p.id),
            label: `${p.fullName} · ${p.role}`,
          }))}
        value={form.reportsToId}
        onChange={(v) => set({ reportsToId: v })}
      />
      <Box className='grid gap-4 sm:grid-cols-2'>
        <TextInput
          label='Email-i i punës'
          type='email'
          value={form.email}
          onChange={(e) => set({ email: e.currentTarget.value })}
        />
        <TextInput
          label='Telefoni i punës'
          value={form.phone}
          onChange={(e) => set({ phone: e.currentTarget.value })}
        />
      </Box>
    </FormModal>
  );
};
