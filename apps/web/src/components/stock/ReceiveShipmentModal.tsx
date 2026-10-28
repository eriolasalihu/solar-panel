import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Text } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  useDeliverShipment,
  useProjects,
  useReceiveShipment,
} from '@/api/queries';
import { STOCK_ACTIONS, toneToMantine } from '@/config';
import { DealOutcome, type IShipment } from '@/interfaces';
import {
  receiveShipmentSchema,
  type ReceiveShipmentFormValues,
} from '@/schema';
import { formatDayLabel, pluralize, toApiDate } from '@/utils';
import { FormModal } from '@/components/common';
import ShipmentLines from './ShipmentLines';
import ShipmentSiteSplitField from './ShipmentSiteSplitField';

type ReceiveShipmentModalProps = {
  /** The shipment being received; null keeps the modal closed. */
  shipment: IShipment | null;
  onClose: () => void;
};

const EMPTY: ReceiveShipmentFormValues = { receivedAt: new Date(), sites: [] };

// "Malli arriti": what stays in the depot enters the stock as IN movements
// that day; a part can go straight on to one or more project sites, each
// becoming a shipment to that site. A shipment that was going to a site
// from the start ("Arriti në terren") is only marked as arrived: nothing
// enters the stock, a line goes in the project's history.
const ReceiveShipmentModal = ({
  shipment,
  onClose,
}: ReceiveShipmentModalProps) => {
  const toDepot = useReceiveShipment();
  const toSite = useDeliverShipment();
  const site = shipment?.project ?? null;
  const receive = site ? toSite : toDepot;
  // The split needs the projects only for a shipment to the depot.
  const { data: projects = [] } = useProjects(
    {},
    Boolean(shipment) && site === null,
  );
  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ReceiveShipmentFormValues>({
    resolver: zodResolver(receiveShipmentSchema),
    defaultValues: EMPTY,
  });

  useEffect(() => {
    if (shipment) reset({ ...EMPTY, receivedAt: new Date() });
  }, [shipment, reset]);

  const receivedAt = watch('receivedAt');
  const sites = watch('sites');
  const lines = shipment?.lines ?? [];
  const count = lines.length;

  // What is left for the depot, per line, after the parts sent on.
  const depotLeft = lines.map(
    (line, i) =>
      line.quantity -
      sites.reduce((sum, s) => sum + (Number(s.quantities[i]) || 0), 0),
  );
  const tooMuch = depotLeft.some((n) => n < 0);
  const toDepotCount = depotLeft.filter((n) => n > 0).length;

  const projectOptions = projects
    .filter((p) => p.outcome === DealOutcome.OPEN)
    .map((p) => ({ value: String(p.id), label: p.title }));

  const onSubmit = (v: ReceiveShipmentFormValues) => {
    if (!shipment || !v.receivedAt || tooMuch) return;
    const date = toApiDate(v.receivedAt);
    if (site) {
      toSite.mutate(
        { id: shipment.id, receivedAt: date },
        { onSuccess: onClose },
      );
      return;
    }
    toDepot.mutate(
      {
        id: shipment.id,
        receivedAt: date,
        toSites: v.sites.map((s) => ({
          projectId: Number(s.projectId),
          lines: lines
            .map((line, i) => ({
              productId: line.product.id,
              quantity: Number(s.quantities[i]) || 0,
            }))
            .filter((l) => l.quantity > 0),
        })),
      },
      { onSuccess: onClose },
    );
  };

  const when = receivedAt ? `, me datë ${formatDayLabel(receivedAt)}` : '';
  const summary = site
    ? `${pluralize(count, 'produkt', 'produkte')} arritën te «${site.title}»${
        receivedAt ? `, më ${formatDayLabel(receivedAt)}` : ''
      }. Stoku nuk ndryshon.`
    : tooMuch
      ? 'Po dërgoni në terren më shumë se sa erdhi. Ulni sasitë me të kuqe.'
      : sites.length > 0
        ? `${
            toDepotCount > 0
              ? `Në depo hyjnë ${pluralize(toDepotCount, 'produkt', 'produkte')}`
              : 'Asgjë nuk hyn në depo'
          }; ${pluralize(sites.length, 'pjesë shkon', 'pjesë shkojnë')} drejt e në terren${when}.`
        : `Do të shtohen në depo ${pluralize(count, 'produkt', 'produkte')}${when}.`;

  return (
    <FormModal
      opened={Boolean(shipment)}
      onClose={onClose}
      title={
        shipment
          ? `${site ? STOCK_ACTIONS.deliver : STOCK_ACTIONS.receive}: ${shipment.name}`
          : ''
      }
      size={site ? undefined : 'lg'}
      onSubmit={(e) => void handleSubmit(onSubmit)(e)}
      submitLabel={
        site
          ? 'Po, arriti në terren'
          : sites.length > 0
            ? 'Po, ndaje dhe ruaje'
            : 'Po, shtoji në stok'
      }
      submitColor={toneToMantine('success')}
      summary={summary}
      disabled={tooMuch}
      loading={receive.isPending}
    >
      {site ? (
        <Box>
          <Text className='mb-2 text-base text-secondary'>
            {`Këto arritën drejt e në terren, te «${site.title}» (nuk hyjnë në depo):`}
          </Text>
          <ShipmentLines lines={lines} />
        </Box>
      ) : (
        <Box>
          <Text className='mb-2 text-base text-secondary'>
            Çka erdhi dhe sa hyn në depo. Nëse një pjesë shkon drejt e në
            terren, shtoni projektin dhe sasitë: ajo pjesë nuk hyn në stok dhe e
            konfirmon menaxheri i projektit kur arrin.
          </Text>
          <ShipmentSiteSplitField
            control={control}
            register={register}
            errors={errors}
            lines={lines}
            depotLeft={depotLeft}
            projectOptions={projectOptions}
          />
        </Box>
      )}
      <Controller
        control={control}
        name='receivedAt'
        render={({ field }) => (
          <DateInput
            size='md'
            label='Kur arriti?'
            description='Zakonisht sot. Ndryshojeni vetëm nëse arriti më herët.'
            withAsterisk
            valueFormat='D MMMM YYYY'
            maxDate={new Date()}
            value={field.value}
            onChange={(v) => field.onChange(v ? new Date(v) : null)}
            error={errors.receivedAt?.message}
          />
        )}
      />
    </FormModal>
  );
};

export default ReceiveShipmentModal;
