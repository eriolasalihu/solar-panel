import { Box } from '@mantine/core';
import { useState } from 'react';
import { useStockMovements } from '@/api/queries';
import {
  DpPagination,
  FilterPills,
  LoadState,
  SearchInput,
} from '@/components/common';
import { MOVEMENT_TYPE_FILTERS, STOCK_LOAD_ERRORS } from '@/config';
import { useListFilter, usePagination } from '@/hooks';
import type { IStockMovement } from '@/interfaces';
import ProductSelect from './ProductSelect';
import MovementTimeline from './MovementTimeline';

const listOptions = {
  categoryOf: (m: IStockMovement) => m.type,
  fields: (m: IStockMovement) => [
    m.product.name,
    m.product.sku,
    m.note,
    m.project?.title,
    m.shipment?.name,
    m.user?.fullName,
  ],
};

/** "Historiku": everything that came in or went out, newest first, as a timeline. */
const StockMovementsTab = () => {
  const [productId, setProductId] = useState('');
  // The product narrows the request; type and text filter what came back.
  const {
    data: movements = [],
    isLoading,
    isError,
  } = useStockMovements(productId ? { productId: Number(productId) } : {});
  const { filter, setFilter, search, setSearch, results, countOf } =
    useListFilter(movements, listOptions);
  const page = usePagination(results);

  return (
    <Box>
      <Box className='flex flex-col gap-3'>
        <Box className='grid items-end gap-4 sm:grid-cols-2'>
          <ProductSelect
            label='Vetëm një produkt'
            description='Lëreni bosh për t’i parë të gjitha produktet.'
            placeholder='Të gjitha produktet'
            clearable
            value={productId}
            onChange={setProductId}
          />
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder='Kërko: projekti, personi, shënimi…'
            label='Kërko lëvizjen'
            className='w-full'
          />
        </Box>
        <FilterPills
          value={filter}
          onChange={setFilter}
          options={MOVEMENT_TYPE_FILTERS.map((f) => ({
            ...f,
            count: countOf(f.value),
          }))}
        />
      </Box>
      {/* Everything that moved, on the shared history timeline. */}
      <Box className='mt-5'>
        <LoadState
          loading={isLoading}
          error={isError ? STOCK_LOAD_ERRORS.activity : null}
          empty={
            results.length === 0 &&
            (movements.length === 0
              ? 'Ende nuk ka ndodhur asgjë në depo. Kur shtoni mall ose dikush merr material, shfaqet këtu.'
              : 'Asgjë nuk përputhet me kërkimin. Provoni një fjalë tjetër ose zgjidhni «Të gjitha».')
          }
          rows={5}
        >
          <MovementTimeline rows={page.pageItems} withProduct={!productId} />
          <DpPagination pagination={page} />
        </LoadState>
      </Box>
    </Box>
  );
};

export default StockMovementsTab;
