import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Text } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useReceiveShipment } from '@/api/queries';
import { STOCK_ACTIONS, toneToMantine } from '@/config';
import type { IShipment } from '@/interfaces';
import {
  receiveShipmentSchema,
  type ReceiveShipmentFormValues,
} from '@/schema';
import { formatDayLabel, pluralize, toApiDate } from '@/utils';
import { FormModal } from '@/components/common';
import ShipmentLines from './ShipmentLines';

type ReceiveShipmentModalProps = {
  /** The shipment being received; null keeps the modal closed. */
  shipment: IShipment | null;
  onClose: () => void;
};

// "Malli arriti": every line enters the stock as an IN movement that day.
const ReceiveShipmentModal = ({
  shipment,
  onClose,
}: ReceiveShipmentModalProps) => {
  const receive = useReceiveShipment();
  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ReceiveShipmentFormValues>({
    resolver: zodResolver(receiveShipmentSchema),
    defaultValues: { receivedAt: new Date() },
  });

  useEffect(() => {
    if (shipment) reset({ receivedAt: new Date() });
  }, [shipment, reset]);

  const receivedAt = watch('receivedAt');
  const count = shipment?.lines.length ?? 0;

  const onSubmit = ({ receivedAt: date }: ReceiveShipmentFormValues) =>
    shipment &&
    date &&
    receive.mutate(
      { id: shipment.id, receivedAt: toApiDate(date) },
      { onSuccess: onClose },
    );

  return (
    <FormModal
      opened={Boolean(shipment)}
      onClose={onClose}
      title={shipment ? `${STOCK_ACTIONS.receive}: ${shipment.name}` : ''}
      onSubmit={(e) => void handleSubmit(onSubmit)(e)}
      submitLabel='Po, shtoji në stok'
      submitColor={toneToMantine('success')}
      summary={`Do të shtohen në depo ${pluralize(count, 'produkt', 'produkte')}${
        receivedAt ? `, me datë ${formatDayLabel(receivedAt)}` : ''
      }.`}
      loading={receive.isPending}
    >
      <Box>
        <Text className='mb-2 text-base text-secondary'>
          Këto do të hyjnë në depo:
        </Text>
        {shipment && <ShipmentLines lines={shipment.lines} />}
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
