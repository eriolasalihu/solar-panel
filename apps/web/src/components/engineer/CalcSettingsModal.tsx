import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Text } from '@mantine/core';
import { IconRestore } from '@tabler/icons-react';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { FormModal, LoadState } from '@/components/common';
import {
  CALC_PARAM_FIELDS,
  CALC_YIELD_OVERRIDE_FIELD,
  DEFAULT_CALC_PARAMS,
  ENGINEER_BUTTON,
  ENGINEER_LOAD_ERRORS,
} from '@/config';
import { useCalcParams } from '@/hooks';
import type { ICalcParams } from '@/interfaces';
import { calcParamsSchema, type CalcParamsFormValues } from '@/schema';
import { formatDayLabel, formatNumber, parseDecimal } from '@/utils';
import { DecimalInput } from '@/components/engineer';

const toForm = (p: ICalcParams): CalcParamsFormValues => ({
  ...(Object.fromEntries(
    CALC_PARAM_FIELDS.map(({ key }) => [key, formatNumber(p[key], 3)]),
  ) as Omit<CalcParamsFormValues, 'specificYieldOverride'>),
  specificYieldOverride:
    p.specificYieldOverride === null
      ? ''
      : formatNumber(p.specificYieldOverride),
});

const fromForm = (v: CalcParamsFormValues): ICalcParams => ({
  ...(Object.fromEntries(
    CALC_PARAM_FIELDS.map(({ key }) => [
      key,
      parseDecimal(v[key]) ?? DEFAULT_CALC_PARAMS[key],
    ]),
  ) as Omit<ICalcParams, 'specificYieldOverride'>),
  specificYieldOverride: parseDecimal(v.specificYieldOverride),
});

/**
 * "Cilësimet": the numbers set once (ratios, prices, margin), kept on
 * the server for the whole team, with who changed them last. "Rikthe
 * vlerat fillestare" saves the starting values back.
 */
const CalcSettingsModal = ({
  opened,
  onClose,
}: {
  opened: boolean;
  onClose: () => void;
}) => {
  const calc = useCalcParams();
  const { settings } = calc;
  const params = settings?.params ?? DEFAULT_CALC_PARAMS;
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CalcParamsFormValues>({
    resolver: zodResolver(calcParamsSchema),
    defaultValues: toForm(params),
  });

  useEffect(() => {
    if (opened) reset(toForm(params));
  }, [opened, params, reset]);

  const field = (
    name: keyof CalcParamsFormValues,
    label: string,
    unit: string,
    description?: string,
  ) => (
    <Controller
      key={name}
      control={control}
      name={name}
      render={({ field: f }) => (
        <DecimalInput
          label={label}
          description={description}
          rightSection={unit}
          rightSectionWidth={unit.length > 3 ? 76 : 48}
          decimals={3}
          value={f.value}
          onChange={f.onChange}
          onBlur={f.onBlur}
          error={errors[name]?.message}
        />
      )}
    />
  );

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Cilësimet e kalkulimit'
      onSubmit={(e) =>
        void handleSubmit((v) => calc.save(fromForm(v), onClose))(e)
      }
      submitLabel='Ruaj cilësimet'
      submitColor={ENGINEER_BUTTON.ink.color}
      summary='Ruhen për të gjithë ekipin dhe vlejnë për çdo kalkulim.'
      loading={calc.saving}
      disabled={!settings}
    >
      <LoadState
        loading={calc.loading}
        error={calc.failed ? ENGINEER_LOAD_ERRORS.settings : null}
        empty={null}
        rows={6}
      >
        <Text className='text-base text-secondary'>
          {settings?.updatedBy && settings.updatedAt
            ? `Ndryshuar së fundi nga ${settings.updatedBy.fullName}, ${formatDayLabel(settings.updatedAt, { time: true })}.`
            : 'I cakton një herë për të gjithë ekipin.'}
        </Text>
        {field(
          'specificYieldOverride',
          CALC_YIELD_OVERRIDE_FIELD.label,
          CALC_YIELD_OVERRIDE_FIELD.unit,
          CALC_YIELD_OVERRIDE_FIELD.description,
        )}
        {CALC_PARAM_FIELDS.map((f) => field(f.key, f.label, f.unit))}
        <Button
          size='md'
          variant='subtle'
          leftSection={<IconRestore size={20} aria-hidden />}
          disabled={calc.isDefault || calc.saving}
          onClick={calc.resetDefaults}
        >
          Rikthe vlerat fillestare
        </Button>
      </LoadState>
    </FormModal>
  );
};

export default CalcSettingsModal;
