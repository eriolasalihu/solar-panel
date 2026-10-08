import { Box, TextInput } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { useState } from 'react';
import { useStockMovements } from '@/api/queries';
import { Card, EmptyState, FilterPills } from '@/components/common';
import { MOVEMENT_TYPE_FILTERS, STOCK_LOAD_ERRORS } from '@/config';
import { stockMovementHeaders } from '@/config/tableHeaders';
import { useListFilter } from '@/hooks';
import type { IStockMovement } from '@/interfaces';
import ProductSelect from './ProductSelect';
import StockTable from './StockTable';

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

/** "Historiku": everything that came in or went out, newest first. */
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

  return (
    <Box>
      <Card padding='none' className='flex flex-col gap-4 p-4 sm:p-5'>
        <Box className='grid gap-4 sm:grid-cols-2'>
          <ProductSelect
            label='Vetëm një produkt'
            description='Lëreni bosh për t’i parë të gjitha produktet.'
            placeholder='Të gjitha produktet'
            clearable
            value={productId}
            onChange={setProductId}
          />
          <TextInput
            size='md'
            label='Kërko'
            description='Shkruani projektin, personin ose shënimin.'
            leftSection={<IconSearch size={20} aria-hidden />}
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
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
      </Card>
      <StockTable
        headers={stockMovementHeaders}
        data={results}
        getRowKey={(m) => m.id}
        loading={isLoading}
        minWidth={1150}
        emptyText={STOCK_LOAD_ERRORS.activity}
        empty={
          !isError && (
            <EmptyState>
              {movements.length === 0
                ? 'Ende nuk ka ndodhur asgjë në depo. Kur shtoni mall ose dikush merr material, shfaqet këtu.'
                : 'Asgjë nuk përputhet me kërkimin. Provoni një fjalë tjetër ose zgjidhni «Të gjitha».'}
            </EmptyState>
          )
        }
      />
    </Box>
  );
};

export default StockMovementsTab;
