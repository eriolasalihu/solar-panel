import { Box } from '@mantine/core';
import { useStockMovements } from '@/api/queries';
import { FilterPills, LoadState, SearchInput } from '@/components/common';
import { MOVEMENT_TYPE_FILTERS, STOCK_LOAD_ERRORS } from '@/config';
import { useInfiniteList, useListFilter } from '@/hooks';
import type { IStockMovement } from '@/interfaces';
import { MovementTimeline } from '@/components/stock';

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

/**
 * "Historiku": everything that came in or went out, newest first, as a
 * timeline that loads more as you scroll. The type pills and one search
 * (product, code, project, person, note) filter it.
 */
const StockMovementsTab = () => {
  const { data: movements = [], isLoading, isError } = useStockMovements({});
  const { filter, setFilter, search, setSearch, results, countOf } =
    useListFilter(movements, listOptions);
  const { shown, hasMore, endRef } = useInfiniteList(
    results,
    `${filter}|${search}`,
  );

  return (
    <Box>
      <Box className='flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between'>
        <FilterPills
          value={filter}
          onChange={setFilter}
          options={MOVEMENT_TYPE_FILTERS.map((f) => ({
            ...f,
            count: countOf(f.value),
          }))}
        />
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder='Kërko: produkti, projekti, personi…'
          label='Kërko lëvizjen'
          className='w-full lg:max-w-[360px]'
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
          <MovementTimeline rows={shown} withProduct />
          {hasMore && <Box ref={endRef} aria-hidden className='h-px' />}
        </LoadState>
      </Box>
    </Box>
  );
};

export default StockMovementsTab;
