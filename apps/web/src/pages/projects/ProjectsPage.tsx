import { Box, Tabs } from '@mantine/core';
import {
  IconAlertTriangle,
  IconBolt,
  IconBriefcase,
  IconCheck,
} from '@tabler/icons-react';
import type { ComponentType } from 'react';
import { useAllProjectIssues } from '@/api/queries';
import {
  DpPageHeader,
  HeaderStats,
  type HeaderStat,
} from '@/components/common';
import {
  ProjectIssuesTab,
  ProjectsBoardActions,
  ProjectsBoardTab,
  ProjectsHowTab,
  ProjectsViewControls,
} from '@/components/projects';
import { useProjectBoard, useProjectsTab } from '@/hooks';
import { IssueStatus, ProjectStatus } from '@/interfaces';
import { formatKw } from '@/utils';
import type { ProjectsTab } from '@/interfaces';

const TAB_CONTENT: Record<ProjectsTab, ComponentType> = {
  board: ProjectsBoardTab,
  issues: ProjectIssuesTab,
  how: ProjectsHowTab,
};

const ProjectsPage = () => {
  const { tabs, tab, setTab } = useProjectsTab();

  const board = useProjectBoard();
  // How many problems are open: the small number on the "Problemet" tab
  // (the same list the tab itself shows).
  const openIssues = useAllProjectIssues(IssueStatus.OPEN).data?.length ?? 0;

  // The board's few numbers under the title; "me vonesë" and "përfunduar"
  // filter it.
  const all = board.columns.flatMap((c) => c.projects);
  // Counted with the other filters but not the status one, so turning
  // a status on doesn't zero it.
  const countOf = (status: ProjectStatus) =>
    board.options.status.find((o) => o.value === status)?.count ?? 0;
  const late = countOf(ProjectStatus.LATE);
  const done = countOf(ProjectStatus.DONE);
  const kw = all.reduce((sum, p) => sum + (p.capacityKw ?? 0), 0);
  const toggle = (status: ProjectStatus) =>
    board.setStatus(
      board.filters.status.includes(status)
        ? board.filters.status.filter((s) => s !== status)
        : [...board.filters.status, status],
    );
  const onBoard = tab === 'board' && !board.loading && board.total > 0;
  const stats: HeaderStat[] | undefined = onBoard
    ? [
        {
          icon: IconBriefcase,
          value: board.shown,
          label:
            board.shown === board.total
              ? 'projekte'
              : `nga ${board.total} projekte`,
          tone: 'primary',
        },
        {
          icon: IconAlertTriangle,
          value: late,
          label: 'me vonesë',
          tone: late > 0 ? 'danger' : 'neutral',
          alarm: late > 0,
          pressed: board.filters.status.includes(ProjectStatus.LATE),
          onClick: () => toggle(ProjectStatus.LATE),
        },
        {
          icon: IconBolt,
          value: formatKw(kw),
          label: 'fuqi gjithsej',
          tone: 'accent',
        },
        {
          icon: IconCheck,
          value: done,
          label: 'përfunduar',
          tone: 'success',
          pressed: board.filters.status.includes(ProjectStatus.DONE),
          // Nothing finished yet: nothing to filter by.
          onClick:
            done > 0 || board.filters.status.includes(ProjectStatus.DONE)
              ? () => toggle(ProjectStatus.DONE)
              : undefined,
        },
      ]
    : undefined;

  return (
    <Tabs
      value={tab}
      onChange={(value) => value && setTab(value as ProjectsTab)}
      keepMounted={false}
      // On a phone the three tabs share the width with no icons, so they
      // fit without scrolling; the open problems' number stays.
      classNames={{
        list: 'max-sm:w-full',
        tab: 'max-sm:flex-1 max-sm:px-2',
        tabSection: 'max-sm:data-[position=left]:hidden',
      }}
    >
      <Box className='-mx-4 -mt-4 mb-4 px-4 pt-4 lg:-mx-5 lg:-mt-6 lg:mb-5 lg:px-5 lg:pt-5'>
        <DpPageHeader
          title='Projektet'
          // A phone says the numbers in one line; wider screens get tiles.
          description={
            onBoard
              ? `${board.shown} projekte · ${late} me vonesë · ${formatKw(kw)}`
              : undefined
          }
          descriptionClassName='sm:hidden'
          action={tab === 'board' ? <ProjectsBoardActions /> : undefined}
        />
        {stats && <HeaderStats stats={stats} className='mt-4 max-sm:hidden' />}
        <Box className='mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3'>
          <Tabs.List>
            {tabs.map(({ value, label, icon: TabIcon }) => (
              <Tabs.Tab
                key={value}
                value={value}
                leftSection={<TabIcon size={18} aria-hidden />}
                rightSection={
                  value === 'issues' && openIssues > 0 ? (
                    <span
                      aria-label={`${openIssues} të hapura`}
                      className='flex h-5 min-w-5 items-center justify-center rounded-full bg-danger-soft px-1.5 text-[11px] font-bold tabular-nums leading-none text-danger-fg'
                    >
                      {openIssues}
                    </span>
                  ) : undefined
                }
              >
                {label}
              </Tabs.Tab>
            ))}
          </Tabs.List>
          {tab === 'board' && <ProjectsViewControls />}
        </Box>
      </Box>
      {tabs.map(({ value }) => {
        const Content = TAB_CONTENT[value];
        return (
          <Tabs.Panel key={value} value={value} className='tab-fade-in'>
            <Content />
          </Tabs.Panel>
        );
      })}
    </Tabs>
  );
};

export default ProjectsPage;
