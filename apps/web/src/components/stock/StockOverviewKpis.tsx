import { Box } from '@mantine/core';
import {
  IconAlertTriangle,
  IconHandFinger,
  IconPackages,
  IconTruckDelivery,
} from '@tabler/icons-react';
import { useStockOverview } from '@/api/queries';
import { STOCK_LOAD_ERRORS, STOCK_TABS } from '@/config';
import { useStockPermissions } from '@/hooks';
import type { StockTab } from '@/interfaces';
import { formatDayLabel, pluralize } from '@/utils';
import { LoadState, StatCard } from '@/components/common';

/** A tile's link to a tab: '?tab=products', "Hap «Produktet»". */
const tabLink = (tab: StockTab) => ({
  to: `?tab=${tab}`,
  linkLabel: `Hap «${STOCK_TABS.find((t) => t.value === tab)?.label ?? ''}»`,
});

/** The four headline numbers of "Fillimi", each opening its tab. */
const StockOverviewKpis = () => {
  const { data: overview, isLoading, isError } = useStockOverview();
  const { canManage } = useStockPermissions();

  return (
    <LoadState
      loading={isLoading}
      rows={1}
      error={isError ? STOCK_LOAD_ERRORS.overview : null}
      empty={null}
    >
      {overview && (
        <Box className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
          <StatCard
            icon={IconPackages}
            label='Produkte'
            value={overview.productCount}
            note={`në ${pluralize(overview.warehouseCount, 'depo', 'depo')}`}
            {...tabLink('products')}
            tone='neutral'
          />
          <StatCard
            icon={IconAlertTriangle}
            label='Duhen porositur'
            value={overview.belowMinimumCount}
            note={
              overview.outOfStockCount > 0
                ? `${pluralize(overview.outOfStockCount, 'ka mbaruar', 'kanë mbaruar')} fare`
                : 'kanë pak në depo'
            }
            {...tabLink('products')}
            tone={overview.belowMinimumCount > 0 ? 'warning' : 'neutral'}
            highlight={overview.belowMinimumCount > 0}
          />
          <StatCard
            icon={IconHandFinger}
            label='Kërkesa që presin përgjigje'
            value={overview.pendingRequestCount}
            note={
              canManage
                ? 'presin përgjigjen tuaj'
                : 'presin përgjigjen e menaxherit'
            }
            {...tabLink('requests')}
            tone={
              canManage && overview.pendingRequestCount > 0
                ? 'warning'
                : 'neutral'
            }
            highlight={canManage && overview.pendingRequestCount > 0}
          />
          <StatCard
            icon={IconTruckDelivery}
            label='Mall që po vjen'
            value={overview.inTransitShipmentCount}
            note={
              overview.nextArrival
                ? `i pari pritet ${formatDayLabel(overview.nextArrival.expectedAt)}`
                : 'asgjë në rrugë tani'
            }
            {...tabLink('shipments')}
            tone='neutral'
          />
        </Box>
      )}
    </LoadState>
  );
};

export default StockOverviewKpis;
