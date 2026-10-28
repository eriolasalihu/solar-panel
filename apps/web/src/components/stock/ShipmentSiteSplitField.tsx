import {
  ActionIcon,
  Box,
  Button,
  Select,
  Text,
  TextInput,
} from '@mantine/core';
import { IconMapPin, IconPlus, IconX } from '@tabler/icons-react';
import {
  Controller,
  useFieldArray,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form';
import type { IShipmentLine } from '@/interfaces';
import type { ReceiveShipmentFormValues } from '@/schema';
import { formatQuantity } from '@/utils';

type ShipmentSiteSplitFieldProps = {
  control: Control<ReceiveShipmentFormValues>;
  register: UseFormRegister<ReceiveShipmentFormValues>;
  errors: FieldErrors<ReceiveShipmentFormValues>;
  lines: IShipmentLine[];
  /** What is left for the depot, per line (negative: too much sent on). */
  depotLeft: number[];
  projectOptions: { value: string; label: string }[];
};

/**
 * "Malli arriti" for a shipment to the depot: what arrived, how much of
 * each product stays in the depot, and blocks to send a part straight on to
 * one or more project sites (one block per project, a quantity per
 * product). Each block becomes a shipment to that site, which its manager
 * confirms when it gets there.
 */
const ShipmentSiteSplitField = ({
  control,
  register,
  errors,
  lines,
  depotLeft,
  projectOptions,
}: ShipmentSiteSplitFieldProps) => {
  const { fields, append, remove } = useFieldArray({ control, name: 'sites' });

  return (
    <Box className='flex flex-col gap-3'>
      <Box
        component='ul'
        className='divide-y divide-line rounded-lg border border-line'
      >
        <Box
          component='li'
          className='flex items-center gap-3 px-3 py-1.5 text-xs font-medium text-secondary'
        >
          <span className='min-w-0 flex-1'>Produkti</span>
          <span className='w-24 text-right'>Erdhën</span>
          <span className='w-24 text-right'>Në depo</span>
        </Box>
        {lines.map((line, i) => {
          const left = depotLeft[i] ?? line.quantity;
          return (
            <Box
              component='li'
              key={line.id}
              className='flex items-center gap-3 px-3 py-2 text-sm'
            >
              <Text className='min-w-0 flex-1 truncate text-sm text-default'>
                {line.product.name}
              </Text>
              <span className='w-24 text-right tabular-nums text-secondary'>
                {formatQuantity(line.quantity, line.product.unit)}
              </span>
              <span
                className={`w-24 text-right font-semibold tabular-nums ${
                  left < 0 ? 'text-danger-fg' : 'text-default'
                }`}
              >
                {formatQuantity(left, line.product.unit)}
              </span>
            </Box>
          );
        })}
      </Box>

      {fields.map((field, siteIndex) => {
        const siteErrors = errors.sites?.[siteIndex];
        return (
          <Box
            key={field.id}
            className='flex flex-col gap-2 rounded-lg border border-line bg-surface-muted p-3'
          >
            <Box className='flex items-start gap-2'>
              <Controller
                control={control}
                name={`sites.${siteIndex}.projectId`}
                render={({ field: projectField }) => (
                  <Select
                    className='flex-1'
                    label='Drejt e në terren, te projekti'
                    leftSection={<IconMapPin size={16} aria-hidden />}
                    searchable
                    placeholder='Zgjidhni projektin'
                    nothingFoundMessage='Nuk u gjet asnjë projekt'
                    data={projectOptions}
                    value={projectField.value || null}
                    onChange={(v) => projectField.onChange(v ?? '')}
                    error={siteErrors?.projectId?.message}
                  />
                )}
              />
              <ActionIcon
                mt={26}
                size={36}
                variant='subtle'
                color='neutral'
                aria-label='Hiq këtë projekt'
                onClick={() => remove(siteIndex)}
              >
                <IconX size={18} />
              </ActionIcon>
            </Box>
            {lines.map((line, lineIndex) => (
              <Box key={line.id} className='flex items-center gap-3'>
                <Text className='min-w-0 flex-1 truncate text-sm text-default'>
                  {line.product.name}
                </Text>
                <TextInput
                  className='w-28'
                  inputMode='numeric'
                  placeholder='0'
                  aria-label={`Sa ${line.product.name} shkojnë në këtë projekt`}
                  {...register(`sites.${siteIndex}.quantities.${lineIndex}`)}
                  error={Boolean(siteErrors?.quantities?.[lineIndex])}
                />
              </Box>
            ))}
            {siteErrors?.quantities?.message && (
              <Text className='text-xs text-danger-fg'>
                {siteErrors.quantities.message}
              </Text>
            )}
          </Box>
        );
      })}

      <Button
        variant='light'
        size='sm'
        className='self-start'
        leftSection={<IconPlus size={16} aria-hidden />}
        onClick={() =>
          append({ projectId: '', quantities: lines.map(() => '') })
        }
      >
        {fields.length === 0
          ? 'Një pjesë shkon drejt e në terren'
          : 'Shto edhe një projekt'}
      </Button>
    </Box>
  );
};

export default ShipmentSiteSplitField;
