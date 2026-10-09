import { Box, Button, Tabs } from '@mantine/core';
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

const ProjectsPage = () => {
  const { tabs, tab, setTab } = useProjectsTab();
  const [creating, setCreating] = useState(false);

  const current = tabs.find((t) => t.value === tab);

  return (
    <>
      <Tabs
        value={tab}
        onChange={(value) => value && setTab(value as ProjectsTab)}
        keepMounted={false}
        classNames={{
          list: '!flex-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          tab: 'min-h-[44px] whitespace-nowrap px-3 text-sm font-medium text-secondary data-[active=true]:text-primary-fg',
        }}
      >
        <Box className='-mx-4 -mt-4 mb-4 px-4 pt-4 lg:-mx-5 lg:-mt-6 lg:mb-5 lg:px-5 lg:pt-5'>
          <DpPageHeader
            title='Projektet'
            description={current?.intro}
            action={
              <Button
                size='sm'
                leftSection={<IconPlus size={16} aria-hidden />}
                onClick={() => setCreating(true)}
              >
                {PROJECT_ACTIONS.newProject}
              </Button>
            }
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

      <ProjectFormModal opened={creating} onClose={() => setCreating(false)} />
    </>
  );
};

export default ProjectsPage;
