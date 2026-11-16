import { Box } from '@mantine/core';
import { useElementSize } from '@mantine/hooks';
import { usePhaseHover } from '../hooks/usePhaseHover';
import { useTimeline } from '../hooks/useTimeline';
import type { ChartRange, IsoDay, PlannerRow } from '../model/types';
import PhaseNameColumn from './PhaseNameColumn';
import PhaseTimelineRow from './PhaseTimelineRow';
import TimelineGrid from './TimelineGrid';
import TimelineHeader from './TimelineHeader';
import TodayLine from './TodayLine';

interface PlannerChartProps {
  rows: PlannerRow[];
  range: ChartRange;
  today: IsoDay;
}

/**
 * The names column beside the timeline. The timeline measures its own width
 * for the header layout; below 720px the whole chart scrolls sideways.
 */
const PlannerChart = ({ rows, range, today }: PlannerChartProps) => {
  const { ref, width } = useElementSize();
  const timeline = useTimeline(range, today, width);
  const { openCode, triggerProps } = usePhaseHover();

  return (
    <Box className='tr-plan-scroll -mx-1 overflow-x-auto px-1 pb-1'>
      <Box className='flex min-w-[720px] text-[14px]'>
        <PhaseNameColumn rows={rows} openCode={openCode} />

        <Box ref={ref} className='relative min-w-0 flex-1'>
          <TimelineHeader timeline={timeline} />
          <Box className='relative'>
            <TimelineGrid timeline={timeline} />
            {rows.map((row, index) => (
              <PhaseTimelineRow
                key={row.phase.code}
                row={row}
                index={index}
                timeline={timeline}
                open={openCode === row.phase.code}
                trigger={triggerProps(row.phase.code)}
              />
            ))}
            {timeline.todayMarker && <TodayLine at={timeline.todayMarker.at} />}
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

export default PlannerChart;
