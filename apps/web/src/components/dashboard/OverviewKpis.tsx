import { Box } from '@mantine/core';
import {
  IconBriefcase,
  IconChecklist,
  IconClock,
  IconTrendingUp,
} from '@tabler/icons-react';
import { StatCard } from '@/components/common';
import { formatEur, pluralize } from '@/utils';

type OverviewKpisProps = {
  activeDeals: number;
  wonDeals: number;
  pipelineValue: number;
  unvaluedDeals: number;
  openTasks: number;
  overdueTasks: number;
  waitingItems: number;
  longestWaitDays: number | null;
  loading: { deals: boolean; tasks: boolean; waiting: boolean };
};

/** "–" while loading, so a 0 is never shown before the real number. */
const orDash = (loading: boolean, value: string | number) =>
  loading ? '–' : value;

// The four headline numbers at the top of the Overview.
const OverviewKpis = ({
  activeDeals,
  wonDeals,
  pipelineValue,
  unvaluedDeals,
  openTasks,
  overdueTasks,
  waitingItems,
  longestWaitDays,
  loading,
}: OverviewKpisProps) => (
  <Box className='grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4'>
    <StatCard
      label='Projekte aktive'
      value={orDash(loading.deals, activeDeals)}
      icon={IconBriefcase}
      note={`${wonDeals} të fituara`}
    />
    <StatCard
      label='Vlera e projekteve'
      value={orDash(loading.deals, formatEur(pipelineValue))}
      icon={IconTrendingUp}
      tone='success'
      note={
        unvaluedDeals
          ? `${pluralize(unvaluedDeals, 'projekt', 'projekte')} pa vlerë`
          : 'Të gjitha projektet aktive'
      }
    />
    <StatCard
      label='Detyra të hapura'
      value={orDash(loading.tasks, openTasks)}
      icon={IconChecklist}
      tone={overdueTasks ? 'danger' : 'info'}
      note={overdueTasks ? `${overdueTasks} me vonesë` : 'Asnjë me vonesë'}
    />
    <StatCard
      label='Në pritje'
      value={orDash(loading.waiting, waitingItems)}
      icon={IconClock}
      tone='warning'
      note={
        longestWaitDays === null
          ? 'Asgjë e bllokuar'
          : `Më e gjata: ${pluralize(longestWaitDays, 'ditë', 'ditë')}`
      }
    />
  </Box>
);

export default OverviewKpis;
