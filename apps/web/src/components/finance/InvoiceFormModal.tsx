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
import { DateInput } from '@mantine/dates';
import { addDays, format } from 'date-fns';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useCreateInvoice, useProjects, useUpdateInvoice } from '@/api/queries';
import { DEFAULT_PAYMENT_TERM_DAYS } from '@/config';
import { useIsMobile } from '@/hooks';
import type { IInvoice, InvoicePayload } from '@/interfaces';
import { invoiceSchema, type InvoiceFormValues } from '@/schema';

type InvoiceFormModalProps = {
  opened: boolean;
  /** Invoice being edited; undefined means "new invoice". */
  invoice?: IInvoice;
  /** Preselects the project for a new invoice. */
  projectId?: number;
  onClose: () => void;
};

const apiDate = (d: Date) => format(d, 'yyyy-MM-dd');

const toFormValues = (
  invoice?: IInvoice,
  projectId?: number,
): InvoiceFormValues => {
  const today = new Date();
  return {
    projectId: String(invoice?.projectId ?? projectId ?? ''),
    number: invoice?.number ?? '',
    amountEur: invoice ? String(invoice.amountEur) : '',
    issuedAt: invoice ? new Date(invoice.issuedAt) : today,
    dueDate: invoice
      ? new Date(invoice.dueDate)
      : addDays(today, DEFAULT_PAYMENT_TERM_DAYS),
    description: invoice?.description ?? '',
  };
};

const InvoiceFormModal = ({
  opened,
  invoice,
  projectId,
  onClose,
}: InvoiceFormModalProps) => {
  const isMobile = useIsMobile();
  const { data: projects = [] } = useProjects();
  const createInvoice = useCreateInvoice();
  const updateInvoice = useUpdateInvoice();

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: toFormValues(invoice, projectId),
  });

  useEffect(() => {
    if (opened) reset(toFormValues(invoice, projectId));
  }, [opened, invoice, projectId, reset]);

  const onSubmit = (v: InvoiceFormValues) => {
    // The schema already requires both dates; this narrows the type.
    if (!v.issuedAt || !v.dueDate) return;
    const payload: InvoicePayload = {
      projectId: Number(v.projectId),
      amountEur: Number(v.amountEur),
      issuedAt: apiDate(v.issuedAt),
      dueDate: apiDate(v.dueDate),
      description: v.description.trim() || null,
      // Blank on a new invoice: the server gives the next number.
      ...(v.number.trim() ? { number: v.number.trim() } : {}),
    };
    const options = { onSuccess: onClose };
    if (invoice) {
      updateInvoice.mutate({ id: invoice.id, payload }, options);
    } else {
      createInvoice.mutate(payload, options);
    }
  };

  const dateField = (name: 'issuedAt' | 'dueDate', label: string) => (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <DateInput
          label={label}
          withAsterisk
          valueFormat='D MMM YYYY'
          value={field.value}
          onChange={(v) => field.onChange(v ? new Date(v) : null)}
          error={errors[name]?.message}
        />
      )}
    />
  );

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={invoice ? `Ndrysho faturën ${invoice.number}` : 'Faturë e re'}
      size='lg'
      centered
      fullScreen={isMobile}
    >
      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)}>
        <Controller
          control={control}
          name='projectId'
          render={({ field }) => (
            <Select
              label='Projekti'
              withAsterisk
              searchable
              placeholder='Zgjidh projektin'
              nothingFoundMessage='Asnjë projekt'
              data={projects.map((p) => ({
                value: String(p.id),
                label: `${p.title} · ${p.partner.name}`,
              }))}
              value={field.value || null}
              onChange={(v) => field.onChange(v ?? '')}
              error={errors.projectId?.message}
            />
          )}
        />
        <SimpleGrid cols={{ base: 1, sm: 2 }} mt='sm'>
          <TextInput
            label='Shuma (€)'
            withAsterisk
            placeholder='p.sh. 4500'
            inputMode='decimal'
            {...register('amountEur')}
            error={errors.amountEur?.message}
          />
          <TextInput
            label='Numri i faturës'
            placeholder={invoice ? undefined : 'Vendoset automatikisht'}
            {...register('number')}
            error={errors.number?.message}
          />
          {dateField('issuedAt', 'Data e lëshimit')}
          {dateField('dueDate', 'Afati i pagesës')}
        </SimpleGrid>
        <Textarea
          label='Përshkrimi'
          mt='sm'
          autosize
          minRows={2}
          placeholder='p.sh. Kësti i parë 30% – avansi'
          {...register('description')}
          error={errors.description?.message}
        />

        <SheetFooter>
          <Button variant='default' onClick={onClose}>
            Anulo
          </Button>
          <Button
            type='submit'
            loading={createInvoice.isPending || updateInvoice.isPending}
          >
            {invoice ? 'Ruaj ndryshimet' : 'Krijo faturën'}
          </Button>
        </SheetFooter>
      </form>
    </Modal>
  );
};

export default InvoiceFormModal;
