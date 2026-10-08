import { useSearchParams } from 'react-router-dom';
import { STOCK_TABS } from '@/config';
import type { StockTab } from '@/interfaces';

/**
 * The open tab of the stock page, kept in `?tab=` so notification links
 * (e.g. '/stock?tab=requests') land on it. Unknown or not-allowed tabs fall
 * back to the overview.
 */
export function useStockTab(isAdmin: boolean) {
  const [params, setParams] = useSearchParams();
  const tabs = STOCK_TABS.filter((t) => !t.admin || isAdmin);
  const tab =
    tabs.find((t) => t.value === params.get('tab'))?.value ?? 'overview';

  const setTab = (next: StockTab) =>
    setParams(next === 'overview' ? {} : { tab: next }, { replace: true });

  return { tabs, tab, setTab };
}
