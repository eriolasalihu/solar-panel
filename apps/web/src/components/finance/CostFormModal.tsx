import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
  FileInput,
  Modal,
  Select,
  SimpleGrid,
  Textarea,
  TextInput,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { IconPaperclip } from '@tabler/icons-react';
import { format } from 'date-fns';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  useCreateFinanceCost,
  useProjects,
  useUpdateFinanceCost,
} from '@/api/queries';
import { SheetFooter } from '@/components/common';
import { FINANCE_COST_CATEGORY_OPTIONS, FINANCE_COST_TEXT } from '@/config';
import { useIsMobile } from '@/hooks';
import {
  FinanceCostCategory,
  FinanceCostKind,
  type IFinanceCost,
} from '@/interfaces';
import { costSchema, type CostFormValues } from '@/schema';

type CostFormModalProps = {
  opened: boolean;
  kind: FinanceCostKind;
  /** The cost being changed; none = a new one. */
  cost?: IFinanceCost;
  onClose: () => void;
};

const toDate = (day: string | null | undefined) =>
  day ? new Date(`${day}T00:00:00`) : null;
const toDay = (date: Date | null) => (date ? format(date, 'yyyy-MM-dd') : null);

const toFormValues = (cost?: IFinanceCost): CostFormValues => ({
  date: toDate(cost?.date) ?? new Date(),
  amountEur: cost ? String(cost.amountEur) : '',
  category: cost?.category ?? FinanceCostCategory.OTHER,
  party: cost?.party ?? '',
  documentNumber: cost?.documentNumber ?? '',
  description: cost?.description ?? '',
  dueDate: toDate(cost?.dueDate),
  paidAt: toDate(cost?.paidAt),
  projectId: cost?.project ? String(cost.project.id) : '',
});

/**
 * A bill ACE received, or an expense: the same few fields, with the bill's
 * own ones (its number, the due date, the day it was paid) only for a
 * bill. The paper (PDF or photo) can be added here.
 */
const CostFormModal = ({ opened, kind, cost, onClose }: CostFormModalProps) => {
  const isMobile = useIsMobile();
  const text = FINANCE_COST_TEXT[kind];
  const bill = kind === FinanceCostKind.BILL;
  const create = useCreateFinanceCost();
  const update = useUpdateFinanceCost();
  const { data: projects = [] } = useProjects({}, opened);
  const [file, setFile] = useState<File | null>(null);

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CostFormValues>({
    resolver: zodResolver(costSchema),
    defaultValues: toFormValues(cost),
  });

  useEffect(() => {
    if (opened) {
      reset(toFormValues(cost));
      setFile(null);
    }
  }, [opened, cost, reset]);

  const onSubmit = (v: CostFormValues) => {
    const date = toDay(v.date);
    if (!date) return;
    const fields = {
      date,
      amountEur: Number(v.amountEur),
      category: v.category,
      party: v.party.trim() || null,
      documentNumber: bill ? v.documentNumber.trim() || null : null,
      description: v.description.trim() || null,
      dueDate: bill ? toDay(v.dueDate) : null,
      paidAt: bill ? toDay(v.paidAt) : null,
      projectId: v.projectId ? Number(v.projectId) : null,
    };
    if (cost) {
      update.mutate(
        { id: cost.id, payload: fields, file },
        { onSuccess: onClose },
      );
    } else {
      create.mutate(
        { payload: { kind, ...fields }, file },
        { onSuccess: onClose },
      );
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={cost ? text.edit : text.add}
      centered
      size='lg'
      fullScreen={isMobile}
    >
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
            name='date'
            render={({ field }) => (
              <DateInput
                label={bill ? 'Data e faturës' : 'Data'}
                withAsterisk
                valueFormat='D MMM YYYY'
                value={field.value}
                onChange={(v) => field.onChange(v ? new Date(v) : null)}
                error={errors.date?.message}
              />
            )}
          />
          <TextInput
            label={text.party}
            {...register('party')}
            error={errors.party?.message}
          />
          <Controller
            control={control}
            name='category'
            render={({ field }) => (
              <Select
                label='Kategoria'
                allowDeselect={false}
                data={FINANCE_COST_CATEGORY_OPTIONS}
                value={field.value}
                onChange={(v) => v && field.onChange(v)}
              />
            )}
          />
          {bill && (
            <>
              <TextInput
                label='Numri i faturës'
                {...register('documentNumber')}
                error={errors.documentNumber?.message}
              />
              <Controller
                control={control}
                name='dueDate'
                render={({ field }) => (
                  <DateInput
                    label='Afati i pagesës'
                    clearable
                    valueFormat='D MMM YYYY'
                    value={field.value}
                    onChange={(v) => field.onChange(v ? new Date(v) : null)}
                  />
                )}
              />
              <Controller
                control={control}
                name='paidAt'
                render={({ field }) => (
                  <DateInput
                    label='E paguar më'
                    description='Lëre bosh nëse nuk është paguar ende.'
                    clearable
                    valueFormat='D MMM YYYY'
                    value={field.value}
                    onChange={(v) => field.onChange(v ? new Date(v) : null)}
                  />
                )}
              />
            </>
          )}
          <Controller
            control={control}
            name='projectId'
            render={({ field }) => (
              <Select
                label='Projekti (nuk është i detyrueshëm)'
                searchable
                clearable
                data={projects.map((p) => ({
                  value: String(p.id),
                  label: p.title,
                }))}
                value={field.value || null}
                onChange={(v) => field.onChange(v ?? '')}
              />
            )}
          />
        </SimpleGrid>
        <Textarea
          label='Përshkrimi'
          mt='sm'
          autosize
          minRows={2}
          {...register('description')}
          error={errors.description?.message}
        />
        <FileInput
          mt='sm'
          label={
            bill ? 'Fatura (PDF ose foto)' : 'Kuponi ose fatura (PDF ose foto)'
          }
          description={
            cost?.file
              ? `Tani: ${cost.file.name}. Zgjidh një tjetër për ta zëvendësuar.`
              : 'Deri në 20 MB.'
          }
          placeholder='Zgjidh skedarin'
          leftSection={<IconPaperclip size={16} />}
          accept='application/pdf,image/*,.doc,.docx,.xls,.xlsx'
          clearable
          value={file}
          onChange={setFile}
        />

        <SheetFooter>
          <Button variant='default' onClick={onClose}>
            Anulo
          </Button>
          <Button type='submit' loading={create.isPending || update.isPending}>
            Ruaj
          </Button>
        </SheetFooter>
      </form>
    </Modal>
  );
};

export default CostFormModal;
