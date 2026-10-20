import { Box } from '@mantine/core';
import { useState } from 'react';
import { useProjectsOverview } from '@/api/queries';
import { DpPageHeader, LoadState } from '@/components/common';
import { GivenTasks, MyTasks, WaitingOnMe } from '@/components/dashboard';
import {
  EventFormModal,
  ProjectKpis,
  TodayWork,
  WaitingOn,
  WeekStrip,
} from '@/components/projects';
import { PROJECT_LOAD_ERRORS } from '@/config';
import { LogisticsToday } from '@/components/logistics';
import { useIsLogistics } from '@/hooks';
import { formatLongDate } from '@/utils';

/**
 * "Sot": the page title with today's date (the greeting is on Pasqyra),
 * the tasks given to me (Rroni, Agoni, Besi), the four numbers, the tasks
 * I gave (Edon, Vigan), what others wait on from me,
 * today's work beside what we wait on from others, and the week. The one
 * "today" page of the app: the company's numbers are on "Pasqyra", the
 * projects on "Projektet", the field on "Terreni".
 */
const TodayPage = () => {
  const { data: overview, isLoading, isError } = useProjectsOverview();
  const [planning, setPlanning] = useState(false);

  return (
    <Box className='flex flex-col gap-4'>
      <DpPageHeader
        title='Sot'
        description={`${formatLongDate(new Date()).replace(/^./, (c) => c.toUpperCase())} · puna e sotme, çka presin të tjerët nga ju dhe java.`}
      />
      <LoadState
        loading={isLoading}
        rows={4}
        error={isError ? PROJECT_LOAD_ERRORS.overview : null}
        empty={null}
      >
        {overview && (
          <>
            {/* The team's tasks from Edon/Vigan first, on their own Sot. */}
            <MyTasks />
            <ProjectKpis kpis={overview.kpis} />
            <GivenTasks />
            <WaitingOnMe />
            <Box className='grid gap-4 xl:grid-cols-2'>
              <TodayWork items={overview.today} alerts={overview.alerts} />
              <WaitingOn waits={overview.waits} />
            </Box>
            <WeekStrip
              week={overview.week}
              onAddToPlan={() => setPlanning(true)}
            />
          </>
        )}
      </LoadState>
      <EventFormModal opened={planning} onClose={() => setPlanning(false)} />
    </Box>
  );
};

/** Sot: everyone's day, or the stock manager's (tasks and stock only). */
const Today = () => (useIsLogistics() ? <LogisticsToday /> : <TodayPage />);

export default Today;
