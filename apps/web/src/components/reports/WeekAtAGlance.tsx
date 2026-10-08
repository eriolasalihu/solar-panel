import { Box } from '@mantine/core';
import {
  IconBriefcase,
  IconCalendarEvent,
  IconChecklist,
  IconClock,
  IconTrendingUp,
  IconTrophy,
  type Icon,
} from '@tabler/icons-react';
import type { IWeekGlance } from '@/interfaces';
import { formatEur } from '@/utils';

const rowsOf = (g: IWeekGlance): [Icon, string, string | number][] => [
  [
    IconTrendingUp,
    'Vlera e projekteve të hapura',
    formatEur(g.valueInPipeline),
  ],
  [IconBriefcase, 'Projekte aktive', g.activeDeals],
  [IconTrophy, 'Fituar këtë javë', g.wonThisWeek],
  [
    IconChecklist,
    'Detyra të hapura',
    g.overdueTasks
      ? `${g.openTasks} (${g.overdueTasks} me vonesë)`
      : g.openTasks,
  ],
  [IconCalendarEvent, 'Takime këtë javë', g.meetingsThisWeek],
  [IconClock, 'Në pritje', g.waitingItems],
];

const WeekAtAGlance = ({ glance }: { glance: IWeekGlance }) => (
  <Box className='mt-3 flex flex-col gap-2.5 text-sm'>
    {rowsOf(glance).map(([RowIcon, label, value]) => (
      <Box key={label} className='flex items-center justify-between gap-3'>
        <span className='flex items-center gap-2 text-secondary'>
          <RowIcon size={15} aria-hidden /> {label}
        </span>
        <span className='font-semibold text-default'>{value}</span>
      </Box>
    ))}
  </Box>
);

export default WeekAtAGlance;
