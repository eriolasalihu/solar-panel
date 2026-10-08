import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Button, Group, Select, TextInput } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useCreateWarehouse, useWarehouses } from '@/api/queries';
import { useStockPermissions } from '@/hooks';
import { warehouseSchema, type WarehouseFormValues } from '@/schema';

type WarehouseFieldProps = {
  /** The warehouse id as a string; '' for none. */
  value: string;
  onChange: (value: string) => void;
};

/** Pick a warehouse, or add a new one inline and pick it. */
const WarehouseField = ({ value, onChange }: WarehouseFieldProps) => {
  const { canManage } = useStockPermissions();
  const { data: warehouses = [], isLoading } = useWarehouses();
  const createWarehouse = useCreateWarehouse();
  const [adding, setAdding] = useState(false);

  // Not a nested <form>: the profile form around it has its own submit.
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<WarehouseFormValues>({
    resolver: zodResolver(warehouseSchema),
    defaultValues: { name: '' },
  });

  const add = handleSubmit(({ name }) =>
    createWarehouse.mutate(
      { name: name.trim() },
      {
        onSuccess: (warehouse) => {
          onChange(String(warehouse.id));
          reset({ name: '' });
          setAdding(false);
        },
      },
    ),
  );

  return (
    <Box>
      <Select
        size='md'
        label='Në cilën depo qëndron?'
        description='Zgjidhni depon, ose shtoni një të re.'
        clearable
        placeholder={isLoading ? 'Duke u ngarkuar…' : 'Pa depo'}
        nothingFoundMessage='Ende nuk ka depo'
        data={warehouses.map((w) => ({ value: String(w.id), label: w.name }))}
        value={value || null}
        onChange={(v) => onChange(v ?? '')}
      />
      {canManage && !adding && (
        <Button
          mt='xs'
          size='md'
          variant='subtle'
          leftSection={<IconPlus size={16} aria-hidden />}
          onClick={() => setAdding(true)}
        >
          Depo e re
        </Button>
      )}
      {adding && (
        <Group mt='xs' gap='xs' align='flex-start'>
          <TextInput
            size='md'
            className='flex-1'
            placeholder='Emri i depos, p.sh. Depoja Prishtinë'
            aria-label='Emri i depos së re'
            data-autofocus
            {...register('name')}
            error={errors.name?.message}
            onKeyDown={(e) => {
              // Enter would submit the whole profile form.
              if (e.key === 'Enter') {
                e.preventDefault();
                void add();
              }
            }}
          />
          <Button
            size='md'
            loading={createWarehouse.isPending}
            onClick={() => void add()}
          >
            Shto depon
          </Button>
          <Button size='md' variant='default' onClick={() => setAdding(false)}>
            Mbyll
          </Button>
        </Group>
      )}
    </Box>
  );
};

export default WarehouseField;
