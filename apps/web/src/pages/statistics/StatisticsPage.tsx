import { Box, Group, SegmentedControl } from '@mantine/core';
import { useState } from 'react';
import {
  IconAlertTriangle,
  IconBolt,
  IconBriefcase,
  IconTrophy,
} from '@tabler/icons-react';
import { AreaChart } from '@/components/charts';
import { CountUp, DpPageHeader, LoadState, Panel } from '@/components/common';
import {
  BarList,
  OpenLink,
  RecentProjects,
  StageBlocks,
  StatsHero,
  TeamTable,
  TrendTile,
} from '@/components/statistics';
import {
  PROJECT_LOAD_ERRORS,
  PROJECT_STATUS_LOOKS,
  TONE_DOT_CLASSES,
  TONE_TEXT_CLASSES,
} from '@/config';
import { useProjectStats, type StatsPeriod } from '@/hooks';
import { ProjectStatus } from '@/interfaces';
import { ROUTE_PATHS } from '@/routes/paths';
import { useAuthStore } from '@/stores';
import {
  firstName,
  formatDate,
  formatEur,
  formatNumber,
  greeting,
  pluralize,
} from '@/utils';

const BOARD = `${ROUTE_PATHS.PROJECTS}?tab=board`;

const PERIODS: { value: StatsPeriod; label: string; words: string }[] = [
  { value: 'month', label: '30 ditë', words: 'në 30 ditët e fundit' },
  { value: 'quarter', label: '90 ditë', words: 'në 90 ditët e fundit' },
  { value: 'year', label: '12 muaj', words: 'në 12 muajt e fundit' },
];

/** The line of "Projekte të reja": the brand blue (passes 3:1 on both
 * themes' surfaces, dataviz validator). One series, so no legend. */
const LINE_COLOR = '#2667FF';

/** What the monthly chart measures. */
type Metric = 'count' | 'kw' | 'eur';

/** "15 mijë" on an axis. */
const compact = (v: number) =>
  v >= 1_000_000
    ? `${formatNumber(v / 1_000_000, 1)} mln`
    : v >= 1000
      ? `${formatNumber(v / 1000, 0)} mijë`
      : formatNumber(v);

/**
 * The board's five columns, in order, as one ordinal blue ramp (light =
 * early in the work); a ramp per theme, in theme.css. The legend names
 * every part.
 */
const COLUMN_COLORS = [1, 2, 3, 4, 5].map((n) => `rgb(var(--c-stage-${n}))`);

/** Where a status bar leads: the board, filtered. */
const STATUS_LINKS: Partial<Record<ProjectStatus, string>> = {
  [ProjectStatus.LATE]: `${BOARD}&show=late`,
  [ProjectStatus.WAITING]: `${BOARD}&show=waiting`,
};

/** "52,8 kW" or "1,08 MW". */
const formatPower = (kw: number) =>
  kw >= 1000 ? `${formatNumber(kw / 1000, 2)} MW` : `${formatNumber(kw, 1)} kW`;

/**
 * "Pasqyra", the app's first page: how the company is doing. A greeting
 * with the period switch; the navy value card beside the latest changes;
 * four pastel numbers with their twelve months; where the active projects
 * stand (tall blocks); the new projects, power or value by month (a
 * smooth line with its year's total); the team; the site types. Today's
 * work is on "Sot".
 */
