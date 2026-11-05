import { Box, Text } from '@mantine/core';
import { useShipments } from '@/api/queries';
import { STOCK_LOAD_ERRORS } from '@/config';
import { shipmentHistoryHeaders } from '@/config/tableHeaders';
import { usePagination, useStockPermissions } from '@/hooks';
import { ShipmentStatus } from '@/interfaces';
import { DpPagination, EmptyState, LoadState } from '@/components/common';
import ShipmentCard from './ShipmentCard';
import StockTable from './StockTable';

/**
 * "Malli që vjen" (to the customs depot): what is on its way as cards
 * (soonest first), then what arrived or was cancelled as a table. Admins
 * add, change and cancel shipments and mark the arrival. The stock
 * manager is notified. Older shipments that went straight to a site are
 * listed here too (their card says so).
 */
const StockShipmentsTab = () => {
  const { data: shipments = [], isLoading, isError } = useShipments();
  const { isAdmin } = useStockPermissions();

  const coming = shipments
    .filter((s) => s.status === ShipmentStatus.IN_TRANSIT)
    .sort((a, b) => a.expectedAt.localeCompare(b.expectedAt));
  const past = shipments.filter((s) => s.status !== ShipmentStatus.IN_TRANSIT);
  const pastPage = usePagination(past);

  return (
    <Box className='flex flex-col gap-4'>
      {/* Straight on the page, no white panel around: the cards and the
          table are framed already. */}
      <Box component='section' aria-label='Në rrugë'>
        <Text className='mb-2 text-sm font-semibold text-default'>
          {coming.length > 0 ? `Në rrugë (${coming.length})` : 'Në rrugë'}
        </Text>
        <LoadState
          loading={isLoading}
          error={isError ? STOCK_LOAD_ERRORS.shipments : null}
          empty={
            coming.length === 0 && (
              <EmptyState>
                {isAdmin
                  ? 'Tani nuk po vjen asnjë mall. Kur të niset një porosi, shtojeni me «Më shumë veprime» lart.'
                  : 'Tani nuk po vjen asnjë mall. Kur të niset një porosi, do t’ju vijë njoftim.'}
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
      </Box>

      {!isLoading && past.length > 0 && (
        <Box component='section' aria-label='Arritur ose anuluar'>
          <Text className='mb-2 text-sm font-semibold text-default'>
            Arritur ose anuluar
          </Text>
          <StockTable
            headers={shipmentHistoryHeaders}
            data={pastPage.pageItems}
            getRowKey={(s) => s.id}
            minWidth={900}
            emptyText={STOCK_LOAD_ERRORS.shipments}
          />
          <DpPagination pagination={pastPage} className='mt-3' />
        </Box>
      )}
    </Box>
  );
};

export default StockShipmentsTab;
