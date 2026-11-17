import { Box, Text } from '@mantine/core';
import { cx } from '@/components/common';
import {
  monthName,
  type Timeline,
} from '@/features/terreni/components/planner/model';
import { pct } from '@/features/terreni/components/planner/components';

interface TimelineHeaderProps {
  timeline: Timeline;
}

/** Month names and the "Sot" label on top, every Monday's date below. */
const TimelineHeader = ({ timeline }: TimelineHeaderProps) => {
  const { monthLabels, mondays, todayMarker, pos } = timeline;
  return (
    <Box className='relative h-[54px] border-b border-pl-hair'>
      {monthLabels.map(({ day, current }) => (
        <Text
          key={day}
          component='span'
          inherit
          className={cx(
            'absolute top-1 whitespace-nowrap border-l border-pl-month pl-1.5 text-[12.5px] font-semibold',
            current ? 'text-pl-now-ink' : 'text-pl-muted',
          )}
          style={{ left: pct(pos(day)) }}
        >
          {monthName(day)}
        </Text>
      ))}
      {mondays.map(({ day, current }) => (
        <Text
          key={day}
          component='span'
          inherit
          className={cx(
            'absolute top-[30px] -translate-x-1/2 text-[11.5px] tabular-nums',
            current ? 'font-bold text-pl-now-ink' : 'text-pl-muted',
          )}
          style={{ left: pct(pos(day)) }}
        >
          {Number(day.slice(8))}
        </Text>
      ))}
      {todayMarker && (
        <Text
          component='span'
          inherit
          className='absolute top-[3px] z-20 whitespace-nowrap rounded-md bg-pl-today-bg px-2 py-0.5 text-[11.5px] font-bold text-pl-today-ink ring-2 ring-surface'
          style={{ left: todayMarker.labelLeft }}
        >
          {todayMarker.label}
        </Text>
      )}
    </Box>
  );
};

export default TimelineHeader;
