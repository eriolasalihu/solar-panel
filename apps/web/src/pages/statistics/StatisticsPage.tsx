import { Box, Group, SegmentedControl } from '@mantine/core';
import { useState } from 'react';
import {
  IconAlertTriangle,
  IconBolt,
  IconBriefcase,
  IconTrophy,
} from '@tabler/icons-react';
import { ColumnChart } from '@/components/charts';
import { CountUp, DpPageHeader, LoadState, Panel } from '@/components/common';
import {
  BarList,
  OpenLink,
  RecentProjects,
  StageBlocks,
  StatsHero,
  StatusDonut,
  TrendTile,
} from '@/components/statistics';
import { PROJECT_LOAD_ERRORS, PROJECT_STATUS_LOOKS } from '@/config';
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
 * The five stages, in order, as one blue ramp (light = early in the
 * work); a ramp per theme, in theme.css. Names sit beside every colour.
 */
const STAGE_FILLS = [
  'bg-stage-1',
  'bg-stage-2',
  'bg-stage-3',
  'bg-stage-4',
  'bg-stage-5',
];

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
 * with the period switch; the value card beside the status ring; four
 * numbers; the latest changes beside where the active projects stand;
 * the new projects, power or value by month (columns, with the year's
 * total) beside the count per stage. Today's work is on "Sot".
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
    <Box className='flex flex-col gap-5'>
      <DpPageHeader
        title={name ? `${greeting()}, ${firstName(name)}` : greeting()}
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
        <Box className='grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]'>
          <StatsHero
            valueEur={stats.valueEur}
            unvaluedCount={stats.unvaluedCount}
            activeCount={stats.activeCount}
            newValue={stats.newValueEur}
            monthlyValue={stats.monthly.map((m) => m.valueEur)}
            periodLabel={period.words}
          />
          <Panel
            title='Gjendja'
            action={
              <OpenLink
                to={`${BOARD}&view=list`}
                label='Hap listën e projekteve'
              />
            }
          >
            <StatusDonut
              rows={stats.byStatus.map(({ key, value }) => {
                const look = PROJECT_STATUS_LOOKS[key];
                return {
                  key,
                  label: look.label,
                  value,
                  tone: look.tone,
                  to: STATUS_LINKS[key],
                };
              })}
            />
          </Panel>
        </Box>

        <Box className='grid gap-5 sm:grid-cols-2 xl:grid-cols-4'>
          <TrendTile
            label='Projekte të reja'
            icon={IconBriefcase}
            tone='primary'
            value={<CountUp value={stats.newProjects.current} />}
            trend={stats.newProjects}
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

        <Box className='grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]'>
          <Panel
            title='Lëvizjet e fundit'
            description='Projektet e ndryshuara së fundi'
          >
            <RecentProjects projects={stats.recent} />
          </Panel>
          <Panel
            title='Ku janë projektet aktive'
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
                colorClass: STAGE_FILLS[i] ?? STAGE_FILLS[0]!,
              }))}
            />
          </Panel>
        </Box>

        <Box className='grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]'>
          <Panel
            title='Projekte të reja sipas muajit'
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
            <ColumnChart
              series={[{ name: measure.name, color: 'rgb(var(--c-primary))' }]}
              formatValue={measure.value}
              formatTick={measure.tick}
              height={260}
              data={stats.monthly.map((m) => ({
                label: formatDate(m.date, 'LLL'),
                tooltipTitle: formatDate(m.date, 'LLLL yyyy'),
                values: [measure.of(m)],
              }))}
            />
          </Panel>
          <Panel
            title='Sipas fazës'
            action={
              <OpenLink
                to={`${BOARD}&view=list`}
                label='Hap listën e projekteve'
              />
            }
          >
            <BarList
              stacked
              rows={stats.byStage.map((row, i) => ({
                ...row,
                barClass: STAGE_FILLS[i],
              }))}
            />
          </Panel>
        </Box>
      </LoadState>
    </Box>
  );
};

export default StatisticsPage;
