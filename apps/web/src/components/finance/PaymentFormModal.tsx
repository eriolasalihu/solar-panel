import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
  Modal,
  Select,
  SimpleGrid,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { SheetFooter } from '@/components/common';
import { DateInput } from '@mantine/dates';
import { format } from 'date-fns';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useAddPayment } from '@/api/queries';
import { PAYMENT_METHOD_OPTIONS } from '@/config';
import { useIsMobile } from '@/hooks';
import { PaymentMethod, type IInvoice } from '@/interfaces';
import { paymentSchema, type PaymentFormValues } from '@/schema';
import { formatEur } from '@/utils';

type PaymentFormModalProps = {
  /** The invoice being paid; null keeps the modal closed. */
  invoice: IInvoice | null;
  onClose: () => void;
};

// Starts with the whole remaining balance, paid today by bank transfer.
const toFormValues = (invoice: IInvoice | null): PaymentFormValues => ({
  amountEur: invoice ? String(invoice.balanceEur) : '',
  paidAt: new Date(),
  method: PaymentMethod.BANK_TRANSFER,
  note: '',
});

const PaymentFormModal = ({ invoice, onClose }: PaymentFormModalProps) => {
  const isMobile = useIsMobile();
  const addPayment = useAddPayment();

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: toFormValues(invoice),
  });

  useEffect(() => {
    if (invoice) reset(toFormValues(invoice));
  }, [invoice, reset]);

  const onSubmit = (v: PaymentFormValues) => {
    if (!invoice || !v.paidAt) return;
    addPayment.mutate(
      {
        invoiceId: invoice.id,
        payload: {
          amountEur: Number(v.amountEur),
          paidAt: format(v.paidAt, 'yyyy-MM-dd'),
          method: v.method,
          note: v.note.trim() || null,
        },
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Modal
      opened={Boolean(invoice)}
      onClose={onClose}
      title={invoice ? `Pagesë për faturën ${invoice.number}` : ''}
      centered
      fullScreen={isMobile}
    >
      {invoice && (
        <Text className='mb-3 text-sm text-secondary'>
          Mbetet për t’u paguar:{' '}
          <span className='font-semibold text-default'>
            {formatEur(invoice.balanceEur)}
          </span>
        </Text>
      )}
      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)}>
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <TextInput
            label='Shuma (€)'
            withAsterisk
            inputMode='decimal'
            {...register('amountEur')}
            error={errors.amountEur?.message}
          />
          <Controller
            control={control}
            name='paidAt'
            render={({ field }) => (
              <DateInput
                label='Data e pagesës'
                withAsterisk
                valueFormat='D MMM YYYY'
                value={field.value}
                onChange={(v) => field.onChange(v ? new Date(v) : null)}
                error={errors.paidAt?.message}
              />
            )}
          />
        </SimpleGrid>
        <Controller
          control={control}
          name='method'
          render={({ field }) => (
            <Select
              label='Mënyra e pagesës'
              mt='sm'
              allowDeselect={false}
              data={PAYMENT_METHOD_OPTIONS}
              value={field.value}
              onChange={(v) => v && field.onChange(v)}
            />
          )}
        />
        <Textarea
          label='Shënim'
          mt='sm'
          autosize
          minRows={2}
          placeholder='p.sh. Referenca e bankës'
          {...register('note')}
          error={errors.note?.message}
        />

        <SheetFooter>
          <Button variant='default' onClick={onClose}>
            Anulo
          </Button>
          <Button type='submit' loading={addPayment.isPending}>
            Regjistro pagesën
          </Button>
        </SheetFooter>
      </form>
    </Modal>
  );
};

export default PaymentFormModal;
