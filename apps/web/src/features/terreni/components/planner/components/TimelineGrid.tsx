import { Box } from '@mantine/core';
import type { Timeline } from '@/features/terreni/components/planner/model';
import { pct } from '@/features/terreni/components/planner/components';

interface TimelineGridProps {
  timeline: Timeline;
}

/** The week and month lines through every row. */
const TimelineGrid = ({ timeline }: TimelineGridProps) => {
  const { mondays, monthLines, pos } = timeline;
  return (
    <Box aria-hidden className='pointer-events-none absolute inset-0'>
      {mondays.map(({ day }) => (
        <Box
          key={day}
          className='absolute inset-y-0 w-px bg-pl-week'
          style={{ left: pct(pos(day)) }}
        />
      ))}
      {monthLines.map((day) => (
        <Box
          key={day}
          className='absolute inset-y-0 w-px bg-pl-month'
          style={{ left: pct(pos(day)) }}
        />
      ))}
    </Box>
  );
};

export default TimelineGrid;
