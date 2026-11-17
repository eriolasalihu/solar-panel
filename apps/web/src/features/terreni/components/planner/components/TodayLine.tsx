import { Box } from '@mantine/core';
import { pct } from '@/features/terreni/components/planner/components';

interface TodayLineProps {
  /** % of the range. */
  at: number;
}

/** Today's line, over every row. */
const TodayLine = ({ at }: TodayLineProps) => (
  <Box
    aria-hidden
    className='pointer-events-none absolute inset-y-0 z-20 w-[2px] -translate-x-1/2 bg-pl-today'
    style={{ left: pct(at) }}
  />
);

export default TodayLine;
