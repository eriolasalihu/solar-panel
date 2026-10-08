import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Select, SimpleGrid, Text, TextInput } from '@mantine/core';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useUpdateStockProfile } from '@/api/queries';
import { STOCK_CALC_FIELDS, STOCK_UNIT_OPTIONS } from '@/config';
import { StockUnit, type IStockProduct } from '@/interfaces';
import { stockProfileSchema, type StockProfileFormValues } from '@/schema';
import {
  emptyToNull,
  formatMinimum,
  formatNumber,
  parseCount,
  parseDecimal,
} from '@/utils';
import { FormModal } from '@/components/common';
import SpecsEditor from './SpecsEditor';
import WarehouseField from './WarehouseField';

type StockProfileModalProps = {
  /** The product whose profile is edited; null keeps the modal closed. */
  product: IStockProduct | null;
  onClose: () => void;
};

const numberText = (value: number | null | undefined) =>
  value == null ? '' : formatNumber(value, 2);

const toFormValues = (
  product: IStockProduct | null,
): StockProfileFormValues => ({
  unit: product?.unit ?? StockUnit.PIECE,
  minQuantity: String(product?.minQuantity ?? 0),
  warehouseId: product?.warehouse ? String(product.warehouse.id) : '',
  location: product?.location ?? '',
  packaging: product?.packaging ?? '',
  storageNote: product?.storageNote ?? '',
  specs: product?.specs ?? [],
  vocVolts: numberText(product?.vocVolts),
  maxDcVolts: numberText(product?.maxDcVolts),
  areaM2: numberText(product?.areaM2),
});

// How a product is stocked (minimum, unit, where it lies) and its
// technical details.
const StockProfileModal = ({ product, onClose }: StockProfileModalProps) => {
  const updateProfile = useUpdateStockProfile();
  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<StockProfileFormValues>({
    resolver: zodResolver(stockProfileSchema),
    defaultValues: toFormValues(product),
  });

  useEffect(() => {
    if (product) reset(toFormValues(product));
  }, [product, reset]);

  const minimum = parseCount(watch('minQuantity'));
  // Voc, Vmax, area: only for the categories the calculator reads.
  const calcFields = STOCK_CALC_FIELDS.filter(
    (f) => f.category === product?.category,
  );
  const summary =
    minimum === null
      ? 'Shkruani minimumin (0 nëse nuk doni lajmërim).'
      : minimum === 0
        ? 'Aplikacioni nuk do t’ju lajmërojë kur ky produkt ka pak.'
        : `Aplikacioni do t’ju lajmërojë kur të mbeten më pak se ${formatMinimum(minimum, watch('unit'))}.`;

  const onSubmit = (v: StockProfileFormValues) =>
    product &&
    updateProfile.mutate(
      {
        id: product.id,
        payload: {
          unit: v.unit,
          minQuantity: Number(v.minQuantity),
          warehouseId: v.warehouseId ? Number(v.warehouseId) : null,
          location: emptyToNull(v.location),
          packaging: emptyToNull(v.packaging),
          storageNote: emptyToNull(v.storageNote),
          specs: v.specs.map((s) => ({
            label: s.label.trim(),
            value: s.value.trim(),
          })),
          ...Object.fromEntries(
            calcFields.map(({ key }) => [key, parseDecimal(v[key])]),
          ),
        },
      },
      { onSuccess: onClose },
    );

  return (
    <FormModal
      opened={Boolean(product)}
      onClose={onClose}
      title={product ? `Ndrysho: ${product.name}` : ''}
      onSubmit={(e) => void handleSubmit(onSubmit)(e)}
      submitLabel='Ruaj ndryshimet'
      summary={summary}
      loading={updateProfile.isPending}
    >
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing='lg' verticalSpacing='lg'>
        <TextInput
          size='md'
          label='Minimumi'
          description='Kur mbeten më pak se kaq, aplikacioni lajmëron që duhet porositur. Shkruani 0 nëse nuk doni lajmërim.'
          withAsterisk
          inputMode='numeric'
          {...register('minQuantity')}
          error={errors.minQuantity?.message}
        />
        <Controller
          control={control}
          name='unit'
          render={({ field }) => (
            <Select
              size='md'
              label='Si numërohet?'
              description='Copë, metër, set ose palë.'
              allowDeselect={false}
              data={STOCK_UNIT_OPTIONS}
              value={field.value}
              onChange={(v) => v && field.onChange(v)}
            />
          )}
        />
        <Controller
          control={control}
          name='warehouseId'
          render={({ field }) => (
            <WarehouseField value={field.value} onChange={field.onChange} />
          )}
        />
        <TextInput
          size='md'
          label='Ku saktësisht? (nuk është e detyrueshme)'
          description='P.sh. Rreshti 1–4 ose Rafti C.'
          {...register('location')}
          error={errors.location?.message}
        />
        <TextInput
          size='md'
          label='Si vjen i paketuar? (nuk është e detyrueshme)'
          description='P.sh. Paletë me 36 copë.'
          {...register('packaging')}
          error={errors.packaging?.message}
        />
        <TextInput
          size='md'
          label='Kujdes gjatë ruajtjes (nuk është e detyrueshme)'
          description='P.sh. Mos vendosni më shumë se 2 paleta njëra mbi tjetrën.'
          {...register('storageNote')}
          error={errors.storageNote?.message}
        />
      </SimpleGrid>
      {calcFields.length > 0 && (
        <Box component='fieldset' className='m-0 border-0 p-0'>
          <Text
            component='legend'
            className='mb-1 text-lg font-semibold text-default'
          >
            Për kalkulim
          </Text>
          <Text className='mb-3 text-base text-secondary'>
            Kalkulatori i inxhinierit i përdor për vargjet e paneleve dhe
            sipërfaqen e çatisë.
          </Text>
          <SimpleGrid
            cols={{ base: 1, sm: 2 }}
            spacing='lg'
            verticalSpacing='lg'
          >
            {calcFields.map((f) => (
              <TextInput
                key={f.key}
                size='md'
                label={`${f.label} (nuk është e detyrueshme)`}
                description={f.description}
                inputMode='decimal'
                rightSection={f.unit}
                rightSectionWidth={48}
                {...register(f.key)}
                error={errors[f.key]?.message}
              />
            ))}
          </SimpleGrid>
        </Box>
      )}
      <SpecsEditor control={control} register={register} errors={errors} />
    </FormModal>
  );
};

export default StockProfileModal;
