import { zodResolver } from '@hookform/resolvers/zod';
import { Text, Textarea, TextInput } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useRecordStockIn } from '@/api/queries';
import { STOCK_ACTIONS, STOCK_TERMS } from '@/config';
import { useSelectedStockProduct } from '@/hooks';
import { stockInSchema, type StockInFormValues } from '@/schema';
import { emptyToNull, formatQuantity, parseCount, toApiDate } from '@/utils';
import { FormModal } from '@/components/common';
import ProductSelect from './ProductSelect';
import UnitSuffix from './UnitSuffix';

type StockInModalProps = {
  opened: boolean;
  productId?: number;
  onClose: () => void;
};

const toFormValues = (productId?: number): StockInFormValues => ({
  productId: productId ? String(productId) : '',
  quantity: '',
  occurredAt: new Date(),
  note: '',
});

// "Shto mall në stok": goods that arrived outside a tracked shipment.
const StockInModal = ({ opened, productId, onClose }: StockInModalProps) => {
  const recordIn = useRecordStockIn();
  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<StockInFormValues>({
    resolver: zodResolver(stockInSchema),
    defaultValues: toFormValues(productId),
  });

  useEffect(() => {
    if (opened) reset(toFormValues(productId));
  }, [opened, productId, reset]);

  const product = useSelectedStockProduct(watch('productId'));
  const quantity = parseCount(watch('quantity'));

  const summary =
    product && quantity
      ? `Do të shtoni ${formatQuantity(quantity, product.unit)} ${product.name} në depo. Pas kësaj do të jenë ${formatQuantity(product.inStock + quantity, product.unit)}.`
      : 'Zgjidhni produktin dhe shkruani sa erdhën.';

  const onSubmit = (v: StockInFormValues) => {
    if (!v.occurredAt) return;
    recordIn.mutate(
      {
        productId: Number(v.productId),
        quantity: Number(v.quantity),
        occurredAt: toApiDate(v.occurredAt),
        note: emptyToNull(v.note),
      },
      { onSuccess: onClose },
    );
  };

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title={STOCK_ACTIONS.stockIn}
      onSubmit={(e) => void handleSubmit(onSubmit)(e)}
      submitLabel='Shto në stok'
      summary={summary}
      loading={recordIn.isPending}
    >
      <Controller
        control={control}
        name='productId'
        render={({ field }) => (
          <ProductSelect
            label='Cili produkt erdhi?'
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
          {STOCK_TERMS.inStock} tani:{' '}
          <strong>{formatQuantity(product.inStock, product.unit)}</strong>
        </Text>
      )}
      <TextInput
        size='md'
        label='Sa erdhën?'
        description='Shkruani vetëm numrin që hyri në depo.'
        withAsterisk
        inputMode='numeric'
        rightSection={<UnitSuffix unit={product?.unit} />}
        rightSectionWidth={64}
        {...register('quantity')}
        error={errors.quantity?.message}
      />
      <Controller
        control={control}
        name='occurredAt'
        render={({ field }) => (
          <DateInput
            size='md'
            label='Kur erdhi?'
            description='Zakonisht sot. Ndryshojeni vetëm nëse malli erdhi më herët.'
            withAsterisk
            valueFormat='D MMMM YYYY'
            maxDate={new Date()}
            value={field.value}
            onChange={(v) => field.onChange(v ? new Date(v) : null)}
            error={errors.occurredAt?.message}
          />
        )}
      />
      <Textarea
        size='md'
        label='Shënim (nuk është e detyrueshme)'
        description='P.sh. numri i faturës së furnitorit.'
        autosize
        minRows={2}
        {...register('note')}
        error={errors.note?.message}
      />
    </FormModal>
  );
};

export default StockInModal;
