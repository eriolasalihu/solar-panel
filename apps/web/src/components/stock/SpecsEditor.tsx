import { ActionIcon, Box, Button, Text, TextInput } from '@mantine/core';
import {
  IconArrowDown,
  IconArrowUp,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react';
import {
  useFieldArray,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form';
import type { StockProfileFormValues } from '@/schema';

type SpecsEditorProps = {
  control: Control<StockProfileFormValues>;
  register: UseFormRegister<StockProfileFormValues>;
  errors: FieldErrors<StockProfileFormValues>;
};

const MAX_SPECS = 30;

/** Ordered name/value rows ("Fuqia" – "550 W"): add, remove, reorder. */
const SpecsEditor = ({ control, register, errors }: SpecsEditorProps) => {
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: 'specs',
  });

  return (
    <Box component='fieldset' className='m-0 border-0 p-0'>
      <Text component='legend' className='text-base font-medium text-default'>
        Të dhënat teknike (nuk janë të detyrueshme)
      </Text>
      <Text className='mb-2 text-sm text-secondary'>
        Një rresht për çdo të dhënë, p.sh. Fuqia – 550 W, Garancia – 12 vjet.
      </Text>
      <Box className='flex flex-col gap-3'>
        {fields.map((field, index) => {
          const rowErrors = errors.specs?.[index];
          const name = `rreshtin ${index + 1}`;
          return (
            <Box
              key={field.id}
              className='grid grid-cols-1 gap-2 rounded-xl bg-surface-muted p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] sm:bg-transparent sm:p-0'
            >
              <TextInput
                size='md'
                placeholder='Emri, p.sh. Fuqia'
                aria-label={`Emri në rreshtin ${index + 1}`}
                {...register(`specs.${index}.label`)}
                error={rowErrors?.label?.message}
              />
              <TextInput
                size='md'
                placeholder='Vlera, p.sh. 550 W'
                aria-label={`Vlera në rreshtin ${index + 1}`}
                {...register(`specs.${index}.value`)}
                error={rowErrors?.value?.message}
              />
              <Box className='flex items-center gap-1'>
                <ActionIcon
                  variant='subtle'
                  color='neutral'
                  size='xl'
                  aria-label={`Ngjit lart ${name}`}
                  disabled={index === 0}
                  onClick={() => move(index, index - 1)}
                >
                  <IconArrowUp size={20} />
                </ActionIcon>
                <ActionIcon
                  variant='subtle'
                  color='neutral'
                  size='xl'
                  aria-label={`Zbrit poshtë ${name}`}
                  disabled={index === fields.length - 1}
                  onClick={() => move(index, index + 1)}
                >
                  <IconArrowDown size={20} />
                </ActionIcon>
                <Button
                  size='md'
                  variant='subtle'
                  color='danger'
                  leftSection={<IconTrash size={18} aria-hidden />}
                  aria-label={`Hiq ${name}`}
                  onClick={() => remove(index)}
                >
                  Hiq
                </Button>
              </Box>
            </Box>
          );
        })}
      </Box>
      {errors.specs?.root?.message && (
        <Text role='alert' className='mt-1 text-sm text-danger-fg'>
          {errors.specs.root.message}
        </Text>
      )}
      <Button
        mt='sm'
        size='md'
        variant='light'
        leftSection={<IconPlus size={18} aria-hidden />}
        disabled={fields.length >= MAX_SPECS}
        onClick={() => append({ label: '', value: '' })}
      >
        Shto një të dhënë
      </Button>
    </Box>
  );
};

export default SpecsEditor;
