import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
  Group,
  Modal,
  Select,
  SimpleGrid,
  Textarea,
  TextInput,
} from '@mantine/core';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useCreatePartner, useUpdatePartner } from '@/api/queries';
import { PARTNER_TYPE_OPTIONS } from '@/config';
import type { IPartner, PartnerPayload } from '@/interfaces';
import { partnerSchema, type PartnerFormValues } from '@/schema';
import { emptyToNull } from '@/utils';

type PartnerFormModalProps = {
  opened: boolean;
  /** Partner being edited; undefined means "create". */
  partner?: IPartner;
  onClose: () => void;
};

const toFormValues = (partner?: IPartner): PartnerFormValues => ({
  name: partner?.name ?? '',
  type: partner?.type as PartnerFormValues['type'],
  contactName: partner?.contactName ?? '',
  email: partner?.email ?? '',
  phone: partner?.phone ?? '',
  city: partner?.city ?? '',
  notes: partner?.notes ?? '',
});

const toPayload = (values: PartnerFormValues): PartnerPayload => ({
  name: values.name.trim(),
  type: values.type,
  contactName: emptyToNull(values.contactName),
  email: emptyToNull(values.email),
  phone: emptyToNull(values.phone),
  city: emptyToNull(values.city),
  notes: emptyToNull(values.notes),
});

const PartnerFormModal = ({
  opened,
  partner,
  onClose,
}: PartnerFormModalProps) => {
  const isEdit = Boolean(partner);
  const createPartner = useCreatePartner();
  const updatePartner = useUpdatePartner();

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PartnerFormValues>({
    resolver: zodResolver(partnerSchema),
    defaultValues: toFormValues(partner),
  });

  useEffect(() => {
    if (opened) reset(toFormValues(partner));
  }, [opened, partner, reset]);

  const onSubmit = (values: PartnerFormValues) => {
    const payload = toPayload(values);
    const options = { onSuccess: onClose };
    if (partner) {
      updatePartner.mutate({ id: partner.id, payload }, options);
    } else {
      createPartner.mutate(payload, options);
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={isEdit ? 'Edit partner' : 'Add partner'}
      size='lg'
      centered
    >
      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)}>
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <TextInput
            label='Name'
            withAsterisk
            {...register('name')}
            error={errors.name?.message}
          />
          <Controller
            control={control}
            name='type'
            render={({ field }) => (
              <Select
                label='Type'
                withAsterisk
                placeholder='Select type'
                data={PARTNER_TYPE_OPTIONS}
                value={field.value ?? null}
                onChange={field.onChange}
                onBlur={field.onBlur}
                error={errors.type?.message}
              />
            )}
          />
          <TextInput label='Contact name' {...register('contactName')} />
          <TextInput
            label='Email'
            {...register('email')}
            error={errors.email?.message}
          />
          <TextInput label='Phone' {...register('phone')} />
          <TextInput label='City' {...register('city')} />
        </SimpleGrid>
        <Textarea
          label='Notes'
          mt='sm'
          autosize
          minRows={3}
          {...register('notes')}
        />

        <Group justify='flex-end' mt='lg'>
          <Button variant='default' onClick={onClose}>
            Cancel
          </Button>
          <Button
            type='submit'
            loading={createPartner.isPending || updatePartner.isPending}
          >
            {isEdit ? 'Save changes' : 'Create partner'}
          </Button>
        </Group>
      </form>
    </Modal>
  );
};

export default PartnerFormModal;
