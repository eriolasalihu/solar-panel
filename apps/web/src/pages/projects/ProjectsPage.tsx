import { Box, Tabs } from '@mantine/core';
import {
  IconAlertTriangle,
  IconBolt,
  IconBriefcase,
  IconClock,
} from '@tabler/icons-react';
import type { ComponentType } from 'react';
import { DpPageHeader } from '@/components/common';
import {
  ProjectIssuesTab,
  ProjectsBoardActions,
  ProjectsBoardTab,
  ProjectsHowTab,
} from '@/components/projects';
import { useProjectBoard, useProjectsTab } from '@/hooks';
import { ProjectStatus } from '@/interfaces';
import { formatKw } from '@/utils';
import type { ProjectsTab } from '@/interfaces';

const TAB_CONTENT: Record<ProjectsTab, ComponentType> = {
  board: ProjectsBoardTab,
  issues: ProjectIssuesTab,
  how: ProjectsHowTab,
};

const ProjectsPage = () => {
  const { tabs, tab, setTab } = useProjectsTab();

  const current = tabs.find((t) => t.value === tab);
  const board = useProjectBoard();

  // The board's few numbers under the title; late and waiting filter it.
  const all = board.columns.flatMap((c) => c.projects);
  // Counted with the other filters but not the status one, so turning
  // "me vonesë" on doesn't zero "në pritje".
  const count = (status: ProjectStatus) =>
    board.options.status.find((o) => o.value === status)?.count ?? 0;
  const late = count(ProjectStatus.LATE);
  const waiting = count(ProjectStatus.WAITING);
  const kw = all.reduce((sum, p) => sum + (p.capacityKw ?? 0), 0);
  const toggle = (status: ProjectStatus) =>
    board.setStatus(
      board.filters.status.includes(status)
        ? board.filters.status.filter((s) => s !== status)
        : [...board.filters.status, status],
    );
  const stats =
    tab === 'board' && !board.loading && board.total > 0
      ? [
          {
            icon: IconBriefcase,
            value: board.shown,
            label:
              board.shown === board.total
                ? 'projekte'
                : `nga ${board.total} projekte`,
          },
          {
            icon: IconAlertTriangle,
            value: late,
            label: 'me vonesë',
            tone: late > 0 ? ('danger' as const) : undefined,
            onClick: () => toggle(ProjectStatus.LATE),
          },
          {
            icon: IconClock,
            value: waiting,
            label: 'në pritje',
            tone: waiting > 0 ? ('warning' as const) : undefined,
            onClick: () => toggle(ProjectStatus.WAITING),
          },
          { icon: IconBolt, value: formatKw(kw), label: 'fuqi gjithsej' },
        ]
      : undefined;

  return (
    <Tabs
      value={tab}
      onChange={(value) => value && setTab(value as ProjectsTab)}
      keepMounted={false}
    >
      <Box className='-mx-4 -mt-4 mb-4 px-4 pt-4 lg:-mx-5 lg:-mt-6 lg:mb-5 lg:px-5 lg:pt-5'>
        <DpPageHeader
          title='Projektet'
          description={current?.intro}
          action={tab === 'board' ? <ProjectsBoardActions /> : undefined}
          stats={stats}
        />
        <Tabs.List mt='md'>
          {tabs.map(({ value, label, icon: TabIcon }) => (
            <Tabs.Tab
              key={value}
              value={value}
              leftSection={<TabIcon size={18} aria-hidden />}
            >
              {label}
            </Tabs.Tab>
          ))}
        </Tabs.List>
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
