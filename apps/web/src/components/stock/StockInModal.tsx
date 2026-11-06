import { zodResolver } from '@hookform/resolvers/zod';
import {
  FileInput,
  SegmentedControl,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { IconFileInvoice } from '@tabler/icons-react';
import { DateInput } from '@mantine/dates';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useRecordStockIn, useUploadProductDocument } from '@/api/queries';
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
import ProductSelect from './ProductSelect';
import UnitSuffix from './UnitSuffix';

type StockInModalProps = {
  opened: boolean;
  productId?: number;
  /** Starts on "Doganor" (opened from the customs stock). */
  customs?: boolean;
  onClose: () => void;
};

const toFormValues = (
  productId?: number,
  customs = false,
): StockInFormValues => ({
  productId: productId ? String(productId) : '',
  quantity: '',
  occurredAt: new Date(),
  note: '',
  customs,
});

// "Shto mall në stok": goods that arrived outside a tracked shipment, into
// the normal stock or the customs one ("Ku hyn?", picked first).
const StockInModal = ({
  opened,
  productId,
  customs = false,
  onClose,
}: StockInModalProps) => {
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
    defaultValues: toFormValues(productId, customs),
  });

  useEffect(() => {
    if (opened) {
      reset(toFormValues(productId, customs));
      setInvoice(null);
    }
  }, [opened, productId, customs, reset]);

  const product = useSelectedStockProduct(watch('productId'));
  const quantity = parseCount(watch('quantity'));
  const toCustoms = watch('customs');

  const summary =
    product && quantity
      ? toCustoms
        ? `Do të shtoni ${formatQuantity(quantity, product.unit)} ${product.name} në stokun doganor.`
        : `Do të shtoni ${formatQuantity(quantity, product.unit)} ${product.name} në depo. Pas kësaj do të jenë ${formatQuantity(product.inStock + quantity, product.unit)}.`
      : 'Zgjidhni ku hyn, produktin dhe sa erdhën.';

  const onSubmit = (v: StockInFormValues) => {
    if (!v.occurredAt || tooBig) return;
    recordIn.mutate(
      {
        productId: Number(v.productId),
        quantity: Number(v.quantity),
        occurredAt: toApiDate(v.occurredAt),
        note: emptyToNull(v.note),
        customs: v.customs,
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
        name='customs'
        render={({ field }) => (
          <div>
            <Text component='label' className='text-base font-medium'>
              Ku hyn?
            </Text>
            <SegmentedControl
              aria-label='Ku hyn?'
              fullWidth
              mt={4}
              value={field.value ? 'customs' : 'normal'}
              onChange={(v) => field.onChange(v === 'customs')}
              data={[
                { value: 'normal', label: 'Stoku normal' },
                { value: 'customs', label: 'Stoku doganor' },
              ]}
            />
          </div>
        )}
      />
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
