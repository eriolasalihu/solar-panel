import { Badge, Box, Tabs } from '@mantine/core';
import type { ComponentType } from 'react';
import { Panel } from '@/components/common';
import { ProjectFieldSection } from '@/components/terreni';
import { useProjectActions, useProjectProfileTab } from '@/hooks';
import { IssueStatus, type ProjectProfileTab } from '@/interfaces';
import AlertList from './AlertList';
import ChecklistSection from './ChecklistSection';
import NextStepCard from './NextStepCard';
import ProfileActionBar from './ProfileActionBar';
import ProjectDetailsSection from './ProjectDetailsSection';
import ProjectDocumentsSection from './ProjectDocumentsSection';
import ProjectFigures from './ProjectFigures';
import ProjectHeader from './ProjectHeader';
import ProjectHistorySection from './ProjectHistorySection';
import ProjectIssuesSection from './ProjectIssuesSection';
import ProjectMaterialSection from './ProjectMaterialSection';
import ProjectPaymentsSection from './ProjectPaymentsSection';
import ProjectPlanSection from './ProjectPlanSection';
import ProjectReportsSection from './ProjectReportsSection';
import ProjectWaitsSection from './ProjectWaitsSection';
import StageStepper from './StageStepper';

/** The field section takes the id; the provider has the project. */
const FieldTab = () => {
  const { project } = useProjectActions();
  return (
    <>
      <ProjectFieldSection projectId={project.id} />
      <ProjectReportsSection />
    </>
  );
};

const TAB_CONTENT: Record<ProjectProfileTab, ComponentType> = {
  work: () => (
    <>
      <ChecklistSection />
      <ProjectPlanSection />
    </>
  ),
  field: FieldTab,
  material: ProjectMaterialSection,
  documents: ProjectDocumentsSection,
  money: ProjectPaymentsSection,
  issues: () => (
    <>
      <ProjectIssuesSection />
      <ProjectWaitsSection />
    </>
  ),
  history: ProjectHistorySection,
};

/**
 * A project's profile. A band on top: "← Projektet", the title with
 * its status and "…", the code/client/place line, five number tiles, the
 * 9 stages and the tabs (Puna, Terreni, Materiali, Dokumentet, Paratë,
 * Problemet, Historiku; the open one in `?tab=`). Under it the open tab
 * on the left and a sticky side column on the right: the next step, the
 * warnings and the project's details. On a phone it is one column with
 * the side column first, so the next step is in view, and the two most
 * used actions stay at the bottom.
 */
const ProjectProfile = () => {
  const { project } = useProjectActions();
  const { tabs, tab, setTab } = useProjectProfileTab();
  const openIssues = project.issues.filter(
    (i) => i.status === IssueStatus.OPEN,
  ).length;

  return (
    <Box className='pb-28 md:pb-0'>
      <Tabs
        value={tab}
        onChange={(value) => value && setTab(value as ProjectProfileTab)}
        // Only the open tab mounts, so each tab loads its data when opened.
        keepMounted={false}
        classNames={{
          list: '!flex-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          tab: 'min-h-[44px] whitespace-nowrap px-3 text-sm font-medium text-secondary data-[active=true]:text-primary-fg',
        }}
      >
        <Box className='-mx-4 -mt-4 mb-4 px-4 pt-4 lg:-mx-5 lg:-mt-6 lg:mb-5 lg:px-5 lg:pt-5'>
          <ProjectHeader />
          <Box mt='md'>
            <ProjectFigures />
          </Box>
          <Box mt='md'>
            <StageStepper stage={project.stage} />
          </Box>
          <Tabs.List mt='sm'>
            {tabs.map(({ value, label, icon: TabIcon }) => (
              <Tabs.Tab
                key={value}
                value={value}
                leftSection={<TabIcon size={16} aria-hidden />}
                rightSection={
                  value === 'issues' && openIssues > 0 ? (
                    <Badge
                      size='sm'
                      variant='light'
                      color='danger'
                      circle
                      aria-label={`${openIssues} të hapura`}
                    >
                      {openIssues}
                    </Badge>
                  ) : undefined
                }
              >
                {label}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Box>

        <Box className='grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]'>
          {/* First in the DOM so a phone shows the next step before the
              tab; on a wide screen it moves to the right column. A side
              column taller than the screen scrolls on its own (the -m/p
              keep the cards' rings from being clipped). */}
          <Box
            component='aside'
            aria-label='Hapi i radhës dhe të dhënat'
            className='flex min-w-0 flex-col gap-4 [&>*]:shrink-0 lg:sticky lg:top-20 lg:col-start-2 lg:row-start-1 lg:-m-1 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:p-1 lg:[scrollbar-width:thin]'
          >
            <NextStepCard />
            {project.alerts.length > 0 && (
              <Panel title={`Kujdes (${project.alerts.length})`} compact>
                <AlertList alerts={project.alerts} compact />
              </Panel>
            )}
            <ProjectDetailsSection />
          </Box>

          <Box className='min-w-0 lg:col-start-1 lg:row-start-1'>
            {tabs.map(({ value }) => {
              const Content = TAB_CONTENT[value];
              return (
                <Tabs.Panel key={value} value={value}>
                  <Box className='flex flex-col gap-4'>
                    <Content />
                  </Box>
                </Tabs.Panel>
              );
            })}
          </Box>
        </Box>
      </Tabs>
      <ProfileActionBar />
    </Box>
  );
};

export default ProjectProfile;
