import './stock-reference.css';
import {
  ActionIcon,
  Box,
  Indicator,
  Popover,
  Select,
  Text,
} from '@mantine/core';
import { IconAdjustmentsHorizontal } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { useStockOverview, useStockProducts } from '@/api/queries';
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
import {
  ProductsEmptyState,
  StockOverviewCards,
  StockTable,
} from '@/components/stock';

type Filters = ReturnType<typeof useStockProductFilters>;

/**
 * The supplier and state lists, behind one button beside the search; a
 * dot on it while either one filters. Same lists, same behaviour as
 * before, only out of the way.
 */
const ProductFilters = ({ filters }: { filters: Filters }) => {
  const active =
    (filters.supplierId === null ? 0 : 1) + (filters.status === 'ALL' ? 0 : 1);
  return (
    <Popover position='bottom-end' width={280} shadow='md' radius={18}>
      <Popover.Target>
        <Indicator
          disabled={active === 0}
          size={9}
          offset={4}
          color='var(--mantine-primary-color-filled)'
        >
          <ActionIcon
            size={38}
            radius={13}
            variant='default'
            aria-label={active > 0 ? `Filtrat (${active} aktive)` : 'Filtrat'}
            title='Filtrat'
          >
            <IconAdjustmentsHorizontal size={18} aria-hidden />
          </ActionIcon>
        </Indicator>
      </Popover.Target>
      <Popover.Dropdown className='flex flex-col gap-3 p-4'>
        <Text className='text-sm font-semibold text-default'>Filtrat</Text>
        <Select
          size='sm'
          radius={13}
          classNames={{ input: PAGE_INPUT }}
          label='Furnitori'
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
          // Inside the panel, so picking one doesn't close it.
          comboboxProps={{ withinPortal: false }}
        />
        <Select
          size='sm'
          radius={13}
          classNames={{ input: PAGE_INPUT }}
          label='Gjendja'
          allowDeselect={false}
          data={STOCK_STATUS_FILTERS.map((f) => ({
            value: f.value,
            label: f.value === 'ALL' ? 'Çdo gjendje' : f.label,
          }))}
          value={filters.status}
          onChange={(v) => v && filters.setStatus(v as ListFilter<StockStatus>)}
          comboboxProps={{ withinPortal: false }}
        />
      </Popover.Dropdown>
    </Popover>
  );
};

/**
 * "Produktet": on top what the stock holds, how the products stand and
 * the first thing to look at; then every product in one table, in one
 * card with its categories, search and filter (the supplier, any of a
 * product's suppliers, and the state). A click opens the product's own
 * page (its numbers, history, requests, damage and buttons), so a product
 * lives in one place.
 */
const StockProductsTab = () => {
  const { data: products = [], isLoading, isError } = useStockProducts();
  const { data: overview } = useStockOverview();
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
        {overview && (
          <StockOverviewCards
            overview={overview}
            categoryCount={new Set(products.map((p) => p.category)).size}
          />
        )}
        {/* One card (from tablets up): the categories, then the search
            and the filter on the right, the table under them. */}
        <Box className='md:rounded-card md:bg-surface md:pb-1.5 md:pt-4 md:shadow-card md:dark:ring-1 md:dark:ring-line'>
          <Box className='flex flex-col gap-3 md:px-4 lg:flex-row lg:items-center lg:justify-between'>
            <Box className='min-w-0'>
              <FilterPills
                look='soft'
                value={filters.filter}
                onChange={filters.setFilter}
                options={PRODUCT_FILTERS.map((f) => ({
                  ...f,
                  count: filters.countOf(f.value),
                }))}
              />
            </Box>
            <Box className='flex items-center gap-2 lg:shrink-0'>
              <SearchInput
                value={filters.search}
                onChange={filters.setSearch}
                placeholder='Emri ose kodi'
                label='Kërko produktin'
                className='min-w-0 flex-1 lg:w-60 lg:flex-none'
              />
              <ProductFilters filters={filters} />
            </Box>
          </Box>
          <StockTable
            embedded
            headers={stockProductHeaders}
            data={page.pageItems}
            getRowKey={(p) => p.id}
            minWidth={1040}
            emptyText={STOCK_LOAD_ERRORS.products}
            empty={noMatch}
            onRowClick={(p) => void navigate(stockProductPath(p.id))}
            rowLabel={(p) => `Hap ${p.name}`}
          />
        </Box>
        <DpPagination pagination={page} />
      </Box>
    </LoadState>
  );
};

export default StockProductsTab;
