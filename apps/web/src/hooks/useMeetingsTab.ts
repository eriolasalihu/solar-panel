import { useSearchParams } from 'react-router-dom';
import { MEETINGS_TABS, type MeetingsTab } from '@/config';

/**
 * The open tab of "Takimet", kept in `?tab=` so a shared link lands on it.
 * The calendar is the default; unknown tabs fall back to it.
 */
export function useMeetingsTab() {
  const [params, setParams] = useSearchParams();
  const tab =
    MEETINGS_TABS.find((t) => t.value === params.get('tab'))?.value ??
    'calendar';

  const setTab = (next: MeetingsTab) =>
    setParams(next === 'calendar' ? {} : { tab: next }, { replace: true });

  return { tabs: MEETINGS_TABS, tab, setTab };
}
