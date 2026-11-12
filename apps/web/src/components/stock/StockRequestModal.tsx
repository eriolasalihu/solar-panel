import { zodResolver } from '@hookform/resolvers/zod';
import { Select, Text, Textarea, TextInput } from '@mantine/core';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useCreateStockRequest, useProjects } from '@/api/queries';
import { STOCK_ACTIONS, STOCK_TERMS } from '@/config';
import { useSelectedStockProduct } from '@/hooks';
import { DealOutcome } from '@/interfaces';
import { stockRequestSchema, type StockRequestFormValues } from '@/schema';
import { emptyToNull, formatQuantity, parseCount } from '@/utils';
import { Callout, FormModal } from '@/components/common';
import ProductSelect from './ProductSelect';
import UnitSuffix from './UnitSuffix';

type StockRequestModalProps = {
  opened: boolean;
  /** Preselects the product when asked from its card. */
  productId?: number;
  /** Preselects the project when asked from its profile. */
  projectId?: number;
  onClose: () => void;
};

const toFormValues = (
  productId?: number,
  projectId?: number,
): StockRequestFormValues => ({
  productId: productId ? String(productId) : '',
  quantity: '',
  projectId: projectId ? String(projectId) : '',
  note: '',
});

// "Kërko material": anyone with request rights asks for a quantity, usually
// for a project; a stock manager approves or rejects it. Opened from the
// stock page, or from a project's profile with the project picked.
const StockRequestModal = ({
  opened,
  productId,
  projectId: presetProjectId,
  onClose,
}: StockRequestModalProps) => {
  const { data: projects = [] } = useProjects({}, opened);
  const createRequest = useCreateStockRequest();

  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<StockRequestFormValues>({
    resolver: zodResolver(stockRequestSchema),
    defaultValues: toFormValues(productId, presetProjectId),
  });

  useEffect(() => {
    if (opened) reset(toFormValues(productId, presetProjectId));
  }, [opened, productId, presetProjectId, reset]);

  const product = useSelectedStockProduct(watch('productId'));
  const quantity = parseCount(watch('quantity'));
  const projectId = watch('projectId');
  const project = projects.find((p) => String(p.id) === projectId);
  const overFree =
    product !== undefined && quantity !== null && quantity > product.free;

  const summary =
    product && quantity
      ? `Do të kërkoni ${formatQuantity(quantity, product.unit)} ${product.name} ${
          project ? `për projektin ${project.title}` : 'pa projekt'
        }.`
      : 'Zgjidhni produktin dhe shkruani sa ju duhen.';

  const onSubmit = (v: StockRequestFormValues) =>
    createRequest.mutate(
      {
        productId: Number(v.productId),
        quantity: Number(v.quantity),
        projectId: v.projectId ? Number(v.projectId) : null,
        note: emptyToNull(v.note),
      },
      { onSuccess: onClose },
    );

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title={STOCK_ACTIONS.request}
      onSubmit={(e) => void handleSubmit(onSubmit)(e)}
      submitLabel='Dërgo kërkesën'
      summary={summary}
      loading={createRequest.isPending}
    >
      <Controller
        control={control}
        name='productId'
        render={({ field }) => (
          <ProductSelect
            label='Cili produkt ju duhet?'
            description='Shkruani emrin ose kodin për ta gjetur më shpejt.'
            withAsterisk
            value={field.value}
            onChange={field.onChange}
            error={errors.productId?.message}
          />
        )}
      />
      {product && (
        <Text className='-mt-2 text-base text-secondary'>
          {STOCK_TERMS.free}:{' '}
          <strong>{formatQuantity(product.free, product.unit)}</strong> ·{' '}
          {STOCK_TERMS.inStock}: {formatQuantity(product.inStock, product.unit)}
        </Text>
      )}
      <TextInput
        size='md'
        label='Sa ju duhen?'
        description='Shkruani vetëm numrin.'
        withAsterisk
        inputMode='numeric'
        rightSection={<UnitSuffix unit={product?.unit} />}
        rightSectionWidth={64}
        {...register('quantity')}
        error={errors.quantity?.message}
      />
      {overFree && (
        <Callout tone='warning' title='Kujdes'>
          Kërkoni më shumë se sa mund të merren tani (
          {formatQuantity(product.free, product.unit)}). Menaxheri mund ta
          refuzojë kërkesën.
        </Callout>
      )}
      <Controller
        control={control}
        name='projectId'
        render={({ field }) => (
          <Select
            size='md'
            label='Për cilin projekt?'
            description='Lëreni bosh nëse materiali nuk është për një projekt.'
            searchable
            clearable
            placeholder='Pa projekt'
            nothingFoundMessage='Nuk u gjet asnjë projekt i hapur'
            data={projects
              .filter((p) => p.outcome === DealOutcome.OPEN)
              .map((p) => ({ value: String(p.id), label: p.title }))}
            value={field.value || null}
            onChange={(v) => field.onChange(v ?? '')}
          />
        )}
      />
      <Textarea
        size='md'
        label='Shënim (nuk është e detyrueshme)'
        description='P.sh. kur ju duhet materiali.'
        autosize
        minRows={2}
        {...register('note')}
        error={errors.note?.message}
      />
    </FormModal>
  );
};

export default StockRequestModal;
