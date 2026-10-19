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
import { useCreateLead, useUpdateLead } from '@/api/queries';
import {
  LEAD_SOURCE_OPTIONS,
  LEAD_STATUSES,
  PARTNER_TYPE_OPTIONS,
} from '@/config';
import { useIsMobile } from '@/hooks';
import {
  LeadSource,
  LeadStatus,
  PartnerType,
  type ILead,
  type LeadPayload,
} from '@/interfaces';
import { leadSchema, type LeadFormValues } from '@/schema';
import { emptyToNull } from '@/utils';

type LeadFormModalProps = {
  opened: boolean;
  /** Lead being edited; undefined means "new lead". */
  lead?: ILead;
  onClose: () => void;
};

const toFormValues = (lead?: ILead): LeadFormValues => ({
  fullName: lead?.fullName ?? '',
  company: lead?.company ?? '',
  email: lead?.email ?? '',
  phone: lead?.phone ?? '',
  city: lead?.city ?? '',
  partnerType: lead?.partnerType ?? PartnerType.RESIDENTIAL,
  source: lead?.source ?? LeadSource.PHONE,
  status:
    !lead || lead.status === LeadStatus.CONVERTED
      ? LeadStatus.NEW
      : lead.status,
  estimatedKw: lead?.estimatedKw == null ? '' : String(lead.estimatedKw),
  notes: lead?.notes ?? '',
});

const toPayload = (v: LeadFormValues): LeadPayload => ({
  fullName: v.fullName.trim(),
  company: emptyToNull(v.company),
  email: emptyToNull(v.email),
  phone: emptyToNull(v.phone),
  city: emptyToNull(v.city),
  partnerType: v.partnerType,
  source: v.source,
  status: v.status,
  estimatedKw: v.estimatedKw.trim() === '' ? null : Number(v.estimatedKw),
  notes: emptyToNull(v.notes),
});

const LeadFormModal = ({ opened, lead, onClose }: LeadFormModalProps) => {
  const isMobile = useIsMobile();
  const isConverted = lead?.status === LeadStatus.CONVERTED;
  const createLead = useCreateLead();
  const updateLead = useUpdateLead();

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<LeadFormValues>({
    resolver: zodResolver(leadSchema),
    defaultValues: toFormValues(lead),
  });

  useEffect(() => {
    if (opened) reset(toFormValues(lead));
  }, [opened, lead, reset]);

  const onSubmit = (values: LeadFormValues) => {
    const payload = toPayload(values);
    const options = { onSuccess: onClose };
    if (lead) {
      // A converted lead's status is locked on the server; don't send it.
      const { status, ...rest } = payload;
      updateLead.mutate(
        { id: lead.id, payload: isConverted ? rest : { ...rest, status } },
        options,
      );
    } else {
      createLead.mutate(payload, options);
    }
  };

  const select = (
    name: 'partnerType' | 'source' | 'status',
    label: string,
    data: { value: string; label: string }[],
    disabled = false,
  ) => (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Select
          label={label}
          allowDeselect={false}
          data={data}
          value={field.value}
          onChange={(v) => v && field.onChange(v)}
          disabled={disabled}
        />
      )}
    />
  );

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={lead ? 'Ndrysho klientin' : 'Klient i ri'}
      size='lg'
      centered
      fullScreen={isMobile}
    >
      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)}>
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <TextInput
            label='Emri i plotë'
            withAsterisk
            placeholder='Me kë keni folur?'
            {...register('fullName')}
            error={errors.fullName?.message}
          />
          <TextInput
            label='Kompania'
            placeholder='Lëreni bosh për pronarët e shtëpive'
            {...register('company')}
          />
          <TextInput
            label='Telefoni'
            placeholder='+383 44 …'
            {...register('phone')}
          />
          <TextInput
            label='Email-i'
            {...register('email')}
            error={errors.email?.message}
          />
          <TextInput label='Qyteti' {...register('city')} />
          <TextInput
            label='Madhësia e vlerësuar (kW)'
            placeholder='p.sh. 8.5'
            inputMode='decimal'
            {...register('estimatedKw')}
            error={errors.estimatedKw?.message}
          />
          {select('partnerType', 'Lloji i klientit', PARTNER_TYPE_OPTIONS)}
          {select('source', 'Burimi', LEAD_SOURCE_OPTIONS)}
          {select(
            'status',
            'Statusi',
            LEAD_STATUSES.filter((s) => s.status !== LeadStatus.CONVERTED).map(
              (s) => ({ value: s.status, label: s.label }),
            ),
            isConverted,
          )}
        </SimpleGrid>
        <Textarea
          label='Shënime'
          mt='sm'
          autosize
          minRows={3}
          placeholder='Çatia, buxheti, koha më e mirë për t’u thirrur…'
          {...register('notes')}
        />

        <SheetFooter>
          <Button variant='default' onClick={onClose}>
            Anulo
          </Button>
          <Button
            type='submit'
            loading={createLead.isPending || updateLead.isPending}
          >
            {lead ? 'Ruaj ndryshimet' : 'Shto klient'}
          </Button>
        </SheetFooter>
      </form>
    </Modal>
  );
};

export default LeadFormModal;
