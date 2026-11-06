import { useMemo, useState } from 'react';
import type { IStockProduct, ListFilter, StockStatus } from '@/interfaces';
import { useListFilter } from './useListFilter';

const listOptions = {
  categoryOf: (p: IStockProduct) => p.category,
  fields: (p: IStockProduct) => [
    p.name,
    p.sku,
    ...p.suppliers.map((s) => s.supplier.name),
    p.warehouse?.name,
    p.location,
  ],
};

/**
 * The products tab's filters: category pills, a status pick, a supplier
 * pick (any of a product's suppliers) and a search (suppliers included).
 */
export function useStockProductFilters(products: IStockProduct[]) {
  const list = useListFilter(products, listOptions);
  const [status, setStatus] = useState<ListFilter<StockStatus>>('ALL');
  const [supplierId, setSupplierId] = useState<number | null>(null);

  // Every supplier that sells something in the list, by name.
  const suppliers = useMemo(() => {
    const byId = new Map<number, string>();
    for (const p of products) {
      for (const s of p.suppliers) byId.set(s.supplier.id, s.supplier.name);
    }
    return [...byId]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products]);

  const results = useMemo(
    () =>
      list.results.filter(
        (p) =>
          (status === 'ALL' || p.status === status) &&
          (supplierId === null ||
            p.suppliers.some((s) => s.supplier.id === supplierId)),
      ),
    [list.results, status, supplierId],
  );

  return {
    ...list,
    status,
    setStatus,
    supplierId,
    setSupplierId,
    suppliers,
    results,
  };
}
