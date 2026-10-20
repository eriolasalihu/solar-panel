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
  Card,
  CardTabs,
  EmptyState,
  InfoCard,
  InfoGrid,
  InfoSection,
  LoadState,
} from '@/components/common';
import { STOCK_LOAD_ERRORS } from '@/config';
import type { IStockProduct } from '@/interfaces';
import DamageReportsTable from './DamageReportsTable';
import MovementTimeline from './MovementTimeline';
import ProductRequestsList from './ProductRequestsList';
import { storageRows } from './storageRows';

type ProductTabsProps = {
  product: IStockProduct;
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
 * A product's own tabs on its page: Detajet (technical facts, where it is
 * and where it comes from), Historiku (every movement), Kërkesat and
 * Dëmtuar. The figures and the buttons sit around them on the page.
 */
const ProductTabs = ({ product: p }: ProductTabsProps) => (
  <CardTabs
    bare
    tabs={[
      {
        value: 'overview',
        label: 'Detajet',
        icon: IconLayoutDashboard,
        content: (
          <Box className='flex flex-col gap-4'>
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
          </Box>
        ),
      },
      {
        value: 'history',
        label: 'Historiku',
        icon: IconHistory,
        content: (
          <Card>
            <HistoryPanel productId={p.id} />
          </Card>
        ),
      },
      {
        value: 'requests',
        label: 'Kërkesat',
        icon: IconListDetails,
        content: (
          <Card>
            <RequestsPanel productId={p.id} />
          </Card>
        ),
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
