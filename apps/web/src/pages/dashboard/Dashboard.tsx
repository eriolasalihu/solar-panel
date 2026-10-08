import { Box } from '@mantine/core';
import { useNavigate } from 'react-router-dom';
import {
  ClientPipelineList,
  DashboardSection,
  DealsByPhaseCard,
  LongestWaitsList,
  NetworkSection,
  OverviewKpis,
  RecentMeetingsList,
} from '@/components/dashboard';
import { Callout, Card } from '@/components/common';
import { SolarHero } from '@/components/solar3d';
import { TaskList } from '@/components/work';
import { projectPath, ROUTE_PATHS } from '@/routes/paths';
import { useAuthStore } from '@/stores';
import { firstName, greeting } from '@/utils';
import { useDashboardData } from '@/hooks';

const Dashboard = () => {
  const user = useAuthStore((s) => s.user);
  const { deals, work, network, status } = useDashboardData();
  const navigate = useNavigate();

  // Prefer the linked person's name ("Edon") over the login's.
  const displayName = user?.employee?.fullName ?? user?.fullName;

  return (
    <Box className='flex flex-col gap-6'>
      <SolarHero
        greeting={greeting()}
        firstName={displayName && firstName(displayName)}
        partners={network.partners.length}
        suppliers={network.suppliers.length}
        loading={status.networkLoading}
      />

      {status.anyError && (
        <Callout
          tone='danger'
          role='alert'
          title='Disa të dhëna nuk u ngarkuan'
        >
          Sigurohuni që backend-i është në punë (npm run dev:api në rrënjën e
          projektit) dhe rifreskoni.
        </Callout>
      )}

      <OverviewKpis
        activeDeals={deals.open.length}
        wonDeals={deals.wonCount}
        pipelineValue={deals.pipelineValue}
        unvaluedDeals={deals.unvaluedCount}
        openTasks={work.openTaskCount}
        overdueTasks={work.overdueCount}
        waitingItems={work.waitCount}
        longestWaitDays={work.longestWaitDays}
        loading={{
          deals: status.dealsLoading,
          tasks: status.tasksLoading,
          waiting: status.waitingLoading,
        }}
      />

      <Box className='grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]'>
        <Box className='flex min-w-0 flex-col gap-6'>
          <DashboardSection
            title='Projektet me klientë'
            viewAllTo={ROUTE_PATHS.PROJECTS}
          >
            <ClientPipelineList
              deals={deals.client}
              onOpen={(id) => void navigate(projectPath(id))}
            />
          </DashboardSection>
          <DashboardSection title='Detyrat e hapura'>
            <Card padding='none' className='px-4 py-2'>
              <TaskList
                tasks={work.tasksShown}
                showDeal
                emptyText='Nuk ka detyra të hapura. Shtoni një këtu ose nga një takim.'
              />
            </Card>
          </DashboardSection>
        </Box>

        <Box className='flex min-w-0 flex-col gap-6'>
          <DashboardSection
            title='Pritjet më të gjata'
            viewAllTo={ROUTE_PATHS.WAITING}
          >
            <LongestWaitsList waits={work.waitsShown} />
          </DashboardSection>
          <DashboardSection
            title='Projektet sipas fazës'
            viewAllTo={ROUTE_PATHS.PROCESS}
          >
            <DealsByPhaseCard phases={deals.byPhase} />
          </DashboardSection>
          <DashboardSection
            title='Takimet e fundit'
            viewAllTo={ROUTE_PATHS.MEETINGS}
          >
            <RecentMeetingsList meetings={work.recentMeetings} />
          </DashboardSection>
        </Box>
      </Box>

      <NetworkSection
        partners={network.partners}
        suppliers={network.suppliers}
        deals={deals.all}
        countries={network.countries}
        contactCount={network.contactCount}
        partnersWithContactCount={network.partnersWithContactCount}
        activeDeals={deals.open.length}
        valuedDeals={deals.open.length - deals.unvaluedCount}
        ownedDeals={deals.ownedCount}
        loading={status.networkLoading}
      />
    </Box>
  );
};

export default Dashboard;
