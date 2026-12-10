import { Box, Button } from '@mantine/core';
import { IconCalendarPlus, IconPlus } from '@tabler/icons-react';
import { useState } from 'react';
import { useProjectsOverview } from '@/api/queries';
import { DpPageHeader, LoadState } from '@/components/common';
import {
  AssignTaskModal,
  GivenTasks,
  MyTasks,
  TodayKpis,
  useTodayCounts,
  WaitingOnMe,
} from '@/components/dashboard';
import {
  EventFormModal,
  StockApprovals,
  TerreniToday,
  TodayWork,
  WaitBanners,
  WeekStrip,
} from '@/components/projects';
import { PROJECT_ACTIONS, PROJECT_LOAD_ERRORS } from '@/config';
import { LogisticsToday } from '@/components/logistics';
import { AwayTodayCard } from '@/features/employee-profile/components';
import FinanceSotCard from '@/features/finance/components/FinanceSotCard';
import {
  MyFazatCard,
  SotPhoneSwitch,
  type SotPhoneView,
} from '@/features/fazat/components';
import { TransportSotCards } from '@/features/transporti/components';
import { useIsLogistics, useTaskAccess } from '@/hooks';
import { formatWeekdayDate, pluralize } from '@/utils';

/** "E premte, 13 nëntor 2026": today, in words, with the year. */
const todayInWords = () => {
  const now = new Date();
  const day = `${formatWeekdayDate(now)} ${now.getFullYear()}`;
  return day.charAt(0).toUpperCase() + day.slice(1);
};

/**
 * "Sot": the page title with today's date and what the day holds (the
 * greeting is on Pasqyra), four numbers (what waits on me, late projects,
 * late tasks, projects being installed), what others wait on from me as a
 * banner, the tasks given to me (Rroni, Agoni, Besi), today's work beside
 * what we wait on from others, the tasks I gave (Edon, Vigan), and the
 * week. The one "today" page of the app: the company's numbers are on
 * "Pasqyra", the projects on "Projektet", the field on "Terreni".
 */
const TodayPage = () => {
  const { data: overview, isLoading, isError } = useProjectsOverview();
  const { canAssign } = useTaskAccess();
  const counts = useTodayCounts(overview);
  const [planning, setPlanning] = useState(false);
  const stockWaits = (overview?.waits ?? []).filter(
    (w) => w.source === 'STOCK_REQUEST',
  );
  const otherWaits = (overview?.waits ?? []).filter(
    (w) => w.source !== 'STOCK_REQUEST',
  );
  const [giving, setGiving] = useState(false);
  // Phone only: «Detyrat | Fazat e mia» shows one or the other.
  const [phone, setPhone] = useState<SotPhoneView>('detyrat');
  const tasksOnly = phone === 'detyrat' ? '' : 'max-sm:hidden';

  // "1 vendim pret nga ti, 1 projekt me vonesë, 2 projekte në terren".
  const holds = [
    counts.waiting > 0 &&
      pluralize(counts.waiting, 'vendim pret nga ti', 'vendime presin nga ti'),
    counts.lateProjects &&
      counts.lateProjects.count > 0 &&
      pluralize(
        counts.lateProjects.count,
        'projekt me vonesë',
        'projekte me vonesë',
      ),
    counts.installing &&
      counts.installing.count > 0 &&
      pluralize(
        counts.installing.count,
        'projekt në terren',
        'projekte në terren',
      ),
  ].filter(Boolean);

  return (
    <Box className='flex flex-col gap-5'>
      <DpPageHeader
        title='Sot'
        description={[todayInWords(), holds.join(', ')]
          .filter(Boolean)
          .join(' · ')}
        action={
          <>
            <Button
              variant='default'
              leftSection={<IconCalendarPlus size={18} aria-hidden />}
              onClick={() => setPlanning(true)}
            >
              {PROJECT_ACTIONS.addToPlan}
            </Button>
            {canAssign && (
              <Button
                className='max-sm:order-first'
                leftSection={<IconPlus size={18} aria-hidden />}
                onClick={() => setGiving(true)}
              >
                Jep detyrë
              </Button>
            )}
          </>
        }
      />
      <SotPhoneSwitch value={phone} onChange={setPhone} />
      <Box className={`contents ${tasksOnly}`}>
        <TodayKpis counts={counts} />
        <WaitingOnMe />
      </Box>
      {/* Fazat dhe përgjegjësit: my phases and my supplies, every project. */}
      <Box
        className={phone === 'fazat' ? 'contents' : 'contents max-sm:hidden'}
      >
        <MyFazatCard />
      </Box>
      <Box className={`contents ${tasksOnly}`}>
        {/* Financa v2: invoices to issue and contracts to add (flag on only). */}
        <FinanceSotCard />
        {/* Transporti: "Prano sot" for the receiver (flag on only). */}
        <TransportSotCards />
        {/* What we wait for from others (KEDS, a client…), as banners. */}
        <WaitBanners waits={otherWaits} />
        {/* The team's tasks from Edon/Vigan, on their own Sot. They load
          beside the overview, not after it. */}
        <MyTasks />
        <LoadState
          loading={isLoading}
          rows={4}
          error={isError ? PROJECT_LOAD_ERRORS.overview : null}
          empty={null}
        >
          {overview && (
            <Box className='grid items-start gap-5 xl:grid-cols-3'>
              <TodayWork
                items={overview.today}
                alerts={overview.alerts}
                projects={overview.projects}
                className='xl:col-span-2'
              />
              {/* Right: the stock's approvals and the field today. */}
              <Box className='flex flex-col gap-5'>
                {stockWaits.length > 0 && <StockApprovals waits={stockWaits} />}
                <TerreniToday projects={overview.projects} />
                {/* Profile phase 2: who is on leave today (flag on only). */}
                <AwayTodayCard />
              </Box>
            </Box>
          )}
        </LoadState>
        <GivenTasks />
        {overview && (
          <WeekStrip
            week={overview.week}
            onAddToPlan={() => setPlanning(true)}
          />
        )}
      </Box>
      <EventFormModal opened={planning} onClose={() => setPlanning(false)} />
      {canAssign && (
        <AssignTaskModal opened={giving} onClose={() => setGiving(false)} />
      )}
    </Box>
  );
};

/** Sot: everyone's day, or the stock manager's (tasks and stock only). */
const Today = () => (useIsLogistics() ? <LogisticsToday /> : <TodayPage />);

export default Today;
