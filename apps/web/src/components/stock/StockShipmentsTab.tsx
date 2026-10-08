import { Box, Button, Text } from '@mantine/core';
import { IconTruckDelivery } from '@tabler/icons-react';
import { useShipments } from '@/api/queries';
import { STOCK_ACTIONS, STOCK_LOAD_ERRORS } from '@/config';
import { useStockActions, useStockPermissions } from '@/hooks';
import { ShipmentStatus, type IShipment } from '@/interfaces';
import { LoadState, EmptyState } from '@/components/common';
import ShipmentCard from './ShipmentCard';

const Section = ({
  title,
  shipments,
}: {
  title: string;
  shipments: IShipment[];
}) =>
  shipments.length === 0 ? null : (
    <Box component='section' className='flex flex-col gap-4'>
      <Text component='h3' className='text-xl font-bold text-default'>
        {title}
      </Text>
      <Box className='grid gap-5 lg:grid-cols-2'>
        {shipments.map((shipment) => (
          <ShipmentCard key={shipment.id} shipment={shipment} />
        ))}
      </Box>
    </Box>
  );

/** "Malli që po vjen": on its way first (soonest first), then the past. */
const StockShipmentsTab = () => {
  const { data: shipments = [], isLoading, isError } = useShipments();
  const { canManage } = useStockPermissions();
  const open = useStockActions();

  const coming = shipments
    .filter((s) => s.status === ShipmentStatus.IN_TRANSIT)
    .sort((a, b) => a.expectedAt.localeCompare(b.expectedAt));
  const past = shipments.filter((s) => s.status !== ShipmentStatus.IN_TRANSIT);

  const addButton = canManage && (
    <Button
      size='lg'
      leftSection={<IconTruckDelivery size={22} aria-hidden />}
      onClick={() => open({ kind: 'shipment' })}
    >
      {STOCK_ACTIONS.newShipment}
    </Button>
  );

  return (
    <Box className='flex flex-col gap-8'>
      <LoadState
        loading={isLoading}
        error={isError ? STOCK_LOAD_ERRORS.shipments : null}
        empty={
          coming.length === 0 && (
            <EmptyState action={addButton}>
              {canManage
                ? 'Tani nuk po vjen asnjë mall. Kur të niset një porosi, shtojeni këtu që ta dinë të gjithë.'
                : 'Tani nuk po vjen asnjë mall.'}
            </EmptyState>
          )
        }
      >
        <Box className='flex flex-col gap-4'>
          {addButton && <Box>{addButton}</Box>}
          <Section title='Në rrugë' shipments={coming} />
        </Box>
      </LoadState>
      {!isLoading && <Section title='Arritur ose anuluar' shipments={past} />}
    </Box>
  );
};

export default StockShipmentsTab;
