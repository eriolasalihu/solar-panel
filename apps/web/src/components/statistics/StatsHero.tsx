import { Box, Button, Text } from '@mantine/core';
import { IconBriefcase, IconSun } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { Sparkline } from '@/components/charts';
import { CountUp } from '@/components/common';
import type { Trend } from '@/hooks';
import { ROUTE_PATHS } from '@/routes/paths';
import { formatEuro, pluralize } from '@/utils';
import { TrendPill } from '@/components/statistics';

type StatsHeroProps = {
  valueEur: number;
  unvaluedCount: number;
  activeCount: number;
  newValue: Trend;
  /** Value of the new projects, month by month. */
  monthlyValue: number[];
  periodLabel: string;
};

/**
 * The soft blue card on top of "Pasqyra": the value of the active
 * projects in big numbers, what the period brought in against the one
 * before, a line of the value added month by month, and, under a rule,
 * how many projects that is with the two ways into the work.
 */
const StatsHero = ({
  valueEur,
  unvaluedCount,
  activeCount,
  newValue,
  monthlyValue,
  periodLabel,
}: StatsHeroProps) => (
  <Box className='flex h-full flex-col rounded-card bg-primary-soft p-5 sm:p-7'>
    <Box className='flex items-start justify-between gap-6'>
      <Box className='min-w-0'>
        <Text className='text-lead font-medium text-default'>
          Vlera e projekteve aktive
        </Text>
        <Text className='mt-1 text-[34px] font-extrabold leading-tight tabular-nums tracking-tightest text-navy-fg sm:text-[44px]'>
          <CountUp value={valueEur} format={formatEuro} />
        </Text>
        <Box className='mt-2 flex flex-wrap items-center gap-2.5 text-body text-secondary'>
          <TrendPill trend={newValue} />
          <span>
            {formatEuro(newValue.current)} të reja {periodLabel}
          </span>
        </Box>
      </Box>
      <Box className='hidden w-56 shrink-0 text-navy-fg sm:block'>
        <Sparkline
          values={monthlyValue}
          label='Vlera e projekteve të reja, 12 muajt e fundit'
          ringColor='rgb(var(--c-primary-soft))'
          className='w-full'
        />
        <Text className='mt-1 text-right text-caption text-secondary'>
          Vlera e re, 12 muaj
        </Text>
      </Box>
    </Box>
    <Box className='mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-primary/15 pt-5 max-sm:mt-6'>
      <Text className='text-body text-secondary'>
        {pluralize(activeCount, 'projekt aktiv', 'projekte aktive')}
        {unvaluedCount > 0 && ` · ${unvaluedCount} ende pa vlerë`}
      </Text>
      <Box className='flex flex-wrap gap-2.5'>
        <Button
          component={Link}
          to={ROUTE_PATHS.PROJECTS}
          leftSection={<IconBriefcase size={18} aria-hidden />}
        >
          Projektet
        </Button>
        <Button
          component={Link}
          to={ROUTE_PATHS.TODAY}
          variant='default'
          leftSection={<IconSun size={18} aria-hidden />}
        >
          Punët e sotme
        </Button>
      </Box>
    </Box>
  </Box>
);

export default StatsHero;
