import { Box, NumberInput, TextInput } from '@mantine/core';
import { useState } from 'react';
import { FormModal } from '@/components/common';
import { useAddEducation } from '../../queries';
import { type Close, submit, trim } from '../../shared/form';

export const EducationModal = ({
  opened,
  onClose,
  employeeId,
}: Close & { employeeId: number }) => {
  const add = useAddEducation(employeeId);
  const [form, setForm] = useState({
    degree: '',
    field: '',
    school: '',
    year: '' as string | number,
  });
  const set = (patch: Partial<typeof form>) =>
    setForm((f) => ({ ...f, ...patch }));
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Shto arsimin'
      submitLabel='Shto'
      submitColor='navy'
      loading={add.isPending}
      disabled={trim(form.degree).length < 2 || trim(form.school).length < 2}
      summary='Diploma ngarkohet te Dokumentet.'
      onSubmit={submit(() =>
        add.mutate(
          {
            degree: trim(form.degree),
            field: trim(form.field) || undefined,
            school: trim(form.school),
            year: form.year === '' ? null : Number(form.year),
          },
          { onSuccess: onClose },
        ),
      )}
    >
      <Box className='grid gap-4 sm:grid-cols-2'>
        <TextInput
          label='Niveli'
          placeholder='p.sh. Bachelor'
          required
          value={form.degree}
          onChange={(e) => set({ degree: e.currentTarget.value })}
        />
        <TextInput
          label='Drejtimi'
          placeholder='p.sh. Inxhinieri elektrike'
          value={form.field}
          onChange={(e) => set({ field: e.currentTarget.value })}
        />
      </Box>
      <Box className='grid gap-4 sm:grid-cols-[1fr_140px]'>
        <TextInput
          label='Shkolla'
          required
          value={form.school}
          onChange={(e) => set({ school: e.currentTarget.value })}
        />
        <NumberInput
          label='Viti'
          min={1950}
          max={2100}
          allowDecimal={false}
          thousandSeparator=''
          value={form.year}
          onChange={(v) => set({ year: v })}
        />
      </Box>
    </FormModal>
  );
};
