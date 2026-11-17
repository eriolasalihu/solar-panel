import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Modal, TextInput } from '@mantine/core';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useSetEmployeeSalary } from '@/api/queries';
import { SheetFooter } from '@/components/common';
import type { ISalaryRow } from '@/interfaces';
import { salarySchema, type SalaryFormValues } from '@/schema';

type SalaryFormModalProps = {
  /** The person whose salary is set; null keeps the modal closed. */
  row: ISalaryRow | null;
  onClose: () => void;
};

/** What a person earns a month. Empty removes the salary. */
const SalaryFormModal = ({ row, onClose }: SalaryFormModalProps) => {
  const setSalary = useSetEmployeeSalary();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SalaryFormValues>({
    resolver: zodResolver(salarySchema),
    defaultValues: { monthlyEur: '' },
  });

  useEffect(() => {
    if (row) {
      reset({
        monthlyEur: row.monthlyEur === null ? '' : String(row.monthlyEur),
      });
    }
  }, [row, reset]);

  const onSubmit = (v: SalaryFormValues) => {
    if (!row) return;
    setSalary.mutate(
      {
        employeeId: row.employee.id,
        monthlyEur: v.monthlyEur === '' ? null : Number(v.monthlyEur),
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Modal
      opened={Boolean(row)}
      onClose={onClose}
      title={row ? `Rroga mujore: ${row.employee.fullName}` : ''}
      centered
    >
      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)}>
        <TextInput
          label='Rroga mujore (€)'
          description='Lëre bosh nëse ky person nuk merr rrogë.'
          inputMode='decimal'
          {...register('monthlyEur')}
          error={errors.monthlyEur?.message}
        />
        <SheetFooter>
          <Button variant='default' onClick={onClose}>
            Anulo
          </Button>
          <Button type='submit' loading={setSalary.isPending}>
            Ruaj
          </Button>
        </SheetFooter>
      </form>
    </Modal>
  );
};

export default SalaryFormModal;
