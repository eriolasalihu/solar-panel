import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Modal, SimpleGrid, Textarea, TextInput } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { format } from 'date-fns';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { usePaySalary } from '@/api/queries';
import { SheetFooter } from '@/components/common';
import type { ISalaryRow } from '@/interfaces';
import { salaryPaymentSchema, type SalaryPaymentFormValues } from '@/schema';

type SalaryPayModalProps = {
  /** The person being paid; null keeps the modal closed. */
  row: ISalaryRow | null;
  /** yyyy-MM */
  month: string;
  /** "nëntor 2026" */
  monthLabel: string;
  onClose: () => void;
};

// Starts with the person's monthly salary, paid today.
const toFormValues = (row: ISalaryRow | null): SalaryPaymentFormValues => ({
  amountEur: row?.monthlyEur ? String(row.monthlyEur) : '',
  paidAt: new Date(),
  note: '',
});

/** A month's salary was paid: how much and when. */
const SalaryPayModal = ({
  row,
  month,
  monthLabel,
  onClose,
}: SalaryPayModalProps) => {
  const pay = usePaySalary();
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SalaryPaymentFormValues>({
    resolver: zodResolver(salaryPaymentSchema),
    defaultValues: toFormValues(row),
  });

  useEffect(() => {
    if (row) reset(toFormValues(row));
  }, [row, reset]);

  const onSubmit = (v: SalaryPaymentFormValues) => {
    if (!row || !v.paidAt) return;
    pay.mutate(
      {
        employeeId: row.employee.id,
        month,
        amountEur: Number(v.amountEur),
        paidAt: format(v.paidAt, 'yyyy-MM-dd'),
        note: v.note.trim() || null,
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Modal
      opened={Boolean(row)}
      onClose={onClose}
      title={row ? `Rroga e ${monthLabel}: ${row.employee.fullName}` : ''}
      centered
    >
      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)}>
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <TextInput
            label='Shuma e paguar (€)'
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
        <Textarea
          label='Shënim'
          mt='sm'
          autosize
          minRows={2}
          placeholder='p.sh. me bonus, pa ditët e pushimit'
          {...register('note')}
          error={errors.note?.message}
        />
        <SheetFooter>
          <Button variant='default' onClick={onClose}>
            Anulo
          </Button>
          <Button type='submit' loading={pay.isPending}>
            Shëno të paguar
          </Button>
        </SheetFooter>
      </form>
    </Modal>
  );
};

export default SalaryPayModal;
