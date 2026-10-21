import { useState } from 'react';
import { isEnough } from '@/config';
import type {
  IStockProduct,
  IStockRequest,
  StockRequestQueue,
} from '@/interfaces';

type Totals = Map<number, { quantity: number; count: number }>;

/**
 * The ticks on the request queue. Picks belong to one list: switching
 * lists (or a pick that is gone after a save) drops them. Approving takes
 * from what is free, so on 'pending' a row can be ticked only while the
 * free stock covers it plus the other picks of the same product; "all"
 * ticks the ones that fit, oldest first (they get the stock first).
 * `totals`: products asked for in several rows, with their sum, so it's
 * clear whether the stock covers all of them before approving one.
 */
export function useRequestSelection(
  shown: IStockRequest[],
  productById: Map<number, IStockProduct> | undefined,
  queue: StockRequestQueue,
) {
  const [picked, setPicked] = useState<{
    queue: StockRequestQueue;
    ids: number[];
  }>({ queue, ids: [] });
  const freeOf = (productId: number) => productById?.get(productId)?.free;

  const ids = (picked.queue === queue ? picked.ids : []).filter((id) =>
    shown.some((r) => r.id === id),
  );
  const selected = shown.filter((r) => ids.includes(r.id));
  const setIds = (next: number[]) => setPicked({ queue, ids: next });
  const toggle = (id: number, on: boolean) =>
    setIds(on ? [...ids, id] : ids.filter((x) => x !== id));
  const clear = () => setIds([]);

  const pickedOf = (productId: number, exceptId: number) =>
    selected
      .filter((r) => r.product.id === productId && r.id !== exceptId)
      .reduce((n, r) => n + r.quantity, 0);
  /** The free stock covers this row on its own. */
  const enoughAlone = (r: IStockRequest) =>
    isEnough(freeOf(r.product.id), r.quantity);
  const selectable = (r: IStockRequest) =>
    queue === 'approved' ||
    isEnough(freeOf(r.product.id), r.quantity + pickedOf(r.product.id, r.id));

  const selectAll = () => {
    const next: number[] = [];
    const used = new Map<number, number>();
    for (const r of shown) {
      const taken = used.get(r.product.id) ?? 0;
      if (
        queue === 'pending' &&
        !isEnough(freeOf(r.product.id), taken + r.quantity)
      ) {
        continue;
      }
      used.set(r.product.id, taken + r.quantity);
      next.push(r.id);
    }
    setIds(next);
  };
  const allPicked =
    ids.length > 0 && shown.filter(selectable).every((r) => ids.includes(r.id));

  const totals: Totals = new Map();
  for (const r of shown) {
    const t = totals.get(r.product.id) ?? { quantity: 0, count: 0 };
    totals.set(r.product.id, {
      quantity: t.quantity + r.quantity,
      count: t.count + 1,
    });
  }
  for (const [id, t] of totals) if (t.count < 2) totals.delete(id);

  return {
    ids,
    selected,
    toggle,
    clear,
    selectAll,
    allPicked,
    enoughAlone,
    selectable,
    totals,
  };
}
