import { Box, Text } from '@mantine/core';
import { Card, StatusPill } from '@/components/common';
import { SHIPMENT_STATUS_LOOKS } from '@/config';
import { ShipmentStatus, type IShipment } from '@/interfaces';
import { formatDayLabel } from '@/utils';
import ShipmentActions from './ShipmentActions';
import ShipmentLines from './ShipmentLines';

/** When it came, or when it is expected, in words. */
const whenText = (s: IShipment) =>
  s.status === ShipmentStatus.RECEIVED && s.receivedAt
    ? `Arriti ${formatDayLabel(s.receivedAt)}.`
    : s.status === ShipmentStatus.CANCELLED
      ? 'U anulua, nuk do të vijë.'
      : `Pritet të arrijë ${formatDayLabel(s.expectedAt)}.`;

/** One shipment: where from, when, what it carries, "Malli arriti". */
const ShipmentCard = ({ shipment }: { shipment: IShipment }) => {
  const from = [shipment.origin, shipment.supplier?.name]
    .filter(Boolean)
    .join(' · ');
  const inTransit = shipment.status === ShipmentStatus.IN_TRANSIT;

  return (
    <Card
      component='article'
      tone={inTransit ? 'primary' : undefined}
      tinted={inTransit}
      className='flex flex-col gap-4'
    >
      <Box className='flex flex-wrap items-start justify-between gap-3'>
        <Box className='min-w-0'>
          <Text component='h3' className='text-xl font-bold text-default'>
            {shipment.name}
          </Text>
          {from && (
            <Text className='text-base text-secondary'>Nga: {from}</Text>
          )}
        </Box>
        <StatusPill look={SHIPMENT_STATUS_LOOKS[shipment.status]} />
      </Box>
      <Text className='text-lg font-semibold text-default'>
        {whenText(shipment)}
      </Text>
      <Box>
        <Text className='mb-1 text-base text-secondary'>Sjell:</Text>
        <ShipmentLines lines={shipment.lines} />
      </Box>
      {shipment.notes && (
        <Text className='whitespace-pre-line text-base text-secondary'>
          Shënim: {shipment.notes}
        </Text>
      )}
      <ShipmentActions shipment={shipment} />
    </Card>
  );
};

export default ShipmentCard;
