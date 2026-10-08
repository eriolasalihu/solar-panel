import { Box, Select, TextInput } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { useStockProducts } from '@/api/queries';
import { Card, FilterPills, LoadState } from '@/components/common';
import {
  PRODUCT_FILTERS,
  STOCK_LOAD_ERRORS,
  STOCK_STATUS_FILTERS,
} from '@/config';
import { useStockProductFilters } from '@/hooks';
import type { ListFilter, StockStatus } from '@/interfaces';
import ProductProfileCard from './ProductProfileCard';
import ProductsEmptyState from './ProductsEmptyState';

/** "Produktet": every product's card, filterable. */
const StockProductsTab = () => {
  const { data: products = [], isLoading, isError } = useStockProducts();
  const filters = useStockProductFilters(products);

  return (
    <Box className='flex flex-col gap-5'>
      <Card padding='none' className='flex flex-col gap-4 p-4 sm:p-5'>
        <Box className='grid gap-4 sm:grid-cols-2'>
          <TextInput
            size='md'
            label='Kërko produktin'
            description='Shkruani emrin, kodin, furnitorin ose depon.'
            leftSection={<IconSearch size={20} aria-hidden />}
            value={filters.search}
            onChange={(e) => filters.setSearch(e.currentTarget.value)}
          />
          <Select
            size='md'
            label='Gjendja'
            description='Shfaqni vetëm produktet që mbaruan ose kanë pak.'
            allowDeselect={false}
            data={STOCK_STATUS_FILTERS.map((f) => ({
              value: f.value,
              label: f.value === 'ALL' ? 'Të gjitha' : f.label,
            }))}
            value={filters.status}
            onChange={(v) =>
              v && filters.setStatus(v as ListFilter<StockStatus>)
            }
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
      </Card>

      <LoadState
        loading={isLoading}
        error={isError ? STOCK_LOAD_ERRORS.products : null}
        empty={
          products.length === 0 ? (
            <ProductsEmptyState />
          ) : filters.results.length === 0 ? (
            'Asnjë produkt nuk përputhet me kërkimin. Provoni një fjalë tjetër ose zgjidhni «Të gjitha».'
          ) : null
        }
      >
        <Box className='grid gap-5 xl:grid-cols-2'>
          {filters.results.map((product) => (
            <ProductProfileCard key={product.id} product={product} withLink />
          ))}
        </Box>
      </LoadState>
    </Box>
  );
};

export default StockProductsTab;
