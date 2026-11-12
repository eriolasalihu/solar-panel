import { zodResolver } from '@hookform/resolvers/zod';
import {
  Box,
  Button,
  Modal,
  Select,
  SimpleGrid,
  Text,
  TextInput,
} from '@mantine/core';
import { SheetFooter } from '@/components/common';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  useCreateProduct,
  useSuppliers,
  useUpdateProduct,
} from '@/api/queries';
import { PRODUCT_CATEGORY_OPTIONS, STOCK_UNIT_OPTIONS } from '@/config';
import { useIsMobile } from '@/hooks';
import {
  ProductCategory,
  StockUnit,
  type IStockProduct,
  type ProductPayload,
} from '@/interfaces';
import { productSchema, type ProductFormValues } from '@/schema';
import { formatEur } from '@/utils';

type ProductFormModalProps = {
  opened: boolean;
  /** Product being edited; undefined means "new product". */
  product?: IStockProduct;
  onClose: () => void;
};

const toFormValues = (product?: IStockProduct): ProductFormValues => ({
  name: product?.name ?? '',
  sku: product?.sku ?? '',
  category: product?.category ?? ProductCategory.PANEL,
  powerWatts: product?.powerWatts == null ? '' : String(product.powerWatts),
  unitCost: product ? String(product.unitCost) : '',
  salePrice: product ? String(product.salePrice) : '',
  supplierId: product ? String(product.supplier.id) : '',
  unit: product?.unit ?? StockUnit.PIECE,
  minQuantity: String(product?.minQuantity ?? 0),
  stockQuantity: '0',
});

const toPayload = (v: ProductFormValues): ProductPayload => ({
  name: v.name.trim(),
  sku: v.sku.trim(),
  category: v.category,
  powerWatts: v.powerWatts.trim() === '' ? null : Number(v.powerWatts),
  unitCost: Number(v.unitCost),
  salePrice: Number(v.salePrice),
  supplierId: Number(v.supplierId),
});

const ProductFormModal = ({
  opened,
  product,
  onClose,
}: ProductFormModalProps) => {
  const isMobile = useIsMobile();
  const { data: suppliers = [], isLoading: suppliersLoading } =
    useSuppliers(opened);
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();

  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: toFormValues(product),
  });

  useEffect(() => {
    if (opened) reset(toFormValues(product));
  }, [opened, product, reset]);

  // Live margin preview while typing prices.
  const cost = Number(watch('unitCost'));
  const price = Number(watch('salePrice'));
  const showMargin = price > 0 && !Number.isNaN(cost);
  const margin = showMargin ? ((price - cost) / price) * 100 : 0;

  const onSubmit = (values: ProductFormValues) => {
    const fields = toPayload(values);
    const profile = {
      unit: values.unit,
      minQuantity: Number(values.minQuantity),
    };
    const options = { onSuccess: onClose };
    if (product) {
      updateProduct.mutate(
        { id: product.id, product: fields, profile },
        options,
      );
    } else {
      // The starting quantity becomes the product's first IN movement.
      const stockQuantity = Number(values.stockQuantity || 0);
      createProduct.mutate(
        { product: { ...fields, stockQuantity }, profile },
        options,
      );
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={product ? 'Ndrysho produktin' : 'Produkt i ri'}
      size='lg'
      centered
      fullScreen={isMobile}
    >
      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)}>
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <TextInput
            label='Emri'
            withAsterisk
            placeholder='p.sh. JA Solar 550 W Mono'
            {...register('name')}
            error={errors.name?.message}
          />
          <TextInput
            label='SKU'
            withAsterisk
            placeholder='p.sh. PNL-JA-550'
            description='Kod unik; ruhet me shkronja të mëdha'
            {...register('sku')}
            error={errors.sku?.message}
          />
          <Controller
            control={control}
            name='category'
            render={({ field }) => (
              <Select
                label='Kategoria'
                allowDeselect={false}
                data={PRODUCT_CATEGORY_OPTIONS}
                value={field.value}
                onChange={(v) => v && field.onChange(v)}
              />
            )}
          />
          <Controller
            control={control}
            name='supplierId'
            render={({ field }) => (
              <Select
                label='Furnitori'
                withAsterisk
                searchable
                placeholder={
                  suppliersLoading ? 'Duke u ngarkuar…' : 'Zgjidh një furnitor'
                }
                nothingFoundMessage='Shtojeni fillimisht furnitorin te faqja Furnitorët.'
                data={suppliers.map((s) => ({
                  value: String(s.id),
                  label: `${s.name} · ${s.country}`,
                }))}
                value={field.value || null}
                onChange={(v) => field.onChange(v ?? '')}
                onBlur={field.onBlur}
                error={errors.supplierId?.message}
              />
            )}
          />
          <TextInput
            label='Kostoja (€)'
            withAsterisk
            description='Sa i paguajmë furnitorit'
            inputMode='decimal'
            {...register('unitCost')}
            error={errors.unitCost?.message}
          />
          <TextInput
            label='Çmimi i shitjes (€)'
            withAsterisk
            description='Sa paguan klienti'
            inputMode='decimal'
            {...register('salePrice')}
            error={errors.salePrice?.message}
          />
          <TextInput
            label='Fuqia (W)'
            placeholder='p.sh. 550'
            inputMode='numeric'
            {...register('powerWatts')}
            error={errors.powerWatts?.message}
          />
          <Controller
            control={control}
            name='unit'
            render={({ field }) => (
              <Select
                label='Njësia'
                allowDeselect={false}
                data={STOCK_UNIT_OPTIONS}
                value={field.value}
                onChange={(v) => v && field.onChange(v)}
              />
            )}
          />
          <TextInput
            label='Minimumi'
            withAsterisk
            description='Nën këtë sasi të lirë produkti duhet porositur'
            inputMode='numeric'
            {...register('minQuantity')}
            error={errors.minQuantity?.message}
          />
          {!product && (
            <TextInput
              label='Sasia fillestare'
              description='Regjistrohet si hyrja e parë në stok'
              inputMode='numeric'
              {...register('stockQuantity')}
              error={errors.stockQuantity?.message}
            />
          )}
        </SimpleGrid>
        {product && (
          <Text className='mt-3 text-xs text-secondary'>
            Sasia në stok ndryshon vetëm me hyrje, dalje ose numërim.
          </Text>
        )}

        {showMargin && (
          <Box className='mt-4 flex items-center justify-between rounded-xl bg-surface-muted px-4 py-3 text-sm'>
            <Text className='text-secondary'>Marzha për copë</Text>
            <Text
              className={`font-semibold ${margin < 0 ? 'text-danger-fg' : 'text-default'}`}
            >
              {formatEur(price - cost)} · {margin.toFixed(1)}%
              {margin < 0 && ' (shitje me humbje)'}
            </Text>
          </Box>
        )}

        <SheetFooter>
          <Button variant='default' onClick={onClose}>
            Anulo
          </Button>
          <Button
            type='submit'
            loading={createProduct.isPending || updateProduct.isPending}
          >
            {product ? 'Ruaj ndryshimet' : 'Shto produkt'}
          </Button>
        </SheetFooter>
      </form>
    </Modal>
  );
};

export default ProductFormModal;
