import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
  Modal,
  Select,
  SimpleGrid,
  Textarea,
  TextInput,
} from '@mantine/core';
import { SheetFooter } from '@/components/common';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useCreatePartner, useUpdatePartner } from '@/api/queries';
import { PARTNER_TYPE_OPTIONS } from '@/config';
import type { IPartner, PartnerPayload } from '@/interfaces';
import { partnerSchema, type PartnerFormValues } from '@/schema';
import { useIsMobile } from '@/hooks';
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
  const isMobile = useIsMobile();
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
      title={isEdit ? 'Ndrysho partnerin' : 'Shto partner'}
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
          <Controller
            control={control}
            name='type'
            render={({ field }) => (
              <Select
                label='Lloji'
                withAsterisk
                placeholder='Zgjidh llojin'
                data={PARTNER_TYPE_OPTIONS}
                value={field.value ?? null}
                onChange={field.onChange}
                onBlur={field.onBlur}
                error={errors.type?.message}
              />
            )}
          />
          <TextInput label='Personi kontaktues' {...register('contactName')} />
          <TextInput
            label='Email-i'
            {...register('email')}
            error={errors.email?.message}
          />
          <TextInput label='Telefoni' {...register('phone')} />
          <TextInput label='Qyteti' {...register('city')} />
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
            loading={createPartner.isPending || updatePartner.isPending}
          >
            {isEdit ? 'Ruaj ndryshimet' : 'Krijo partnerin'}
          </Button>
        </SheetFooter>
      </form>
    </Modal>
  );
};

export default PartnerFormModal;
