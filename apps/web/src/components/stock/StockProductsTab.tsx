import { Box, Select, TextInput } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { useStockProducts } from '@/api/queries';
import {
  Card,
  DpPagination,
  EmptyState,
  FilterPills,
  LoadState,
  MasterDetail,
  SelectList,
} from '@/components/common';
import {
  PRODUCT_CATEGORY_LABELS,
  PRODUCT_FILTERS,
  STOCK_LOAD_ERRORS,
  STOCK_STATUS_FILTERS,
  STOCK_STATUS_LOOKS,
} from '@/config';
import { useOpenParam, usePagination, useStockProductFilters } from '@/hooks';
import type { ListFilter, StockStatus } from '@/interfaces';
import { formatQuantity } from '@/utils';
import { stockProductHeaders } from '@/config/tableHeaders';
import ProductsEmptyState from './ProductsEmptyState';
import StockProductDetail from './StockProductDetail';
import ProductImage from './ProductImage';
import StockTable from './StockTable';

/**
 * "Produktet": first a full-width table of every product. A click opens the
 * product: the list narrows to the left and the product, with its own tabs
 * (overview, history, requests, damaged), fills the right. The open product
 * is kept in `?product=` so the page can be shared or reloaded. On phones
 * the list and the product take turns.
 */
const StockProductsTab = () => {
  const { data: products = [], isLoading, isError } = useStockProducts();
  const filters = useStockProductFilters(products);
  const page = usePagination(filters.results);
  const [openId, setOpen] = useOpenParam('product');
  const open = products.find((p) => p.id === openId) ?? null;

  const noMatch = (
    <EmptyState>
      Asnjë produkt nuk përputhet me kërkimin. Provoni një fjalë tjetër ose
      zgjidhni «Të gjitha».
    </EmptyState>
  );

  // Wide: search and status side by side. Narrow (beside a product): stacked.
  const filterFields = (
    <Box className='flex flex-col gap-3'>
      <Box
        className={open ? 'flex flex-col gap-2' : 'grid gap-3 sm:grid-cols-2'}
      >
        <TextInput
          size='sm'
          aria-label='Kërko produktin'
          placeholder='Emri, kodi, furnitori ose depoja'
          leftSection={<IconSearch size={16} aria-hidden />}
          value={filters.search}
          onChange={(e) => filters.setSearch(e.currentTarget.value)}
        />
        <Select
          size='sm'
          aria-label='Gjendja'
          allowDeselect={false}
          data={STOCK_STATUS_FILTERS.map((f) => ({
            value: f.value,
            label: f.value === 'ALL' ? 'Çdo gjendje' : f.label,
          }))}
          value={filters.status}
          onChange={(v) => v && filters.setStatus(v as ListFilter<StockStatus>)}
        />
      </Box>
      <FilterPills
        value={filters.filter}
        onChange={filters.setFilter}
        options={PRODUCT_FILTERS.map((f) => ({
          ...f,
          count: filters.countOf(f.value),
        }))}
      />
    </Box>
  );

  return (
    <LoadState
      loading={isLoading}
      error={isError ? STOCK_LOAD_ERRORS.products : null}
      empty={products.length === 0 ? <ProductsEmptyState /> : null}
    >
      <MasterDetail
        detail={
          open && (
            <StockProductDetail product={open} onClose={() => setOpen(null)} />
          )
        }
        listTitle='Produkti'
        listFooter={<DpPagination pagination={page} compact />}
        filters={filterFields}
        list={
          <SelectList
            items={page.pageItems}
            getKey={(p) => p.id}
            selectedKey={openId}
            onSelect={setOpen}
            empty={noMatch}
            row={(p) => ({
              media: (
                <ProductImage
                  imageUrl={p.imageUrl}
                  name={p.name}
                  category={p.category}
                  size='md'
                />
              ),
              title: p.name,
              subtitle: `${PRODUCT_CATEGORY_LABELS[p.category]} · ${p.sku}`,
              value: formatQuantity(p.free, p.unit),
              status: STOCK_STATUS_LOOKS[p.status],
            })}
          />
        }
      >
        <Box className='flex flex-col gap-4'>
          <Card padding='sm'>{filterFields}</Card>
          <StockTable
            headers={stockProductHeaders}
            data={page.pageItems}
            getRowKey={(p) => p.id}
            minWidth={900}
            emptyText={STOCK_LOAD_ERRORS.products}
            empty={noMatch}
            onRowClick={(p) => setOpen(p.id)}
            rowLabel={(p) => `Hap ${p.name}`}
          />
          <DpPagination pagination={page} />
        </Box>
      </MasterDetail>
    </LoadState>
  );
};

export default StockProductsTab;
