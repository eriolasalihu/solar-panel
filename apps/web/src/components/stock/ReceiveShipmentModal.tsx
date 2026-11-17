import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Text } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useDeliverShipment, useReceiveShipment } from '@/api/queries';
import { STOCK_ACTIONS, toneToMantine } from '@/config';
import type { IShipment } from '@/interfaces';
import {
  receiveShipmentSchema,
  type ReceiveShipmentFormValues,
} from '@/schema';
import { formatDayLabel, pluralize, toApiDate } from '@/utils';
import { FormModal } from '@/components/common';
import { ShipmentLines } from '@/components/stock';

type ReceiveShipmentModalProps = {
  /** The shipment being received; null keeps the modal closed. */
  shipment: IShipment | null;
  onClose: () => void;
};

const EMPTY: ReceiveShipmentFormValues = { receivedAt: new Date(), sites: [] };

// "Malli arriti": every line enters the stock as IN movements that day.
// An older shipment that was going to a site ("Arriti në terren") is only
// marked as arrived: nothing enters the stock, a line goes in the
// project's history.
const ReceiveShipmentModal = ({
  shipment,
  onClose,
}: ReceiveShipmentModalProps) => {
  const toDepot = useReceiveShipment();
  const toSite = useDeliverShipment();
  const site = shipment?.project ?? null;
  const receive = site ? toSite : toDepot;
  const {
    control,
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
  const lines = shipment?.lines ?? [];
  const count = lines.length;

  const onSubmit = (v: ReceiveShipmentFormValues) => {
    if (!shipment || !v.receivedAt) return;
    const date = toApiDate(v.receivedAt);
    if (site) {
      toSite.mutate(
        { id: shipment.id, receivedAt: date },
        { onSuccess: onClose },
      );
      return;
    }
    toDepot.mutate(
      { id: shipment.id, receivedAt: date },
      { onSuccess: onClose },
    );
  };

  const when = receivedAt ? `, me datë ${formatDayLabel(receivedAt)}` : '';
  const summary = site
    ? `${pluralize(count, 'produkt', 'produkte')} arritën te «${site.title}»${
        receivedAt ? `, më ${formatDayLabel(receivedAt)}` : ''
      }. Stoku nuk ndryshon.`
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
      onSubmit={(e) => void handleSubmit(onSubmit)(e)}
      submitLabel={site ? 'Po, arriti në terren' : 'Po, shtoji në stok'}
      submitColor={toneToMantine('success')}
      summary={summary}
      loading={receive.isPending}
    >
      <Box>
        <Text className='mb-2 text-base text-secondary'>
          {site
            ? `Këto arritën drejt e në terren, te «${site.title}» (nuk hyjnë në depo):`
            : 'Këto hyjnë në depo:'}
        </Text>
        <ShipmentLines lines={lines} />
      </Box>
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
