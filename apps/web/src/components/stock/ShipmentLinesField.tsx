import { Box, Button, Text, TextInput } from '@mantine/core';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import {
  Controller,
  useFieldArray,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form';
import type { ShipmentFormValues } from '@/schema';
import { ProductSelect } from '@/components/stock';

type ShipmentLinesFieldProps = {
  control: Control<ShipmentFormValues>;
  register: UseFormRegister<ShipmentFormValues>;
  errors: FieldErrors<ShipmentFormValues>;
};

/** What the shipment carries: one product + quantity per line. */
const ShipmentLinesField = ({
  control,
  register,
  errors,
}: ShipmentLinesFieldProps) => {
  const { fields, append, remove } = useFieldArray({ control, name: 'lines' });

  return (
    <Box component='fieldset' className='m-0 border-0 p-0'>
      <Text component='legend' className='text-base font-medium text-default'>
        Çka sjell? <span className='text-danger-fg'>*</span>
      </Text>
      <Text className='mb-2 text-sm text-secondary'>
        Një rresht për çdo produkt: zgjidhni produktin dhe shkruani sasinë.
      </Text>
      <Box className='flex flex-col gap-3'>
        {fields.map((field, index) => {
          const lineErrors = errors.lines?.[index];
          return (
            <Box
              key={field.id}
              className='grid grid-cols-1 items-start gap-2 rounded-xl bg-surface-muted p-3 sm:grid-cols-[minmax(0,1fr)_8rem_auto] sm:bg-transparent sm:p-0'
            >
              <Controller
                control={control}
                name={`lines.${index}.productId`}
                render={({ field: product }) => (
                  <ProductSelect
                    aria-label={`Produkti në rreshtin ${index + 1}`}
                    value={product.value}
                    onChange={product.onChange}
                    error={lineErrors?.productId?.message}
                  />
                )}
              />
              <TextInput
                size='md'
                placeholder='Sasia'
                inputMode='numeric'
                aria-label={`Sasia në rreshtin ${index + 1}`}
                {...register(`lines.${index}.quantity`)}
                error={lineErrors?.quantity?.message}
              />
              <Button
                size='md'
                variant='subtle'
                color='danger'
                leftSection={<IconTrash size={18} aria-hidden />}
                aria-label={`Hiq rreshtin ${index + 1}`}
                disabled={fields.length === 1}
                onClick={() => remove(index)}
              >
                Hiq
              </Button>
            </Box>
          );
        })}
      </Box>
      {errors.lines?.root?.message && (
        <Text role='alert' className='mt-1 text-sm text-danger-fg'>
          {errors.lines.root.message}
        </Text>
      )}
      <Button
        mt='sm'
        size='md'
        variant='light'
        leftSection={<IconPlus size={18} aria-hidden />}
        onClick={() => append({ productId: '', quantity: '' })}
      >
        Shto edhe një produkt
      </Button>
    </Box>
  );
};

export default ShipmentLinesField;
