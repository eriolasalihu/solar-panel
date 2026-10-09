import { Box, Text } from '@mantine/core';
import {
  IconAlertOctagon,
  IconHistory,
  IconLayoutDashboard,
  IconListDetails,
} from '@tabler/icons-react';
import {
  useDamageReports,
  useStockMovements,
  useStockRequests,
} from '@/api/queries';
import {
  CardTabs,
  EmptyState,
  InfoCard,
  InfoGrid,
  InfoSection,
} from '@/components/common';
import { STOCK_LOAD_ERRORS } from '@/config';
import {
  stockMovementHeaders,
  stockRequestHeaders,
} from '@/config/tableHeaders';
import { useStockPermissions } from '@/hooks';
import type { IActivityItem, IStockProduct } from '@/interfaces';
import ActivityFeed from './ActivityFeed';
import DamageReportsTable from './DamageReportsTable';
import ProductActions from './ProductActions';
import ProductFigures from './ProductFigures';
import RequestActions from './RequestActions';
import StockTable from './StockTable';
import { storageRows } from './storageRows';

type ProductTabsProps = {
  product: IStockProduct;
  /**
   * In the products tab's side panel the overview also carries the
   * figures and the actions; on the product's page they sit around it.
   */
  inPanel?: boolean;
  /** The latest movements and requests, shown under the facts. */
  activity?: IActivityItem[];
};

/** "Historiku": every movement of this product, newest first. */
const HistoryPanel = ({ productId }: { productId: number }) => {
  const { data = [], isLoading, isError } = useStockMovements({ productId });
  return (
    <StockTable
      headers={stockMovementHeaders}
      data={data}
      getRowKey={(m) => m.id}
      loading={isLoading}
      minWidth={1000}
      emptyText={STOCK_LOAD_ERRORS.activity}
      empty={
        !isError && (
          <EmptyState>
            Ende nuk ka hyrë ose dalë asgjë për këtë produkt.
          </EmptyState>
        )
      }
    />
  );
};

/** "Kërkesat": who asked for this product. */
const RequestsPanel = ({ productId }: { productId: number }) => {
  const { canRequest } = useStockPermissions();
  const { data = [], isLoading, isError } = useStockRequests();
  const rows = data.filter((r) => r.product.id === productId);
  return (
    <StockTable
      headers={stockRequestHeaders}
      data={rows}
      getRowKey={(r) => r.id}
      loading={isLoading}
      minWidth={1000}
      emptyText={STOCK_LOAD_ERRORS.requests}
      empty={
        !isError && (
          <EmptyState>Askush nuk e ka kërkuar ende këtë produkt.</EmptyState>
        )
      }
      rowActions={
        canRequest ? (r) => <RequestActions request={r} /> : undefined
      }
    />
  );
};

/** "Dëmtuar": this product's damage reports. */
const DamagedPanel = ({ productId }: { productId: number }) => {
  const { data = [], isLoading } = useDamageReports({ productId });
  return (
    <DamageReportsTable
      reports={data}
      loading={isLoading}
      emptyText='Nuk ka mall të dëmtuar për këtë produkt.'
      compact
    />
  );
};

/**
 * A product's own tabs: Përmbledhja (facts, recent activity), Historiku,
 * Kërkesat and Dëmtuar. Used by the products tab and the product's page.
 */
const ProductTabs = ({
  product: p,
  inPanel = false,
  activity,
}: ProductTabsProps) => (
  <CardTabs
    tabs={[
      {
        value: 'overview',
        label: 'Përmbledhja',
        icon: IconLayoutDashboard,
        content: (
          <Box className='flex flex-col gap-4'>
            {inPanel && <ProductFigures product={p} />}
            {inPanel && <ProductActions product={p} compact />}
            <InfoCard icon={IconListDetails} title='Detajet'>
              <InfoGrid>
                <InfoSection
                  title='Të dhënat teknike'
                  rows={p.specs}
                  empty='Nuk janë shënuar të dhëna teknike.'
                />
                <InfoSection
                  title='Ku ndodhet dhe nga vjen'
                  rows={storageRows(p)}
                />
              </InfoGrid>
            </InfoCard>
            {activity && (
              <InfoCard icon={IconHistory} title='Çka ndodhi së fundi'>
                <Box className='px-3 py-3'>
                  {activity.length === 0 ? (
                    <Text className='px-2 text-sm text-secondary'>
                      Ende nuk ka hyrë ose dalë asgjë.
                    </Text>
                  ) : (
                    <ActivityFeed items={activity} />
                  )}
                </Box>
              </InfoCard>
            )}
          </Box>
        ),
      },
      {
        value: 'history',
        label: 'Historiku',
        icon: IconHistory,
        content: <HistoryPanel productId={p.id} />,
      },
      {
        value: 'requests',
        label: 'Kërkesat',
        icon: IconListDetails,
        content: <RequestsPanel productId={p.id} />,
      },
      {
        value: 'damaged',
        label:
          p.damaged > 0 ? (
            <>
              Dëmtuar <span className='text-warning-fg'>({p.damaged})</span>
            </>
          ) : (
            'Dëmtuar'
          ),
        icon: IconAlertOctagon,
        content: <DamagedPanel productId={p.id} />,
      },
    ]}
  />
);

export default ProductTabs;
