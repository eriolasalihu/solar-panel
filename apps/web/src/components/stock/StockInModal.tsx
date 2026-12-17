import { zodResolver } from '@hookform/resolvers/zod';
import { FileInput, Select, Text, Textarea, TextInput } from '@mantine/core';
import { IconFileInvoice } from '@tabler/icons-react';
import { DateInput } from '@mantine/dates';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  useRecordStockIn,
  useSuppliers,
  useUploadProductDocument,
} from '@/api/queries';
import {
  DOCUMENT_ACCEPT,
  STOCK_ACTIONS,
  STOCK_TERMS,
  UPLOAD_MAX_MB,
} from '@/config';
import { useSelectedStockProduct } from '@/hooks';
import { stockInSchema, type StockInFormValues } from '@/schema';
import { emptyToNull, formatQuantity, parseCount, toApiDate } from '@/utils';
import { FormModal, UploadProgress } from '@/components/common';
import { ProductSelect, UnitSuffix } from '@/components/stock';

type StockInModalProps = {
  opened: boolean;
  productId?: number;
  /** Kept for the callers: everything goes into the customs stock now. */
  customs?: boolean;
  onClose: () => void;
};

// Goods from abroad always arrive in the customs stock (Eriola,
// 2026-12-16); they reach the normal stock only through «Zhdogano».
const toFormValues = (productId?: number): StockInFormValues => ({
  productId: productId ? String(productId) : '',
  quantity: '',
  occurredAt: new Date(),
  note: '',
  customs: true,
  supplierId: '',
});

// "Shto mall në stok": goods that arrived outside a tracked shipment, into
// the customs stock.
const StockInModal = ({ opened, productId, onClose }: StockInModalProps) => {
  const recordIn = useRecordStockIn();
  const upload = useUploadProductDocument();
  // The supplier's invoice, kept on the product with this entry.
  const [invoice, setInvoice] = useState<File | null>(null);
  const tooBig = invoice !== null && invoice.size > UPLOAD_MAX_MB * 1024 * 1024;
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
    if (opened) {
      reset(toFormValues(productId));
      setInvoice(null);
    }
  }, [opened, productId, reset]);

  const product = useSelectedStockProduct(watch('productId'));
  const { data: suppliers = [] } = useSuppliers(opened);
  // The product's suppliers first, then the others.
  const own = new Set(product?.suppliers.map((s) => s.supplier.id) ?? []);
  const supplierOptions = [
    {
      group: 'Furnitorët e produktit',
      items: suppliers.filter((s) => own.has(s.id)),
    },
    {
      group: own.size ? 'Të tjerët' : 'Furnitorët',
      items: suppliers.filter((s) => !own.has(s.id)),
    },
  ]
    .filter((g) => g.items.length > 0)
    .map((g) => ({
      group: g.group,
      items: g.items.map((s) => ({ value: String(s.id), label: s.name })),
    }));
  const quantity = parseCount(watch('quantity'));
  const summary =
    product && quantity
      ? `Do të shtoni ${formatQuantity(quantity, product.unit)} ${product.name} në stokun doganor.`
      : 'Zgjidhni produktin dhe sa erdhën.';

  const onSubmit = (v: StockInFormValues) => {
    if (!v.occurredAt || tooBig) return;
    recordIn.mutate(
      {
        productId: Number(v.productId),
        quantity: Number(v.quantity),
        occurredAt: toApiDate(v.occurredAt),
        note: emptyToNull(v.note),
        customs: v.customs,
        supplierId: v.supplierId ? Number(v.supplierId) : null,
      },
      {
        // Then the invoice, tied to this entry; the dialog closes either
        // way (a failed upload says so and can be redone on the product).
        onSuccess: (movement) => {
          if (!invoice) {
            onClose();
            return;
          }
          upload.mutate(
            {
              productId: movement.product.id,
              file: invoice,
              movementId: movement.id,
            },
            { onSettled: onClose },
          );
        },
      },
    );
  };

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title={STOCK_ACTIONS.stockIn}
      onSubmit={(e) => void handleSubmit(onSubmit)(e)}
      submitLabel='Shto në stok'
      summary={
        invoice && product && quantity
          ? `${summary} Fatura ruhet te produkti.`
          : summary
      }
      loading={recordIn.isPending || upload.isPending}
      disabled={tooBig}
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
      {/* Which supplier sent it: then «Furnitorët» on the product counts
          these pieces under that supplier. The product's own first. */}
      <Controller
        control={control}
        name='supplierId'
        render={({ field }) => (
          <Select
            size='md'
            label='Nga cili furnitor erdhi? (nuk është e detyrueshme)'
            description='Kështu te produkti shihet sa copë erdhën nga secili furnitor.'
            placeholder='Zgjidhni furnitorin'
            searchable
            clearable
            data={supplierOptions}
            value={field.value || null}
            onChange={(v) => field.onChange(v ?? '')}
            comboboxProps={{ withinPortal: true }}
          />
        )}
      />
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
      <FileInput
        size='md'
        label='Fatura (nuk është e detyrueshme)'
        description='Fatura e furnitorit: sa kushtuan. Ruhet te produkti.'
        placeholder='Shtypni këtu për ta zgjedhur'
        accept={DOCUMENT_ACCEPT}
        leftSection={<IconFileInvoice size={20} aria-hidden />}
        clearable
        value={invoice}
        onChange={setInvoice}
        error={
          tooBig ? `Fatura është më e madhe se ${UPLOAD_MAX_MB} MB` : undefined
        }
      />
      <UploadProgress percent={upload.progress} />
    </FormModal>
  );
};

export default StockInModal;
