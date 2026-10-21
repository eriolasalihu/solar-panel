import { useSearchParams } from 'react-router-dom';
import { PROJECTS_TABS } from '@/config';
import type { ProjectsTab } from '@/interfaces';

/**
 * The open tab of the projects page, kept in `?tab=` so links (the KPI
 * tiles, notifications) land on it. Unknown tabs fall back to the board.
 * Switching tabs drops the board's filters.
 */
export function useProjectsTab() {
  const [params, setParams] = useSearchParams();
  const tab =
    PROJECTS_TABS.find((t) => t.value === params.get('tab'))?.value ?? 'board';

  const setTab = (next: ProjectsTab) =>
    setParams(next === 'board' ? {} : { tab: next }, { replace: true });

  return { tabs: PROJECTS_TABS, tab, setTab };
}
