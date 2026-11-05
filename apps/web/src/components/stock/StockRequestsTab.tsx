import { Box } from '@mantine/core';
import { useStockRequests } from '@/api/queries';
import {
  DpPagination,
  EmptyState,
  FilterPills,
  SearchInput,
} from '@/components/common';
import {
  STOCK_ACTIONS,
  STOCK_LOAD_ERRORS,
  STOCK_REQUEST_FILTERS,
} from '@/config';
import { stockRequestHeaders } from '@/config/tableHeaders';
import { useListFilter, usePagination, useStockPermissions } from '@/hooks';
import type { IStockRequest } from '@/interfaces';
import RequestActions from './RequestActions';
import StockTable from './StockTable';

const listOptions = {
  categoryOf: (r: IStockRequest) => r.status,
  fields: (r: IStockRequest) => [
    r.product.name,
    r.product.sku,
    r.requestedBy.fullName,
    r.project?.title,
    r.note,
  ],
};

/**
 * "Kërkesat": every request and its answer, in the stock's one table
 * (search, status pills, 10 per page like the products).
 */
const StockRequestsTab = () => {
  const { data: requests = [], isLoading, isError } = useStockRequests();
  const { canRequest, canManage, isAdmin } = useStockPermissions();
  // Only those who ask for material are told how to (not the manager).
  const asks = canRequest && (!canManage || isAdmin);
  const { filter, setFilter, search, setSearch, results, countOf } =
    useListFilter(requests, listOptions);
  const page = usePagination(results);

  return (
    <Box>
      {/* As on "Produktet": the status pills left, the search right. */}
      <Box className='flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between'>
        <Box className='min-w-0'>
          <FilterPills
            value={filter}
            onChange={setFilter}
            options={STOCK_REQUEST_FILTERS.map((f) => ({
              ...f,
              count: countOf(f.value),
            }))}
          />
        </Box>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder='Kërko: produkti, personi, projekti…'
          label='Kërko kërkesën'
          className='w-full sm:w-72'
        />
      </Box>
      <StockTable
        headers={stockRequestHeaders}
        data={page.pageItems}
        getRowKey={(r) => r.id}
        loading={isLoading}
        minWidth={1150}
        emptyText={STOCK_LOAD_ERRORS.requests}
        empty={
          !isError &&
          (requests.length === 0 ? (
            <EmptyState>
              {asks
                ? `Ende nuk ka kërkesa. Kur ju duhet material për një projekt, shtypni «${STOCK_ACTIONS.request}» lart.`
                : 'Ende nuk ka kërkesa për material.'}
            </EmptyState>
          ) : (
            <EmptyState>
              Asnjë kërkesë nuk përputhet me kërkimin. Provoni një fjalë tjetër
              ose zgjidhni «Të gjitha».
            </EmptyState>
          ))
        }
        // Viewers can't act on requests, so they get no actions column.
        rowActions={
          canRequest
            ? (r) => (
                <RequestActions
                  request={r}
                  size='sm'
                  inline
                  stockOnPhone={false}
                />
              )
            : undefined
        }
      />
      <DpPagination pagination={page} className='mt-3' />
    </Box>
  );
};

export default StockRequestsTab;
