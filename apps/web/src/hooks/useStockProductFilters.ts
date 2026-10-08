import { useMemo, useState } from 'react';
import type { IStockProduct, ListFilter, StockStatus } from '@/interfaces';
import { useListFilter } from './useListFilter';

const listOptions = {
  categoryOf: (p: IStockProduct) => p.category,
  fields: (p: IStockProduct) => [
    p.name,
    p.sku,
    p.supplier.name,
    p.warehouse?.name,
    p.location,
  ],
};

/** The products tab's filters: category pills, a status pick, a search. */
export function useStockProductFilters(products: IStockProduct[]) {
  const list = useListFilter(products, listOptions);
  const [status, setStatus] = useState<ListFilter<StockStatus>>('ALL');

  const results = useMemo(
    () =>
      status === 'ALL'
        ? list.results
        : list.results.filter((p) => p.status === status),
    [list.results, status],
  );

  return { ...list, status, setStatus, results };
}
