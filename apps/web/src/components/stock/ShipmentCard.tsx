import { Anchor, Box, Text } from '@mantine/core';
import { IconCalendarEvent, IconMapPin } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { Card, IconTile, StatusPill } from '@/components/common';
import { SHIPMENT_STATUS_LOOKS, TONE_TEXT_CLASSES } from '@/config';
import type { IShipment } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import { daysUntil, formatDayLabel, formatQuantity, timeAgo } from '@/utils';
import ProductImage from './ProductImage';
import ShipmentActions from './ShipmentActions';

/** "Kinë · Prodhues paneli": where it comes from. */
const shipmentFrom = (s: IShipment) =>
  [s.origin, s.supplier?.name].filter(Boolean).join(' · ');

/**
 * One shipment on its way: where from, where to (a project's site, when it
 * skips the depot), when it should arrive (and how soon), each product it
 * carries, then "Malli arriti" / "Arriti në terren".
 */
const ShipmentCard = ({ shipment }: { shipment: IShipment }) => {
  const look = SHIPMENT_STATUS_LOOKS[shipment.status];
  const from = shipmentFrom(shipment);
  const late = daysUntil(shipment.expectedAt) < 0;

  return (
    <Card padding='none' component='article' className='flex flex-col'>
      <Box className='flex items-start gap-3 p-4'>
        <IconTile icon={look.icon} tone={look.tone} size='md' />
        <Box className='min-w-0 flex-1'>
          <Text component='h3' className='text-sm font-semibold text-default'>
            {shipment.name}
          </Text>
          {from && <Text className='text-xs text-secondary'>{from}</Text>}
          {shipment.project && (
            <Text className='mt-0.5 flex items-center gap-1 text-xs text-secondary'>
              <IconMapPin size={14} aria-hidden className='shrink-0' />
              Drejt e në terren:{' '}
              <Anchor
                component={Link}
                to={projectPath(shipment.project.id)}
                className='truncate text-xs font-medium'
              >
                {shipment.project.title}
              </Anchor>
            </Text>
          )}
        </Box>
        <StatusPill look={look} size='sm' />
      </Box>

      <Box className='mx-4 flex items-center gap-2 rounded-lg bg-surface-muted px-3 py-2 text-sm'>
        <IconCalendarEvent
          size={16}
          aria-hidden
          className='shrink-0 text-secondary'
        />
        <Text className='text-sm text-default'>
          {late ? 'Duhej të arrinte' : 'Pritet'}{' '}
          <span className='font-semibold'>
            {formatDayLabel(shipment.expectedAt)}
          </span>
        </Text>
        <Text
          className={`ml-auto text-xs font-medium ${
            late ? TONE_TEXT_CLASSES.danger : 'text-secondary'
          }`}
        >
          {late ? 'Vonohet' : timeAgo(shipment.expectedAt)}
        </Text>
      </Box>

      <Box component='ul' className='flex flex-col gap-1 px-4 py-3'>
        {shipment.lines.map((line) => (
          <Box component='li' key={line.id} className='flex items-center gap-2'>
            <ProductImage
              imageUrl={line.product.imageUrl}
              name={line.product.name}
              size='sm'
            />
            <Text className='min-w-0 flex-1 truncate text-sm text-default'>
              {line.product.name}
            </Text>
            <Text className='shrink-0 text-sm font-semibold tabular-nums text-default'>
              {formatQuantity(line.quantity, line.product.unit)}
            </Text>
          </Box>
        ))}
      </Box>

      {shipment.notes && (
        <Text className='whitespace-pre-line px-4 pb-3 text-xs text-secondary'>
          {shipment.notes}
        </Text>
      )}

      <Box className='mt-auto border-t border-line px-4 py-3 empty:hidden'>
        <ShipmentActions shipment={shipment} />
      </Box>
    </Card>
  );
};

export default ShipmentCard;
