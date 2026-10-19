import { Box, Button } from '@mantine/core';
import { IconHandFinger } from '@tabler/icons-react';
import { useStockRequests } from '@/api/queries';
import { EmptyState, FilterPills, SearchInput } from '@/components/common';
import {
  STOCK_ACTIONS,
  STOCK_LOAD_ERRORS,
  STOCK_REQUEST_FILTERS,
} from '@/config';
import { stockRequestHeaders } from '@/config/tableHeaders';
import { useListFilter, useStockActions, useStockPermissions } from '@/hooks';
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

/** "Kërkesat për material": every request and its answer. */
const StockRequestsTab = () => {
  const { data: requests = [], isLoading, isError } = useStockRequests();
  const { canRequest } = useStockPermissions();
  const open = useStockActions();
  const { filter, setFilter, search, setSearch, results, countOf } =
    useListFilter(requests, listOptions);

  const requestButton = canRequest && (
    <Button
      size='lg'
      leftSection={<IconHandFinger size={22} aria-hidden />}
      onClick={() => open({ kind: 'request' })}
    >
      {STOCK_ACTIONS.request}
    </Button>
  );

  return (
    <Box>
      <Box className='flex flex-col gap-3'>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder='Kërko: produkti, personi, projekti…'
          label='Kërko kërkesën'
        />
        <FilterPills
          value={filter}
          onChange={setFilter}
          options={STOCK_REQUEST_FILTERS.map((f) => ({
            ...f,
            count: countOf(f.value),
          }))}
        />
      </Box>
      <StockTable
        headers={stockRequestHeaders}
        data={results}
        getRowKey={(r) => r.id}
        loading={isLoading}
        minWidth={1150}
        emptyText={STOCK_LOAD_ERRORS.requests}
        empty={
          !isError &&
          (requests.length === 0 ? (
            <EmptyState action={requestButton}>
              {canRequest
                ? `Ende nuk ka kërkesa. Kur ju duhet material për një projekt, shtypni «${STOCK_ACTIONS.request}».`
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
          canRequest ? (r) => <RequestActions request={r} /> : undefined
        }
      />
    </Box>
  );
};

export default StockRequestsTab;
