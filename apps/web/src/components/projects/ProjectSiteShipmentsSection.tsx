import { Box, Button, Text } from '@mantine/core';
import { IconMapPinCheck } from '@tabler/icons-react';
import { useState } from 'react';
import { useProjectShipments } from '@/api/queries';
import { Panel, StatusPill } from '@/components/common';
import { ReceiveShipmentModal } from '@/components/stock';
import { SHIPMENT_STATUS_LOOKS, STOCK_ACTIONS } from '@/config';
import { useProjectActions } from '@/hooks';
import { ShipmentStatus, type IShipment } from '@/interfaces';
import { formatDayLabel, formatQuantity } from '@/utils';

/** "360 copë Panel… +1 të tjera" */
const linesText = (s: IShipment) => {
  const [first, ...rest] = s.lines;
  if (!first) return '';
  return `${formatQuantity(first.quantity, first.product.unit)} ${first.product.name}${
    rest.length > 0 ? ` +${rest.length} të tjera` : ''
  }`;
};

/**
 * "Mall drejt e në terren": what was ordered straight to this project's
 * site, never through the depot (so not in the stock). The project's
 * manager marks each one "Arriti në terren" here. Nothing shows while the
 * project has none.
 */
const ProjectSiteShipmentsSection = () => {
  const { project } = useProjectActions();
  const { data: shipments = [] } = useProjectShipments(project.id);
  const [arriving, setArriving] = useState<IShipment | null>(null);

  const shown = shipments.filter((s) => s.status !== ShipmentStatus.CANCELLED);
  if (shown.length === 0) return null;

  return (
    <Panel
      title='Mall drejt e në terren'
      compact
      footer='Ky mall nuk hyn në depo. Kur arrin, konfirmojeni këtu.'
    >
      <Box component='ul' className='divide-y divide-line'>
        {shown.map((s) => (
          <Box
            component='li'
            key={s.id}
            className='flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-center sm:justify-between'
          >
            <Box className='min-w-0'>
              <Text className='text-sm font-semibold text-default'>
                {s.name}
              </Text>
              <Text className='text-xs text-secondary'>
                {linesText(s)} ·{' '}
                {s.status === ShipmentStatus.RECEIVED && s.receivedAt
                  ? `arriti ${formatDayLabel(s.receivedAt)}${
                      s.receivedBy ? ` (${s.receivedBy.fullName})` : ''
                    }`
                  : `pritet ${formatDayLabel(s.expectedAt)}`}
              </Text>
            </Box>
            <Box className='flex flex-wrap items-center gap-2'>
              <StatusPill look={SHIPMENT_STATUS_LOOKS[s.status]} size='sm' />
              {s.canReceive && (
                <Button
                  size='xs'
                  color='success'
                  leftSection={<IconMapPinCheck size={14} aria-hidden />}
                  aria-label={`${STOCK_ACTIONS.deliver}: ${s.name}`}
                  onClick={() => setArriving(s)}
                >
                  {STOCK_ACTIONS.deliver}
                </Button>
              )}
            </Box>
          </Box>
        ))}
      </Box>
      <ReceiveShipmentModal
        shipment={arriving}
        onClose={() => setArriving(null)}
      />
    </Panel>
  );
};

export default ProjectSiteShipmentsSection;
