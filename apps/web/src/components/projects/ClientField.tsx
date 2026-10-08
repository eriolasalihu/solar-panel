import { Box, SegmentedControl, Select, TextInput } from '@mantine/core';
import { Controller, type UseFormReturn } from 'react-hook-form';
import { usePartners } from '@/api/queries';
import { PARTNER_TYPE_OPTIONS } from '@/config';
import type { ProjectFormValues } from '@/schema';

type ClientFieldProps = {
  form: UseFormReturn<ProjectFormValues>;
  /** A new client can only be typed when creating the project. */
  allowNew: boolean;
};

const MODES = [
  { value: 'existing', label: 'Klient ekzistues' },
  { value: 'new', label: 'Klient i ri' },
];

/**
 * "Klienti": search the existing clients, or type a new one's name, type
 * and phone; the new client is saved together with the project.
 */
const ClientField = ({ form, allowNew }: ClientFieldProps) => {
  const { data: partners = [], isLoading } = usePartners();
  const {
    control,
    register,
    watch,
    formState: { errors },
  } = form;
  const isNew = watch('clientMode') === 'new';

  return (
    <Box
      role='group'
      aria-labelledby='client-field-label'
      className='flex flex-col gap-3'
    >
      <span
        id='client-field-label'
        className='text-base font-medium text-default'
      >
        Klienti <span className='text-danger-fg'>*</span>
      </span>
      {allowNew && (
        <Controller
          control={control}
          name='clientMode'
          render={({ field }) => (
            <SegmentedControl
              size='md'
              fullWidth
              aria-label='Klient ekzistues apo i ri'
              data={MODES}
              value={field.value}
              onChange={(value) => field.onChange(value)}
            />
          )}
        />
      )}
      {isNew ? (
        <>
          <TextInput
            size='md'
            label='Emri i klientit të ri'
            placeholder='p.sh. Agro Fruti SH.P.K.'
            withAsterisk
            autoComplete='organization'
            {...register('newClientName')}
            error={errors.newClientName?.message}
          />
          <Box className='grid gap-3 sm:grid-cols-2'>
            <Controller
              control={control}
              name='newClientType'
              render={({ field }) => (
                <Select
                  size='md'
                  label='Lloji i klientit'
                  allowDeselect={false}
                  data={PARTNER_TYPE_OPTIONS}
                  value={field.value}
                  onChange={(value) => value && field.onChange(value)}
                />
              )}
            />
            <TextInput
              size='md'
              type='tel'
              inputMode='tel'
              autoComplete='tel'
              label='Telefoni (nuk është i detyrueshëm)'
              {...register('newClientPhone')}
              error={errors.newClientPhone?.message}
            />
          </Box>
        </>
      ) : (
        <Controller
          control={control}
          name='partnerId'
          render={({ field }) => (
            <Select
              size='md'
              aria-label='Zgjidhni klientin'
              searchable
              placeholder={
                isLoading ? 'Duke u ngarkuar…' : 'Shkruani emrin e klientit'
              }
              nothingFoundMessage={
                allowNew
                  ? 'Nuk u gjet. Zgjidhni «Klient i ri» më lart.'
                  : 'Nuk u gjet asnjë klient'
              }
              data={partners.map((p) => ({
                value: String(p.id),
                label: p.city ? `${p.name} · ${p.city}` : p.name,
              }))}
              value={field.value || null}
              onChange={(value) => field.onChange(value ?? '')}
              error={errors.partnerId?.message}
            />
          )}
        />
      )}
    </Box>
  );
};

export default ClientField;
