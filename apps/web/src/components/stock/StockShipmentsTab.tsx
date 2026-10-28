import { Box, Button, Text } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useShipments } from '@/api/queries';
import { STOCK_ACTIONS, STOCK_LOAD_ERRORS } from '@/config';
import { shipmentHistoryHeaders } from '@/config/tableHeaders';
import { usePagination, useStockActions, useStockPermissions } from '@/hooks';
import { ShipmentStatus } from '@/interfaces';
import { DpPagination, EmptyState, LoadState } from '@/components/common';
import ShipmentCard from './ShipmentCard';
import StockTable from './StockTable';

/**
 * "Malli që vjen" (to the customs depot) or, with `site`, "Direkt në
 * terren" (straight to a project, never stock): what is on its way as
 * cards (soonest first), then what arrived or was cancelled as a table.
 * Admins add, change and cancel shipments; the depot's arrival is theirs,
 * a site's is its project manager's. The stock manager is notified.
 */
const StockShipmentsTab = ({ site = false }: { site?: boolean }) => {
  const { data: all = [], isLoading, isError } = useShipments();
  const { isAdmin } = useStockPermissions();
  const open = useStockActions();

  const shipments = all.filter((s) => (s.project !== null) === site);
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
        <Box className='mb-2 flex items-center justify-between gap-2'>
          <Text className='text-sm font-semibold text-default'>
            {coming.length > 0 ? `Në rrugë (${coming.length})` : 'Në rrugë'}
          </Text>
          {/* Here, not only in "Më shumë veprime": the tab is where one
              looks for it. */}
          {site && isAdmin && (
            <Button
              size='sm'
              variant='light'
              leftSection={<IconPlus size={16} aria-hidden />}
              onClick={() => open({ kind: 'shipment', toSite: true })}
            >
              {STOCK_ACTIONS.newSiteShipment}
            </Button>
          )}
        </Box>
        <LoadState
          loading={isLoading}
          error={isError ? STOCK_LOAD_ERRORS.shipments : null}
          empty={
            coming.length === 0 && (
              <EmptyState>
                {site
                  ? isAdmin
                    ? 'Tani nuk po shkon asnjë mall drejt e në terren. Shtojeni me butonin lart djathtas.'
                    : 'Tani nuk po shkon asnjë mall drejt e në terren. Menaxheri i projektit njoftohet kur niset.'
                  : isAdmin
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

/** "Direkt në terren": the same list, for the shipments going to a site. */
export const StockSiteTab = () => <StockShipmentsTab site />;

export default StockShipmentsTab;
