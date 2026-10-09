import { Box } from '@mantine/core';
import { useState } from 'react';
import { useProjectsOverview } from '@/api/queries';
import { IconBriefcaseOff, IconMoodCheck } from '@tabler/icons-react';
import { EmptyState, LoadState, Panel } from '@/components/common';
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
 * "Sot", Edon's home: a one-line greeting, the four KPI tiles, "Kujdes
 * sot", then today's plan beside who we wait for (stacked on narrower
 * screens), every project and the week ahead. Compact Panels on a 16px
 * rhythm, like the stock overview.
 */
const ProjectsTodayTab = () => {
  const { data: overview, isLoading, isError } = useProjectsOverview();
  const [planning, setPlanning] = useState(false);

  return (
    <Box className='flex flex-col gap-4'>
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
            <Box className='grid items-start gap-4 xl:grid-cols-2'>
              <TodayTimeline
                items={overview.today}
                onAddToPlan={() => setPlanning(true)}
              />
              <Panel title='Çka pres nga të tjerët' compact>
                <LoadState
                  empty={
                    overview.waits.length === 0 && (
                      <EmptyState icon={IconMoodCheck} compact>
                        Askush nuk po pritet tani.
                      </EmptyState>
                    )
                  }
                >
                  <WaitsList waits={overview.waits} linked />
                </LoadState>
              </Panel>
            </Box>
            <Panel title='Të gjitha projektet' compact>
              <LoadState
                empty={
                  overview.projects.length === 0 && (
                    <EmptyState icon={IconBriefcaseOff} compact>
                      {`Ende nuk ka projekte. Shtypni «${PROJECT_ACTIONS.newProject}» për të shtuar të parin.`}
                    </EmptyState>
                  )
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
