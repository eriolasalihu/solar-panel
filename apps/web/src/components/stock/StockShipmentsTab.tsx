import { Box, Button } from '@mantine/core';
import { IconTruckDelivery } from '@tabler/icons-react';
import { useShipments } from '@/api/queries';
import { STOCK_ACTIONS, STOCK_LOAD_ERRORS } from '@/config';
import { shipmentHistoryHeaders } from '@/config/tableHeaders';
import { useStockActions, useStockPermissions } from '@/hooks';
import { ShipmentStatus } from '@/interfaces';
import { EmptyState, LoadState, Panel } from '@/components/common';
import ShipmentCard from './ShipmentCard';
import StockTable from './StockTable';

/**
 * "Malli që po vjen": what is on its way as cards (soonest first), then
 * what arrived or was cancelled as a table.
 */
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
      size='sm'
      leftSection={<IconTruckDelivery size={16} aria-hidden />}
      onClick={() => open({ kind: 'shipment' })}
    >
      {STOCK_ACTIONS.newShipment}
    </Button>
  );

  return (
    <Box className='flex flex-col gap-4'>
      <Panel
        title={coming.length > 0 ? `Në rrugë (${coming.length})` : 'Në rrugë'}
        action={addButton}
        compact
      >
        <LoadState
          loading={isLoading}
          error={isError ? STOCK_LOAD_ERRORS.shipments : null}
          empty={
            coming.length === 0 && (
              <EmptyState>
                {canManage
                  ? 'Tani nuk po vjen asnjë mall. Kur të niset një porosi, shtojeni këtu që ta dinë të gjithë.'
                  : 'Tani nuk po vjen asnjë mall.'}
              </EmptyState>
            )
          }
        >
          <Box className='grid gap-3 md:grid-cols-2 2xl:grid-cols-3'>
            {coming.map((shipment) => (
              <ShipmentCard key={shipment.id} shipment={shipment} />
            ))}
          </Box>
        </LoadState>
      </Panel>

      {!isLoading && past.length > 0 && (
        <Panel title='Arritur ose anuluar' compact>
          <StockTable
            headers={shipmentHistoryHeaders}
            data={past}
            getRowKey={(s) => s.id}
            minWidth={900}
            emptyText={STOCK_LOAD_ERRORS.shipments}
          />
        </Panel>
      )}
    </Box>
  );
};

export default StockShipmentsTab;
