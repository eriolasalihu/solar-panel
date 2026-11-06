import { Box } from '@mantine/core';
import { useNavigate } from 'react-router-dom';
import { useCustomsStock } from '@/api/queries';
import { DpPagination, LoadState } from '@/components/common';
import { STOCK_LOAD_ERRORS } from '@/config';
import { customsStockHeaders } from '@/config/tableHeaders';
import { usePagination } from '@/hooks';
import { stockProductPath } from '@/routes/paths';
import StockTable from './StockTable';

/**
 * "Stoku doganor": every product added as customs stock (with "Shto mall
 * në stok" → Doganor) and how much, most first. Only a list for now: how
 * customs goods move into the normal stock is still being decided. A tap
 * opens the product's page, as in the normal list.
 */
const CustomsStockTab = () => {
  const navigate = useNavigate();
  const { data: rows = [], isLoading, isError } = useCustomsStock();
  const page = usePagination(rows);

  return (
    <LoadState
      loading={isLoading}
      error={isError ? STOCK_LOAD_ERRORS.products : null}
      empty={
        rows.length === 0 &&
        'Ende nuk ka mall në stokun doganor. Shtojeni me «Shto mall në stok» dhe zgjidhni «Stoku doganor».'
      }
    >
      <Box className='flex flex-col gap-3 [&>*]:mt-0'>
        <StockTable
          headers={customsStockHeaders}
          data={page.pageItems}
          getRowKey={(r) => r.product.id}
          minWidth={640}
          emptyText={STOCK_LOAD_ERRORS.products}
          onRowClick={(r) =>
            void navigate(stockProductPath(r.product.id), {
              state: { fromCustoms: true },
            })
          }
          rowLabel={(r) => `Hap ${r.product.name}`}
        />
        <DpPagination pagination={page} />
      </Box>
    </LoadState>
  );
};

export default CustomsStockTab;
