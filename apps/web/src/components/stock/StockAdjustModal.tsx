import { zodResolver } from '@hookform/resolvers/zod';
import { Text, Textarea, TextInput } from '@mantine/core';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useAdjustStock } from '@/api/queries';
import { STOCK_ACTIONS } from '@/config';
import { useSelectedStockProduct } from '@/hooks';
import { stockAdjustSchema, type StockAdjustFormValues } from '@/schema';
import { formatQuantity, parseCount } from '@/utils';
import { FormModal } from '@/components/common';
import ProductSelect from './ProductSelect';
import UnitSuffix from './UnitSuffix';

type StockAdjustModalProps = {
  opened: boolean;
  productId?: number;
  onClose: () => void;
};

const toFormValues = (productId?: number): StockAdjustFormValues => ({
  productId: productId ? String(productId) : '',
  countedQuantity: '',
  note: '',
});

// "Numëro stokun": set the stock to what was physically counted; the
// difference is written as an ADJUSTMENT with the reason.
const StockAdjustModal = ({
  opened,
  productId,
  onClose,
}: StockAdjustModalProps) => {
  const adjust = useAdjustStock();
  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<StockAdjustFormValues>({
    resolver: zodResolver(stockAdjustSchema),
    defaultValues: toFormValues(productId),
  });

  useEffect(() => {
    if (opened) reset(toFormValues(productId));
  }, [opened, productId, reset]);

  const product = useSelectedStockProduct(watch('productId'));
  const counted = parseCount(watch('countedQuantity'));
  const difference =
    product && counted !== null ? counted - product.inStock : null;

  // The difference in words, not only in color.
  const summary =
    !product || counted === null || difference === null
      ? 'Zgjidhni produktin dhe shkruani sa numëruat.'
      : difference === 0
        ? 'Numri përputhet me aplikacionin. Nuk ka asgjë për të ndryshuar.'
        : `Keni numëruar ${formatQuantity(Math.abs(difference), product.unit)} ${
            difference < 0 ? 'më pak' : 'më shumë'
          } se sa shkruan aplikacioni. Pas ruajtjes, në depo do të jenë ${formatQuantity(counted, product.unit)}.`;

  const onSubmit = (v: StockAdjustFormValues) =>
    adjust.mutate(
      {
        productId: Number(v.productId),
        countedQuantity: Number(v.countedQuantity),
        note: v.note.trim(),
      },
      { onSuccess: onClose },
    );

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title={STOCK_ACTIONS.count}
      onSubmit={(e) => void handleSubmit(onSubmit)(e)}
      submitLabel='Ruaj numërimin'
      summary={summary}
      loading={adjust.isPending}
      disabled={difference === 0}
    >
      <Controller
        control={control}
        name='productId'
        render={({ field }) => (
          <ProductSelect
            label='Cilin produkt numëruat?'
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
          Aplikacioni thotë që në depo janë{' '}
          <strong>{formatQuantity(product.inStock, product.unit)}</strong>
          {product.reserved > 0 &&
            ` (nga to ${formatQuantity(product.reserved, product.unit)} të zëna për projekte)`}
          .
        </Text>
      )}
      <TextInput
        size='md'
        label='Sa numëruat në depo?'
        description='Numëroni të gjitha që janë fizikisht në depo, edhe ato të zëna për projekte.'
        withAsterisk
        inputMode='numeric'
        rightSection={<UnitSuffix unit={product?.unit} />}
        rightSectionWidth={64}
        {...register('countedQuantity')}
        error={errors.countedQuantity?.message}
      />
      <Textarea
        size='md'
        label='Pse ndryshon?'
        description='P.sh. numërimi mujor, ose 2 copë të dëmtuara.'
        withAsterisk
        autosize
        minRows={2}
        {...register('note')}
        error={errors.note?.message}
      />
    </FormModal>
  );
};

export default StockAdjustModal;
