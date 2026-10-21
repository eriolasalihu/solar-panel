import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Modal, SimpleGrid, Textarea, TextInput } from '@mantine/core';
import { SheetFooter } from '@/components/common';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useCreateSupplier, useUpdateSupplier } from '@/api/queries';
import type { ISupplier, SupplierPayload } from '@/interfaces';
import { supplierSchema, type SupplierFormValues } from '@/schema';
import { useIsMobile } from '@/hooks';
import { emptyToNull } from '@/utils';

type SupplierFormModalProps = {
  opened: boolean;
  /** Supplier being edited; undefined means "create". */
  supplier?: ISupplier;
  onClose: () => void;
};

const toFormValues = (supplier?: ISupplier): SupplierFormValues => ({
  name: supplier?.name ?? '',
  country: supplier?.country ?? 'China',
  contactName: supplier?.contactName ?? '',
  email: supplier?.email ?? '',
  phone: supplier?.phone ?? '',
  notes: supplier?.notes ?? '',
});

const toPayload = (values: SupplierFormValues): SupplierPayload => ({
  name: values.name.trim(),
  country: values.country.trim(),
  contactName: emptyToNull(values.contactName),
  email: emptyToNull(values.email),
  phone: emptyToNull(values.phone),
  notes: emptyToNull(values.notes),
});

const SupplierFormModal = ({
  opened,
  supplier,
  onClose,
}: SupplierFormModalProps) => {
  const isMobile = useIsMobile();
  const isEdit = Boolean(supplier);
  const createSupplier = useCreateSupplier();
  const updateSupplier = useUpdateSupplier();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SupplierFormValues>({
    resolver: zodResolver(supplierSchema),
    defaultValues: toFormValues(supplier),
  });

  useEffect(() => {
    if (opened) reset(toFormValues(supplier));
  }, [opened, supplier, reset]);

  const onSubmit = (values: SupplierFormValues) => {
    const payload = toPayload(values);
    const options = { onSuccess: onClose };
    if (supplier) {
      updateSupplier.mutate({ id: supplier.id, payload }, options);
    } else {
      createSupplier.mutate(payload, options);
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={isEdit ? 'Ndrysho furnitorin' : 'Shto furnitor'}
      size='lg'
      centered
      // Full screen on phones so the keyboard doesn't squeeze the form.
      fullScreen={isMobile}
    >
      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)}>
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <TextInput
            label='Emri'
            withAsterisk
            {...register('name')}
            error={errors.name?.message}
          />
          <TextInput
            label='Shteti'
            withAsterisk
            {...register('country')}
            error={errors.country?.message}
          />
          <TextInput label='Personi kontaktues' {...register('contactName')} />
          <TextInput
            label='Email-i'
            {...register('email')}
            error={errors.email?.message}
          />
          <TextInput label='Telefoni' {...register('phone')} />
        </SimpleGrid>
        <Textarea
          label='Shënime'
          mt='sm'
          autosize
          minRows={3}
          {...register('notes')}
        />

        <SheetFooter>
          <Button variant='default' onClick={onClose}>
            Anulo
          </Button>
          <Button
            type='submit'
            loading={createSupplier.isPending || updateSupplier.isPending}
          >
            {isEdit ? 'Ruaj ndryshimet' : 'Krijo furnitorin'}
          </Button>
        </SheetFooter>
      </form>
    </Modal>
  );
};

export default SupplierFormModal;
