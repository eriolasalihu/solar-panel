import { Box } from '@mantine/core';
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
  LoadState,
} from '@/components/common';
import { STOCK_LOAD_ERRORS } from '@/config';
import type { IActivityItem, IStockProduct } from '@/interfaces';
import ActivityFeed from './ActivityFeed';
import DamageInfoList from './DamageInfoList';
import DamageReportsTable from './DamageReportsTable';
import MovementTimeline from './MovementTimeline';
import ProductActions from './ProductActions';
import ProductRequestsList from './ProductRequestsList';
import ProductFigures from './ProductFigures';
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
  /**
   * Inxhinieri's view: no "Kërkesat" tab, and damage reports as
   * information only (no decisions).
   */
  engineer?: boolean;
};

/** "Historiku": every movement of this product, newest first, as a timeline. */
const HistoryPanel = ({ productId }: { productId: number }) => {
  const { data = [], isLoading, isError } = useStockMovements({ productId });
  return (
    <LoadState
      loading={isLoading}
      error={isError ? STOCK_LOAD_ERRORS.activity : null}
      empty={
        data.length === 0 && (
          <EmptyState>
            Ende nuk ka hyrë ose dalë asgjë për këtë produkt.
          </EmptyState>
        )
      }
      rows={4}
    >
      <MovementTimeline rows={data} />
    </LoadState>
  );
};

/** "Kërkesat": who asked for this product, grouped by what it needs. */
const RequestsPanel = ({ productId }: { productId: number }) => {
  const { data = [], isLoading, isError } = useStockRequests();
  const rows = data.filter((r) => r.product.id === productId);
  return (
    <LoadState
      loading={isLoading}
      error={isError ? STOCK_LOAD_ERRORS.requests : null}
      empty={
        rows.length === 0 && (
          <EmptyState>Askush nuk e ka kërkuar ende këtë produkt.</EmptyState>
        )
      }
      rows={3}
    >
      <ProductRequestsList requests={rows} />
    </LoadState>
  );
};

/** "Dëmtuar": this product's damage reports. */
const DamagedPanel = ({
  productId,
  infoOnly,
}: {
  productId: number;
  infoOnly: boolean;
}) => {
  const { data = [], isLoading, isError } = useDamageReports({ productId });
  if (infoOnly) {
    return (
      <LoadState
        loading={isLoading}
        error={isError ? STOCK_LOAD_ERRORS.damage : null}
        empty={
          data.length === 0 && (
            <EmptyState>Nuk ka mall të dëmtuar për këtë produkt.</EmptyState>
          )
        }
        rows={2}
      >
        <DamageInfoList reports={data} />
      </LoadState>
    );
  }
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
  engineer = false,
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
                    <EmptyState compact>
                      Ende nuk ka hyrë ose dalë asgjë.
                    </EmptyState>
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
      ...(engineer
        ? []
        : [
            {
              value: 'requests',
              label: 'Kërkesat',
              icon: IconListDetails,
              content: <RequestsPanel productId={p.id} />,
            },
          ]),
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
        content: <DamagedPanel productId={p.id} infoOnly={engineer} />,
      },
    ]}
  />
);

export default ProductTabs;
