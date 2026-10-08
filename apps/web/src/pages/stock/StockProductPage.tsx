import { Box, Button } from '@mantine/core';
import { IconArrowLeft } from '@tabler/icons-react';
import { Link, useParams } from 'react-router-dom';
import {
  useDamageReports,
  useStockMovements,
  useStockProduct,
  useStockRequests,
} from '@/api/queries';
import { EmptyState, LoadState, Panel } from '@/components/common';
import {
  DamageReportsTable,
  ProductProfileCard,
  RequestActions,
  StockActionsProvider,
  StockTable,
} from '@/components/stock';
import { STOCK_LOAD_ERRORS } from '@/config';
import {
  stockMovementHeaders,
  stockRequestHeaders,
} from '@/config/tableHeaders';
import { useStockPermissions } from '@/hooks';
import { ROUTE_PATHS } from '@/routes/paths';

// One product's full profile: the card, its requests and its ledger.
const StockProductPage = () => {
  const { id } = useParams();
  const productId = Number(id);
  const valid = Number.isInteger(productId) && productId > 0;

  const { canRequest } = useStockPermissions();
  const {
    data: product,
    isLoading,
    isError,
  } = useStockProduct(valid ? productId : null);
  const requests = useStockRequests();
  const movements = useStockMovements(valid ? { productId } : null);
  const productRequests = (requests.data ?? []).filter(
    (r) => r.product.id === productId,
  );
  const { data: damageReports = [] } = useDamageReports(
    valid ? { productId } : null,
  );

  return (
    <StockActionsProvider>
      <Button
        component={Link}
        to={`${ROUTE_PATHS.STOCK}?tab=products`}
        size='md'
        variant='subtle'
        leftSection={<IconArrowLeft size={20} aria-hidden />}
      >
        Kthehu te produktet
      </Button>

      <Box className='mt-4 flex flex-col gap-6'>
        <LoadState
          loading={valid && isLoading}
          rows={4}
          error={
            !valid
              ? 'Ky produkt nuk ekziston. Kthehuni te produktet dhe zgjidhni një tjetër.'
              : isError
                ? STOCK_LOAD_ERRORS.product
                : null
          }
          empty={null}
        >
          {product && (
            <ProductProfileCard product={product} activity={product.activity} />
          )}
        </LoadState>

        {valid && (
          <>
            {damageReports.length > 0 && (
              <Panel
                title='Malli i dëmtuar'
                description='Raportet për këtë produkt: ato që presin vendimin dalin të parat.'
              >
                <DamageReportsTable reports={damageReports} compact />
              </Panel>
            )}
            <Panel title='Kërkesat për këtë produkt'>
              <StockTable
                headers={stockRequestHeaders}
                data={productRequests}
                getRowKey={(r) => r.id}
                loading={requests.isLoading}
                minWidth={1150}
                emptyText={STOCK_LOAD_ERRORS.requests}
                empty={
                  !requests.isError && (
                    <EmptyState>
                      Askush nuk e ka kërkuar ende këtë produkt.
                    </EmptyState>
                  )
                }
                rowActions={
                  canRequest ? (r) => <RequestActions request={r} /> : undefined
                }
              />
            </Panel>
            <Panel title='Historiku i këtij produkti'>
              <StockTable
                headers={stockMovementHeaders}
                data={movements.data ?? []}
                getRowKey={(m) => m.id}
                loading={movements.isLoading}
                minWidth={1150}
                emptyText={STOCK_LOAD_ERRORS.activity}
                empty={
                  !movements.isError && (
                    <EmptyState>
                      Ende nuk ka hyrë ose dalë asgjë për këtë produkt.
                    </EmptyState>
                  )
                }
              />
            </Panel>
          </>
        )}
      </Box>
    </StockActionsProvider>
  );
};

export default StockProductPage;
