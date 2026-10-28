import { zodResolver } from '@hookform/resolvers/zod';
import {
  SegmentedControl,
  Select,
  SimpleGrid,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { parseISO } from 'date-fns';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useProjects, useSaveShipment, useSuppliers } from '@/api/queries';
import { STOCK_ACTIONS } from '@/config';
import { DealOutcome, type IShipment } from '@/interfaces';
import { shipmentSchema, type ShipmentFormValues } from '@/schema';
import { emptyToNull, formatDayLabel, pluralize, toApiDate } from '@/utils';
import { FormModal } from '@/components/common';
import ShipmentLinesField from './ShipmentLinesField';

type ShipmentFormModalProps = {
  opened: boolean;
  /** Shipment being edited; undefined means "new shipment". */
  shipment?: IShipment;
  /** A new one starts as "Drejt e në terren" (opened from that tab). */
  toSite?: boolean;
  onClose: () => void;
};

const toFormValues = (
  shipment?: IShipment,
  toSite = false,
): ShipmentFormValues => ({
  name: shipment?.name ?? '',
  origin: shipment?.origin ?? '',
  supplierId: shipment?.supplier ? String(shipment.supplier.id) : '',
  destination: (shipment ? shipment.project : toSite) ? 'site' : 'depot',
  projectId: shipment?.project ? String(shipment.project.id) : '',
  expectedAt: shipment ? parseISO(shipment.expectedAt) : null,
  notes: shipment?.notes ?? '',
  lines: shipment?.lines.map((l) => ({
    productId: String(l.product.id),
    quantity: String(l.quantity),
  })) ?? [{ productId: '', quantity: '' }],
});

