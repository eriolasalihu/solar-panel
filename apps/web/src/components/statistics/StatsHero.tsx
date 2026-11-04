import { Box, Button, Text } from '@mantine/core';
import { IconBriefcase, IconSun } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { Sparkline } from '@/components/charts';
import CountUp from '@/components/common/CountUp';
import type { Trend } from '@/hooks';
import { ROUTE_PATHS } from '@/routes/paths';
import { formatEuro, pluralize } from '@/utils';
import TrendPill from './TrendPill';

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
 * The navy card on top of "Pasqyra": the value of the active projects in
 * big numbers, what the period brought in against the one before, a line
 * of the value added month by month, and the two ways into the work.
 */
const StatsHero = ({
  valueEur,
  unvaluedCount,
  activeCount,
  newValue,
  monthlyValue,
  periodLabel,
}: StatsHeroProps) => (
  <Box className='keep-colors relative flex flex-col gap-5 overflow-hidden rounded-2xl bg-navy p-5 text-on-navy sm:p-6'>
    <Box className='flex items-start justify-between gap-4'>
      <Box className='min-w-0'>
        <Text className='text-sm font-medium text-navy-muted'>
          Vlera e projekteve aktive
        </Text>
        <Text className='mt-1 text-4xl font-bold tabular-nums tracking-tight sm:text-5xl'>
          <CountUp value={valueEur} format={formatEuro} />
        </Text>
        <Box className='mt-2 flex flex-wrap items-center gap-2 text-sm text-navy-muted'>
          <TrendPill trend={newValue} onDark />
          <span>
            {formatEuro(newValue.current)} të reja {periodLabel}
          </span>
        </Box>
      </Box>
      {/* Brand blue 3 (#84ADFE): passes 3:1 on the navy (dataviz validator). */}
      <Box className='hidden w-40 shrink-0 sm:block' c='#84ADFE'>
        <Sparkline
          values={monthlyValue}
          label='Vlera e projekteve të reja, 12 muajt e fundit'
          ringColor='rgb(var(--c-navy))'
          className='w-full'
        />
        <Text className='mt-1 text-right text-[11px] text-navy-muted'>
          Vlera e re, 12 muaj
        </Text>
      </Box>
    </Box>
    <Box className='flex flex-wrap items-center justify-between gap-3'>
      <Text className='text-sm text-navy-muted'>
        {pluralize(activeCount, 'projekt aktiv', 'projekte aktive')}
        {unvaluedCount > 0 && ` · ${unvaluedCount} ende pa vlerë`}
      </Text>
      <Box className='flex flex-wrap gap-2'>
        <Button
          component={Link}
          to={ROUTE_PATHS.PROJECTS}
          size='sm'
          radius='xl'
          variant='white'
          color='navy'
          leftSection={<IconBriefcase size={16} aria-hidden />}
        >
          Projektet
        </Button>
        <Button
          component={Link}
          to={ROUTE_PATHS.TODAY}
          size='sm'
          radius='xl'
          variant='outline'
          color='gray.0'
          leftSection={<IconSun size={16} aria-hidden />}
        >
          Punët e sotme
        </Button>
      </Box>
    </Box>
  </Box>
);

export default StatsHero;
