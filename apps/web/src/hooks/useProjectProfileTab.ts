import { useSearchParams } from 'react-router-dom';
import { PROJECT_PROFILE_TABS } from '@/config';
import type { ProjectProfileTab } from '@/interfaces';

/**
 * The open tab of a project's profile, kept in `?tab=` so a link (or a
 * reload) lands on it. Unknown tabs fall back to "Puna".
 */
export function useProjectProfileTab() {
  const [params, setParams] = useSearchParams();
  const tab =
    PROJECT_PROFILE_TABS.find((t) => t.value === params.get('tab'))?.value ??
    'work';

  const setTab = (next: ProjectProfileTab) =>
    setParams(next === 'work' ? {} : { tab: next }, { replace: true });

  return { tabs: PROJECT_PROFILE_TABS, tab, setTab };
}
