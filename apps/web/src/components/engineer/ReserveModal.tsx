import { zodResolver } from '@hookform/resolvers/zod';
import { Select, Text, TextInput } from '@mantine/core';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useRequestMaterial } from '@/api/queries';
import { Callout, FormModal } from '@/components/common';
import { ENGINEER_BUTTON, STOCK_UNIT_LABELS } from '@/config';
import type { IEngineerProject, IEngineerStockItem } from '@/interfaces';
import { reserveSchema, type ReserveFormValues } from '@/schema';
import { formatQuantity, freeOf, parseCount } from '@/utils';

type ReserveModalProps = {
  opened: boolean;
  onClose: () => void;
  projects: IEngineerProject[];
  items: IEngineerStockItem[];
};

const EMPTY: ReserveFormValues = { projectId: '', itemId: '', quantity: '' };

/** "+ Rezervo për projekt": a request to Besi for one item. */
const ReserveModal = ({
  opened,
  onClose,
  projects,
  items,
}: ReserveModalProps) => {
  const request = useRequestMaterial();
  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ReserveFormValues>({
    resolver: zodResolver(reserveSchema),
    defaultValues: EMPTY,
  });

  useEffect(() => {
    if (opened) reset(EMPTY);
  }, [opened, reset]);

  const [projectId, itemId, quantityText] = watch([
    'projectId',
    'itemId',
    'quantity',
  ]);
  const item = items.find((i) => String(i.id) === itemId);
  const project = projects.find((p) => String(p.id) === projectId);
  const quantity = parseCount(quantityText);
  const free = item ? freeOf(item) : 0;

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Rezervo për projekt'
      size='md'
      onSubmit={(e) =>
        void handleSubmit((v) =>
          request.mutate(
            {
              projectId: Number(v.projectId),
              lines: [
                { itemId: Number(v.itemId), quantity: Number(v.quantity) },
              ],
            },
            { onSuccess: onClose },
          ),
        )(e)
      }
      submitLabel='Dërgo te Besi'
      submitColor={ENGINEER_BUTTON.ink.color}
      summary={
        item && project && quantity
          ? `Kërkon ${formatQuantity(quantity, item.unit)} ${item.name} për ${project.name}. Besi e miraton te Stoku.`
          : 'Zgjidh projektin, artikullin dhe sasinë.'
      }
      loading={request.isPending}
    >
      <Controller
        control={control}
        name='projectId'
        render={({ field }) => (
          <Select
            size='md'
            label='Projekti'
            withAsterisk
            data={projects
              .filter((p) => !p.finished)
              .map((p) => ({ value: String(p.id), label: p.name }))}
            value={field.value || null}
            onChange={(v) => field.onChange(v ?? '')}
            error={errors.projectId?.message}
          />
        )}
      />
      <Controller
        control={control}
        name='itemId'
        render={({ field }) => (
          <Select
            size='md'
            label='Artikulli'
            withAsterisk
            searchable
            data={items.map((i) => ({ value: String(i.id), label: i.name }))}
            value={field.value || null}
            onChange={(v) => field.onChange(v ?? '')}
            error={errors.itemId?.message}
          />
        )}
      />
      <TextInput
        size='md'
        label='Sasia'
        withAsterisk
        inputMode='numeric'
        rightSection={item ? STOCK_UNIT_LABELS[item.unit] : undefined}
        rightSectionWidth={56}
        {...register('quantity')}
        error={errors.quantity?.message}
      />
      {item && (
        <Text className='-mt-3 text-base text-secondary'>
          Lirë: <strong>{formatQuantity(free, item.unit)}</strong>
        </Text>
      )}
      {item && quantity !== null && quantity > free && (
        <Callout tone='warning'>
          Kërkon më shumë se sa është e lirë ({formatQuantity(free, item.unit)}
          ). Besi mund ta porosisë ose ta refuzojë.
        </Callout>
      )}
    </FormModal>
  );
};

export default ReserveModal;
