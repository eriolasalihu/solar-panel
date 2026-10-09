import { useSearchParams } from 'react-router-dom';
import { REPORT_TABS, type ReportTab } from '@/config';

/**
 * The open tab of the report, kept in `?tab=` so the overview's "Shiko"
 * links and shared links land on it. Unknown tabs fall back to the overview.
 */
export function useReportTab() {
  const [params, setParams] = useSearchParams();
  const tab =
    REPORT_TABS.find((t) => t.value === params.get('tab'))?.value ?? 'overview';

  const setTab = (next: ReportTab) =>
    setParams(next === 'overview' ? {} : { tab: next }, { replace: true });

  return { tabs: REPORT_TABS, tab, setTab };
}
