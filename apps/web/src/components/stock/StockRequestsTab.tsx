import { Box } from '@mantine/core';
import { useStockRequests } from '@/api/queries';
import {
  Callout,
  DpPagination,
  EmptyState,
  FilterPills,
  LoadState,
  SearchInput,
  SectionLabel,
} from '@/components/common';
import {
  STOCK_ACTIONS,
  STOCK_LOAD_ERRORS,
  STOCK_REQUEST_FILTERS,
} from '@/config';
import { useListFilter, usePagination, useStockPermissions } from '@/hooks';
import type { IStockRequest } from '@/interfaces';
import { RequestCard } from '@/components/stock';

/** The stock rule's steps, in the words "Sot" uses for them. */
const STOCK_RULE = ['Raporto marrjen', 'Stoku miraton', 'Konfirmo shkarkimin'];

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
 * "Kërkesat": every request and its answer, one card each (search, status
 * pills, 10 per page like the products).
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
      {/* The stock rule, in its three steps, above the requests. */}
      <Box className='mb-4 flex flex-col gap-3 rounded-card bg-primary-soft px-5 py-4 lg:flex-row lg:items-center lg:justify-between'>
        <SectionLabel className='mb-0'>Rregulli i stokut</SectionLabel>
        <Box
          component='ol'
          className='flex flex-wrap items-center gap-x-3 gap-y-2 text-sub font-semibold text-default'
        >
          {STOCK_RULE.map((step, i) => (
            <Box component='li' key={step} className='flex items-center gap-2'>
              {i > 0 && (
                <span
                  aria-hidden
                  className='mr-1 h-px w-6 bg-line-strong max-sm:hidden'
                />
              )}
              <span
                aria-hidden
                className='flex h-7 w-7 items-center justify-center rounded-full bg-navy text-xs font-bold text-on-navy'
              >
                {i + 1}
              </span>
              {step}
            </Box>
          ))}
        </Box>
      </Box>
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
      {isLoading ? (
        <LoadState loading rows={3} error={null} empty={null}>
          {null}
        </LoadState>
      ) : isError ? (
        <Callout tone='danger' role='alert' className='mt-4'>
          {STOCK_LOAD_ERRORS.requests}
        </Callout>
      ) : page.pageItems.length === 0 ? (
        <Box className='mt-4'>
          {requests.length === 0 ? (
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
          )}
        </Box>
      ) : (
        <Box component='ul' className='mt-4 flex flex-col gap-3.5'>
          {page.pageItems.map((r) => (
            // Viewers can't act on requests, so their cards have no buttons.
            <RequestCard key={r.id} request={r} withActions={canRequest} />
          ))}
        </Box>
      )}
      <DpPagination pagination={page} className='mt-3' />
    </Box>
  );
};

export default StockRequestsTab;
