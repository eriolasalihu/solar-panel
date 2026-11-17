import { Box, Text } from '@mantine/core';
import {
  IconAlertTriangle,
  IconCheck,
  IconClock,
  IconMap,
  type Icon,
} from '@tabler/icons-react';
import { cx } from '@/components/common';
import { pluralize } from '@/utils';
import type { TodayCounts } from '@/components/dashboard';

/** How a tile reads: tinted blue (to do), tinted red (late), or plain. */
type Look = 'primary' | 'danger' | 'plain';

const TILE: Record<Look, string> = {
  primary: 'bg-primary-soft',
  danger: 'bg-danger-soft',
  plain: 'bg-surface shadow-card dark:ring-1 dark:ring-line',
};

/** The icon square: white on a tinted tile, tinted on a white one. */
const CHIP: Record<Look | 'warning' | 'success', string> = {
  primary: 'bg-surface text-primary-fg',
  danger: 'bg-surface text-danger-fg',
  plain: 'bg-neutral-soft text-neutral-fg',
  warning: 'bg-warning-soft text-warning-fg',
  success: 'bg-success-soft text-success-fg',
};

type Kpi = {
  key: string;
  label: string;
  /** Null while its data loads: a dash. */
  value: number | null;
  note: string;
  icon: Icon;
  look: Look;
  chip: keyof typeof CHIP;
  /** The number in red (something is late). */
  alarm?: boolean;
};

const kpisOf = ({
  waiting,
  lateProjects,
  lateTasks,
  installing,
}: TodayCounts): Kpi[] => [
  {
    key: 'waiting',
    label: 'Pret nga ti',
    value: waiting,
    note:
      waiting > 0
        ? pluralize(
            waiting,
            'konfirmim i shkarkimit',
            'konfirmime të shkarkimit',
            { hideCount: true },
          )
        : 'asgjë për të konfirmuar',
    icon: IconCheck,
    look: waiting > 0 ? 'primary' : 'plain',
    chip: waiting > 0 ? 'primary' : 'plain',
  },
  {
    key: 'late-projects',
    label: 'Projekte me vonesë',
    value: lateProjects?.count ?? null,
    note: lateProjects?.count
      ? lateProjects.titles.join(' · ')
      : 'asnjë me vonesë',
    icon: IconAlertTriangle,
    look: lateProjects?.count ? 'danger' : 'plain',
    chip: lateProjects?.count ? 'danger' : 'plain',
    alarm: Boolean(lateProjects?.count),
  },
  {
    key: 'late-tasks',
    label: 'Detyra me vonesë',
    value: lateTasks.count,
    note:
      lateTasks.count === 0
        ? 'asnjë me vonesë'
        : lateTasks.byPerson.length > 0
          ? lateTasks.byPerson.join(' · ')
          : `nga ${pluralize(lateTasks.open, 'e hapur', 'të hapura')}`,
    icon: IconClock,
    look: 'plain',
    chip: lateTasks.count > 0 ? 'warning' : 'plain',
    alarm: lateTasks.count > 0,
  },
  {
    key: 'installing',
    label: 'Në terren (Instalimi)',
    value: installing?.count ?? null,
    note: installing?.count
      ? installing.titles.join(' · ')
      : 'asnjë projekt në instalim',
    icon: IconMap,
    look: 'plain',
    chip: installing?.count ? 'success' : 'plain',
  },
];

/**
 * The four numbers on top of "Sot": what waits on me, the late projects,
 * the late tasks and the projects being installed, each with the names
 * behind the number. Two by two on a phone, a row of four on a wide
 * screen. A tile is tinted only when its number asks for something.
 */
const TodayKpis = ({ counts }: { counts: TodayCounts }) => (
  <Box
    component='ul'
    aria-label='Përmbledhja e ditës'
    className='grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4'
  >
    {kpisOf(counts).map(
      ({ key, label, value, note, icon: KpiIcon, look, chip, alarm }) => {
        const red = look === 'danger';
        return (
          <Box
            component='li'
            key={key}
            className={cx(
              'flex min-w-0 flex-col rounded-card-sm p-4',
              TILE[look],
            )}
          >
            <Box className='flex items-center gap-2.5'>
              <span
                aria-hidden
                className={cx(
                  'hidden h-8 w-8 shrink-0 items-center justify-center rounded-[10px] sm:flex',
                  CHIP[chip],
                )}
              >
                <KpiIcon size={17} stroke={1.8} />
              </span>
              <Text
                className={cx(
                  'min-w-0 truncate text-sub font-medium',
                  red ? 'text-danger-fg' : 'text-default',
                )}
              >
                {label}
              </Text>
            </Box>
            <Text
              className={cx(
                'mt-2 text-[26px] font-extrabold leading-none tabular-nums sm:text-[28px]',
                red || alarm ? 'text-danger-fg' : 'text-default',
              )}
            >
              {value ?? '–'}
            </Text>
            <Text
              className={cx(
                'mt-1.5 line-clamp-1 text-caption',
                red ? 'text-danger-fg' : 'text-secondary',
              )}
            >
              {note}
            </Text>
          </Box>
        );
      },
    )}
  </Box>
);

export default TodayKpis;
