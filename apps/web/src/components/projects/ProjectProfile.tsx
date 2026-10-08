import { Box } from '@mantine/core';
import { Panel } from '@/components/common';
import { ProjectFieldSection } from '@/components/terreni';
import { useProjectActions } from '@/hooks';
import AlertList from './AlertList';
import ChecklistSection from './ChecklistSection';
import NextStepCard from './NextStepCard';
import ProfileActionBar from './ProfileActionBar';
import ProjectDetailsSection from './ProjectDetailsSection';
import ProjectDocumentsSection from './ProjectDocumentsSection';
import ProjectHeader from './ProjectHeader';
import ProjectHistorySection from './ProjectHistorySection';
import ProjectIssuesSection from './ProjectIssuesSection';
import ProjectMaterialSection from './ProjectMaterialSection';
import ProjectPaymentsSection from './ProjectPaymentsSection';
import ProjectPlanSection from './ProjectPlanSection';
import ProjectReportsSection from './ProjectReportsSection';
import ProjectWaitsSection from './ProjectWaitsSection';
import StageStepper from './StageStepper';

/**
 * A project's profile: header, the 9 stages, the next step, then the
 * sections (one column on a phone, two on a wide screen) in the order
 * they are used most. A phone keeps two actions at the bottom.
 */
const ProjectProfile = () => {
  const { project } = useProjectActions();
  return (
    <Box className='flex flex-col gap-6 pb-28 md:pb-0'>
      <ProjectHeader />
      <StageStepper stage={project.stage} />
      <NextStepCard />
      <Box className='grid gap-6 xl:grid-cols-2'>
        <Box className='flex min-w-0 flex-col gap-6'>
          <ChecklistSection />
          {project.alerts.length > 0 && (
            <Panel title='Kujdes'>
              <AlertList alerts={project.alerts} />
            </Panel>
          )}
          <ProjectDetailsSection />
          <ProjectMaterialSection />
          <ProjectPlanSection />
        </Box>
        <Box className='flex min-w-0 flex-col gap-6'>
          <ProjectFieldSection projectId={project.id} />
          <ProjectReportsSection />
          <ProjectDocumentsSection />
          <ProjectIssuesSection />
          <ProjectWaitsSection />
          <ProjectPaymentsSection />
          <ProjectHistorySection />
        </Box>
      </Box>
      <ProfileActionBar />
    </Box>
  );
};

export default ProjectProfile;
