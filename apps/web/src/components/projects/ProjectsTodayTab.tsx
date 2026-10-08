import { Box } from '@mantine/core';
import { useState } from 'react';
import { useProjectsOverview } from '@/api/queries';
import { LoadState, Panel } from '@/components/common';
import { PROJECT_ACTIONS, PROJECT_LOAD_ERRORS } from '@/config';
import AssistantCard from './AssistantCard';
import EventFormModal from './EventFormModal';
import ProjectKpis from './ProjectKpis';
import ProjectsOverviewList from './ProjectsOverviewList';
import TodayGreeting from './TodayGreeting';
import TodayTimeline from './TodayTimeline';
import WaitsList from './WaitsList';
import WeekStrip from './WeekStrip';

/**
 * "Sot", Edon's home: the headline numbers, what needs attention, today's
 * plan, who we wait for, every project and the week ahead.
 */
const ProjectsTodayTab = () => {
  const { data: overview, isLoading, isError } = useProjectsOverview();
  const [planning, setPlanning] = useState(false);

  return (
    <Box className='flex flex-col gap-6'>
      <TodayGreeting />
      <LoadState
        loading={isLoading}
        rows={4}
        error={isError ? PROJECT_LOAD_ERRORS.overview : null}
        empty={null}
      >
        {overview && (
          <>
            <ProjectKpis kpis={overview.kpis} />
            <AssistantCard alerts={overview.alerts} />
            <Box className='grid gap-6 xl:grid-cols-2'>
              <TodayTimeline
                items={overview.today}
                onAddToPlan={() => setPlanning(true)}
              />
              <Panel title='Çka pres nga të tjerët'>
                <LoadState
                  empty={
                    overview.waits.length === 0 && 'Askush nuk po pritet tani.'
                  }
                >
                  <WaitsList waits={overview.waits} linked />
                </LoadState>
              </Panel>
            </Box>
            <Panel title='Të gjitha projektet'>
              <LoadState
                empty={
                  overview.projects.length === 0 &&
                  `Ende nuk ka projekte. Shtypni «${PROJECT_ACTIONS.newProject}» për të shtuar të parin.`
                }
              >
                <ProjectsOverviewList projects={overview.projects} />
              </LoadState>
            </Panel>
            <WeekStrip week={overview.week} />
          </>
        )}
      </LoadState>
      <EventFormModal opened={planning} onClose={() => setPlanning(false)} />
    </Box>
  );
};

export default ProjectsTodayTab;
