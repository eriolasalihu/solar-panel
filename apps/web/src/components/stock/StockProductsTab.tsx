import { Box, Select } from '@mantine/core';
import { useNavigate } from 'react-router-dom';
import { useStockProducts } from '@/api/queries';
import {
  DpPagination,
  EmptyState,
  FilterPills,
  LoadState,
  PAGE_INPUT,
  SearchInput,
} from '@/components/common';
import {
  PRODUCT_FILTERS,
  STOCK_LOAD_ERRORS,
  STOCK_STATUS_FILTERS,
} from '@/config';
import { stockProductHeaders } from '@/config/tableHeaders';
import { usePagination, useStockProductFilters } from '@/hooks';
import type { ListFilter, StockStatus } from '@/interfaces';
import { stockProductPath } from '@/routes/paths';
import ProductsEmptyState from './ProductsEmptyState';
import StockTable from './StockTable';

/**
 * "Produktet": every product in one table — categories, search, the
 * supplier (any of a product's suppliers) and state on top; a click opens the product's own page (its numbers, history,
 * requests, damage and buttons), so a product lives in one place.
 */
const StockProductsTab = () => {
  const { data: products = [], isLoading, isError } = useStockProducts();
  const filters = useStockProductFilters(products);
  const page = usePagination(
    filters.results,
    10,
    `${filters.filter}|${filters.search}|${filters.status}|${filters.supplierId}`,
  );
  const navigate = useNavigate();

  const noMatch = (
    <EmptyState>
      Asnjë produkt nuk përputhet me kërkimin. Provoni një fjalë tjetër ose
      zgjidhni «Të gjitha».
    </EmptyState>
  );

  return (
    <LoadState
      loading={isLoading}
      error={isError ? STOCK_LOAD_ERRORS.products : null}
      empty={products.length === 0 ? <ProductsEmptyState /> : null}
    >
      <Box className='flex flex-col gap-4'>
        <Box className='flex flex-col gap-3 2xl:flex-row 2xl:items-center 2xl:justify-between'>
          <Box className='min-w-0'>
            <FilterPills
              value={filters.filter}
              onChange={filters.setFilter}
              options={PRODUCT_FILTERS.map((f) => ({
                ...f,
                count: filters.countOf(f.value),
              }))}
            />
          </Box>
          <Box className='flex flex-wrap items-center gap-2'>
            <SearchInput
              value={filters.search}
              onChange={filters.setSearch}
              placeholder='Emri, kodi, furnitori ose depoja'
              label='Kërko produktin'
              className='w-full sm:w-72'
            />
            <Select
              size='sm'
              radius={13}
              className='min-w-0 flex-1 sm:w-44 sm:flex-none'
              classNames={{ input: PAGE_INPUT }}
              aria-label='Furnitori'
              placeholder='Çdo furnitor'
              searchable
              clearable
              data={filters.suppliers.map((s) => ({
                value: String(s.id),
                label: s.name,
              }))}
              value={
                filters.supplierId === null ? null : String(filters.supplierId)
              }
              onChange={(v) => filters.setSupplierId(v ? Number(v) : null)}
              comboboxProps={{ withinPortal: true }}
            />
            <Select
              size='sm'
              radius={13}
              className='min-w-0 flex-1 sm:w-40 sm:flex-none'
              classNames={{ input: PAGE_INPUT }}
              aria-label='Gjendja'
              allowDeselect={false}
              data={STOCK_STATUS_FILTERS.map((f) => ({
                value: f.value,
                label: f.value === 'ALL' ? 'Çdo gjendje' : f.label,
              }))}
              value={filters.status}
              onChange={(v) =>
                v && filters.setStatus(v as ListFilter<StockStatus>)
              }
            />
          </Box>
        </Box>
        <StockTable
          headers={stockProductHeaders}
          data={page.pageItems}
          getRowKey={(p) => p.id}
          minWidth={900}
          emptyText={STOCK_LOAD_ERRORS.products}
          empty={noMatch}
          onRowClick={(p) => void navigate(stockProductPath(p.id))}
          rowLabel={(p) => `Hap ${p.name}`}
        />
        <DpPagination pagination={page} />
      </Box>
    </LoadState>
  );
};

export default StockProductsTab;
