import { Autocomplete, Box, Button, Select } from '@mantine/core';
import { IconCalculator } from '@tabler/icons-react';
import type { FormEvent } from 'react';
import { Controller, type UseFormReturn } from 'react-hook-form';
import {
  CALC_NUMBER_FIELDS,
  ENGINEER_BUTTON,
  ROOF_TYPE_OPTIONS,
} from '@/config';
import type { ICityYield } from '@/interfaces';
import type { CalcInputFormValues } from '@/schema';
import { formatNumber } from '@/utils';
import { DecimalInput } from '@/components/engineer';

type CalcInputFormProps = {
  form: UseFormReturn<CalcInputFormValues>;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  /** Names to pick the client from (a new name can be typed). */
  clientOptions: string[];
  /** The team's table of cities ("Cilësimet"). */
  cityYields: ICityYield[];
  /** The stock's panels or the settings are still loading. */
  loading: boolean;
};

/**
 * Step 1: exactly six inputs, the two short numbers side by side, and
 * the big yellow "Llogarit" kept in reach above the bottom bar.
 */
const CalcInputForm = ({
  form,
  onSubmit,
  clientOptions,
  cityYields,
  loading,
}: CalcInputFormProps) => {
  const {
    control,
    formState: { errors },
  } = form;

  const numberField = (name: keyof typeof CALC_NUMBER_FIELDS) => (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <DecimalInput
          label={CALC_NUMBER_FIELDS[name].label}
          withAsterisk
          rightSection={CALC_NUMBER_FIELDS[name].unit}
          rightSectionWidth={56}
          decimals={0}
          value={field.value}
          onChange={field.onChange}
          onBlur={field.onBlur}
          error={errors[name]?.message}
        />
      )}
    />
  );

  return (
    <Box
      component='form'
      onSubmit={onSubmit}
      noValidate
      className='flex flex-col gap-5'
    >
      <Controller
        control={control}
        name='client'
        render={({ field }) => (
          <Autocomplete
            size='md'
            label='Klienti'
            placeholder='Zgjidh ose shkruaj një emër'
            withAsterisk
            data={clientOptions}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            error={errors.client?.message}
          />
        )}
      />
      {numberField('annualKwh')}
      <Controller
        control={control}
        name='city'
        render={({ field }) => (
          <Select
            size='md'
            label='Vendi (për PVGIS)'
            description='Sa prodhon një kWp në vit në këtë vend.'
            withAsterisk
            allowDeselect={false}
            data={cityYields.map((c) => ({
              value: c.city,
              label: `${c.city} · ${formatNumber(c.yield)} kWh/kWp`,
            }))}
            value={field.value}
            onChange={(v) => field.onChange(v ?? '')}
            error={errors.city?.message}
          />
        )}
      />
      <Controller
        control={control}
        name='roofType'
        render={({ field }) => (
          <Select
            size='md'
            label='Lloji i çatisë'
            withAsterisk
            allowDeselect={false}
            data={ROOF_TYPE_OPTIONS}
            value={field.value}
            onChange={(v) => v && field.onChange(v)}
          />
        )}
      />
      <Box className='grid grid-cols-2 items-end gap-3'>
        {numberField('roofAreaM2')}
        {numberField('distanceM')}
      </Box>
      <Box className='sticky bottom-[calc(61px+env(safe-area-inset-bottom))] z-10 -mt-2 bg-gradient-to-t from-canvas from-70% to-transparent pb-3 pt-4 md:bottom-0'>
        <Button
          type='submit'
          size='xl'
          fullWidth
          loading={loading}
          leftSection={<IconCalculator size={24} aria-hidden />}
          {...ENGINEER_BUTTON.accent}
        >
          Llogarit
        </Button>
      </Box>
    </Box>
  );
};

export default CalcInputForm;
