import { Button, Tabs } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useState, type ComponentType } from 'react';
import { DpPageHeader } from '@/components/common';
import {
  ProjectFormModal,
  ProjectIssuesTab,
  ProjectsBoardTab,
  ProjectsHowTab,
  ProjectsTodayTab,
} from '@/components/projects';
import { PROJECT_ACTIONS } from '@/config';
import { useProjectsTab } from '@/hooks';
import type { ProjectsTab } from '@/interfaces';

const TAB_CONTENT: Record<ProjectsTab, ComponentType> = {
  today: ProjectsTodayTab,
  board: ProjectsBoardTab,
  issues: ProjectIssuesTab,
  how: ProjectsHowTab,
};

// The projects workspace. The tab bar sticks under the header so it stays
// reachable on a phone; each tab loads its own data when opened.
const ProjectsPage = () => {
  const { tabs, tab, setTab } = useProjectsTab();
  const [creating, setCreating] = useState(false);

  return (
    <>
      <DpPageHeader
        title='Projektet'
        description='Çdo projekt, nga kërkesa deri te garancia.'
        action={
          <Button
            size='lg'
            leftSection={<IconPlus size={22} aria-hidden />}
            onClick={() => setCreating(true)}
          >
            {PROJECT_ACTIONS.newProject}
          </Button>
        }
      />

      <Tabs
        mt='lg'
        value={tab}
        onChange={(value) => value && setTab(value as ProjectsTab)}
        keepMounted={false}
        classNames={{
          list: 'sticky top-[var(--app-shell-header-height)] z-20 -mx-4 !flex-nowrap bg-canvas px-4 lg:mx-0 lg:px-0',
          tab: 'min-h-[52px] flex-1 whitespace-nowrap px-2 text-base font-semibold sm:flex-none sm:px-4',
        }}
      >
        <Tabs.List>
          {tabs.map(({ value, label, icon: TabIcon }) => (
            <Tabs.Tab
              key={value}
              value={value}
              leftSection={
                <TabIcon size={22} className='hidden sm:block' aria-hidden />
              }
            >
              {label}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        {tabs.map(({ value }) => {
          const Content = TAB_CONTENT[value];
          return (
            <Tabs.Panel key={value} value={value} pt='lg'>
              <Content />
            </Tabs.Panel>
          );
        })}
      </Tabs>

      <ProjectFormModal opened={creating} onClose={() => setCreating(false)} />
    </>
  );
};

export default ProjectsPage;
