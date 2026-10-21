import { useSearchParams } from 'react-router-dom';
import { STOCK_TABS } from '@/config';
import type { StockTab } from '@/interfaces';

const FIRST: StockTab = 'products';

/**
 * The open tab of the stock page, kept in `?tab=` so notification links
 * (e.g. '/stock?tab=requests') land on it. Unknown tabs (and the old
 * "Fillimi", "Ndihmë" and roles tabs) open the products.
 */
export function useStockTab() {
  const [params, setParams] = useSearchParams();
  const tab =
    STOCK_TABS.find((t) => t.value === params.get('tab'))?.value ?? FIRST;

  const setTab = (next: StockTab) =>
    setParams(next === FIRST ? {} : { tab: next }, { replace: true });

  return { tabs: STOCK_TABS, tab, setTab };
}