const StatisticsPage = () => {
  const stats = useProjectStats();
  const user = useAuthStore((s) => s.user);
  const name = user?.employee?.fullName ?? user?.fullName;
  const period = PERIODS.find((p) => p.value === stats.period)!;
  const [metric, setMetric] = useState<Metric>('count');

  // The monthly chart: one measure at a time, its year's total on top.
  const METRICS: Record<
    Metric,
    {
      label: string;
      name: string;
      of: (m: (typeof stats.monthly)[number]) => number;
      value: (v: number) => string;
      tick: (v: number) => string;
    }
  > = {
    count: {
      label: 'Projekte',
      name: 'Projekte të reja',
      of: (m) => m.count,
      value: (v) => pluralize(v, 'projekt', 'projekte'),
      tick: (v) => formatNumber(v),
    },
    kw: {
      label: 'Fuqia',
      name: 'Fuqia e re',
      of: (m) => m.capacityKw,
      value: formatPower,
      tick: compact,
    },
    eur: {
      label: 'Vlera',
      name: 'Vlera e re',
      of: (m) => m.valueEur,
      value: formatEur,
      tick: compact,
    },
  };
  const measure = METRICS[metric];
  const yearTotal = stats.monthly.reduce((sum, m) => sum + measure.of(m), 0);

  return (
    <Box className='flex flex-col gap-4'>
      <DpPageHeader
        title={name ? `${greeting()}, ${firstName(name)}` : greeting()}
        description='Si po ecën kompania: projektet, vlera, fuqia dhe ekipi.'
        action={
          <SegmentedControl
            aria-label='Periudha'
            data={PERIODS.map(({ value, label }) => ({ value, label }))}
            value={stats.period}
            onChange={(value) => stats.setPeriod(value as StatsPeriod)}
          />
        }
      />
      <LoadState
        loading={stats.loading}
        rows={4}
        error={stats.failed ? PROJECT_LOAD_ERRORS.projects : null}
        empty={null}
      >
        <Box className='grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]'>
          <Box className='flex min-w-0 flex-col gap-4'>
            <StatsHero
              valueEur={stats.valueEur}
              unvaluedCount={stats.unvaluedCount}
              activeCount={stats.activeCount}
              newValue={stats.newValueEur}
              monthlyValue={stats.monthly.map((m) => m.valueEur)}
              periodLabel={period.words}
            />
            <Box className='grid gap-3 sm:grid-cols-2 2xl:grid-cols-4'>
              <TrendTile
                label='Projekte të reja'
                icon={IconBriefcase}
                tone='primary'
                value={<CountUp value={stats.newProjects.current} />}
                trend={stats.newProjects}
                series={stats.monthly.map((m) => m.count)}
                seriesLabel='Projekte të reja, 12 muajt e fundit'
                note={period.words}
                to={BOARD}
              />
              <TrendTile
                label='Fuqi e re'
                icon={IconBolt}
                tone='accent'
                value={
                  <CountUp
                    value={stats.newCapacityKw.current}
                    format={formatPower}
                  />
                }
                trend={stats.newCapacityKw}
                series={stats.monthly.map((m) => m.capacityKw)}
                seriesLabel='Fuqia e projekteve të reja, 12 muajt e fundit'
                note={`${formatPower(stats.capacityKw)} në punë gjithsej`}
              />
              <TrendTile
                label='Shkalla e fitimit'
                icon={IconTrophy}
                tone='success'
                value={
                  stats.winRate == null ? (
                    '–'
                  ) : (
                    <CountUp
                      value={stats.winRate * 100}
                      format={(v) => `${Math.round(v)}%`}
                    />
                  )
                }
                note={`${stats.won} të fituara · ${stats.lost} të humbura`}
              />
              <TrendTile
                label='Me vonesë'
                icon={IconAlertTriangle}
                tone={stats.lateCount > 0 ? 'danger' : 'neutral'}
                alert={stats.lateCount > 0}
                value={<CountUp value={stats.lateCount} />}
                note={`nga ${pluralize(stats.activeCount, 'projekt aktiv', 'projekte aktive')}`}
                to={`${BOARD}&show=late`}
              />
            </Box>
          </Box>
          <Panel
            title='Lëvizjet e fundit'
            description='Projektet e ndryshuara së fundi'
            compact
          >
            <RecentProjects projects={stats.recent} />
          </Panel>
        </Box>

        <Box className='grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]'>
          <Panel
            title='Ku janë projektet aktive'
            compact
            headline={{
              value: <CountUp value={stats.activeCount} />,
              note: 'projekte aktive',
            }}
            action={<OpenLink to={BOARD} label='Hap tabelën e projekteve' />}
          >
            <StageBlocks
              unit='projekte'
              segments={stats.byColumn.map((c, i) => ({
                ...c,
                color: COLUMN_COLORS[i] ?? COLUMN_COLORS[0]!,
              }))}
            />
          </Panel>
          <Panel
            title='Gjendja'
            compact
            action={
              <OpenLink
                to={`${BOARD}&view=list`}
                label='Hap listën e projekteve'
              />
            }
          >
            <BarList
              rows={stats.byStatus.map(({ key, value }) => {
                const look = PROJECT_STATUS_LOOKS[key];
                return {
                  key,
                  label: look.label,
                  value,
                  icon: look.icon,
                  iconClass: TONE_TEXT_CLASSES[look.tone],
                  barClass: TONE_DOT_CLASSES[look.tone],
                  to: STATUS_LINKS[key],
                };
              })}
            />
          </Panel>
        </Box>

        <Box className='grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]'>
          <Panel
            title='Projekte të reja sipas muajit'
            compact
            headline={{
              value: (
                <CountUp
                  value={yearTotal}
                  format={(v) =>
                    measure.value(metric === 'count' ? Math.round(v) : v)
                  }
                />
              ),
              note: 'në 12 muajt e fundit',
            }}
            action={
              <Group gap='xs' wrap='nowrap'>
                <SegmentedControl
                  size='xs'
                  aria-label='Çka mat grafiku'
                  data={(Object.keys(METRICS) as Metric[]).map((m) => ({
                    value: m,
                    label: METRICS[m].label,
                  }))}
                  value={metric}
                  onChange={(v) => setMetric(v as Metric)}
                />
                <OpenLink to={BOARD} label='Hap projektet' />
              </Group>
            }
          >
            <AreaChart
              name={measure.name}
              color={LINE_COLOR}
              formatValue={measure.value}
              formatTick={measure.tick}
              integer={metric === 'count'}
              height={240}
              data={stats.monthly.map((m) => ({
                label: formatDate(m.date, 'LLL'),
                tooltipTitle: formatDate(m.date, 'LLLL yyyy'),
                value: measure.of(m),
              }))}
            />
          </Panel>
          <Panel
            title='Sipas fazës'
            compact
            action={
              <OpenLink
                to={`${BOARD}&view=list`}
                label='Hap listën e projekteve'
              />
            }
          >
            <BarList rows={stats.byStage} />
          </Panel>
        </Box>

        <Box className='grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]'>
          <Panel
            title='Ekipi'
            description='Kush i mban projektet aktive'
            compact
          >
            <TeamTable rows={stats.team} />
          </Panel>
          <Panel title='Sipas llojit të objektit' compact>
            <BarList rows={stats.bySiteType} />
          </Panel>
        </Box>
      </LoadState>
    </Box>
  );
};

export default StatisticsPage;