// Goods on their way (e.g. a container from China). To the depot, its
// lines show as "Po vjen" on the products until "Malli arriti". Straight to
// a project's site, they never touch the stock: the project's manager marks
// "Arriti në terren".
const ShipmentFormModal = ({
  opened,
  shipment,
  toSite: startToSite = false,
  onClose,
}: ShipmentFormModalProps) => {
  const { data: suppliers = [] } = useSuppliers();
  const { data: projects = [] } = useProjects({}, opened);
  const saveShipment = useSaveShipment();
  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ShipmentFormValues>({
    resolver: zodResolver(shipmentSchema),
    defaultValues: toFormValues(shipment, startToSite),
  });

  useEffect(() => {
    if (opened) reset(toFormValues(shipment, startToSite));
  }, [opened, shipment, startToSite, reset]);

  // Open projects, plus the shipment's own one if it has closed since.
  const projectOptions = projects
    .filter(
      (p) => p.outcome === DealOutcome.OPEN || p.id === shipment?.project?.id,
    )
    .map((p) => ({ value: String(p.id), label: p.title }));

  const name = watch('name').trim();
  const expectedAt = watch('expectedAt');
  const toSite = watch('destination') === 'site';
  const projectTitle = projectOptions.find(
    (p) => p.value === watch('projectId'),
  )?.label;
  const lineCount = watch('lines').filter((l) => l.productId).length;
  const summary =
    name && expectedAt && lineCount > 0
      ? `"${name}" me ${pluralize(lineCount, 'produkt', 'produkte')}, pritet të arrijë ${formatDayLabel(expectedAt)}${
          toSite
            ? projectTitle
              ? `, drejt e te «${projectTitle}» (nuk hyn në depo)`
              : ', drejt e në terren'
            : ' në depo'
        }.`
      : 'Shkruani emrin, çka sjell, ku shkon dhe kur pritet të arrijë.';

  const onSubmit = (v: ShipmentFormValues) => {
    if (!v.expectedAt) return;
    saveShipment.mutate(
      {
        id: shipment?.id,
        payload: {
          name: v.name.trim(),
          origin: emptyToNull(v.origin),
          supplierId: v.supplierId ? Number(v.supplierId) : null,
          projectId:
            v.destination === 'site' && v.projectId
              ? Number(v.projectId)
              : null,
          expectedAt: toApiDate(v.expectedAt),
          notes: emptyToNull(v.notes),
          lines: v.lines.map((l) => ({
            productId: Number(l.productId),
            quantity: Number(l.quantity),
          })),
        },
      },
      { onSuccess: onClose },
    );
  };

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title={shipment ? 'Ndrysho mallin që po vjen' : STOCK_ACTIONS.newShipment}
      onSubmit={(e) => void handleSubmit(onSubmit)(e)}
      submitLabel={shipment ? 'Ruaj ndryshimet' : 'Shto mallin që po vjen'}
      summary={summary}
      loading={saveShipment.isPending}
    >
      <TextInput
        size='md'
        label='Si ta quajmë?'
        description='Një emër që e njihni lehtë, p.sh. Kontejneri nga Kina.'
        withAsterisk
        {...register('name')}
        error={errors.name?.message}
      />
      <ShipmentLinesField
        control={control}
        register={register}
        errors={errors}
      />
      <Controller
        control={control}
        name='destination'
        render={({ field }) => (
          <div>
            <Text component='label' className='text-base font-medium'>
              Ku shkon?
            </Text>
            <SegmentedControl
              fullWidth
              mt={4}
              value={field.value}
              onChange={(v) => field.onChange(v)}
              data={[
                { value: 'depot', label: 'Në depon doganore' },
                { value: 'site', label: 'Drejt e në terren' },
              ]}
            />
            <Text className='mt-1 text-sm text-secondary'>
              {toSite
                ? 'Nuk hyn në depo dhe nuk llogaritet si stok. Arritjen e konfirmon menaxheri i projektit.'
                : 'Kur të arrijë, shtohet në stok me «Malli arriti».'}
            </Text>
          </div>
        )}
      />
      {toSite && (
        <Controller
          control={control}
          name='projectId'
          render={({ field }) => (
            <Select
              size='md'
              label='Për cilin projekt?'
              withAsterisk
              searchable
              placeholder='Zgjidhni projektin'
              nothingFoundMessage='Nuk u gjet asnjë projekt'
              data={projectOptions}
              value={field.value || null}
              onChange={(v) => field.onChange(v ?? '')}
              error={errors.projectId?.message}
            />
          )}
        />
      )}
      <Controller
        control={control}
        name='expectedAt'
        render={({ field }) => (
          <DateInput
            size='md'
            label='Kur pritet të arrijë?'
            description='Data e përafërt. Mund ta ndryshoni më vonë.'
            withAsterisk
            valueFormat='D MMMM YYYY'
            value={field.value}
            onChange={(v) => field.onChange(v ? new Date(v) : null)}
            error={errors.expectedAt?.message}
          />
        )}
      />
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing='lg'>
        <TextInput
          size='md'
          label='Nga vjen? (nuk është e detyrueshme)'
          description='P.sh. Ningbo, Kinë.'
          {...register('origin')}
          error={errors.origin?.message}
        />
        <Controller
          control={control}
          name='supplierId'
          render={({ field }) => (
            <Select
              size='md'
              label='Furnitori (nuk është e detyrueshme)'
              description='Kush e dërgon mallin.'
              searchable
              clearable
              placeholder='Pa furnitor'
              nothingFoundMessage='Nuk u gjet asnjë furnitor'
              data={suppliers.map((s) => ({
                value: String(s.id),
                label: `${s.name} · ${s.country}`,
              }))}
              value={field.value || null}
              onChange={(v) => field.onChange(v ?? '')}
            />
          )}
        />
      </SimpleGrid>
      <Textarea
        size='md'
        label='Shënim (nuk është e detyrueshme)'
        description='P.sh. numri i kontejnerit ose i porosisë.'
        autosize
        minRows={2}
        {...register('notes')}
        error={errors.notes?.message}
      />
    </FormModal>
  );
};

export default ShipmentFormModal;
