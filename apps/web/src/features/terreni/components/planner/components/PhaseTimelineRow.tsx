import { Box, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { cx } from '@/components/common';
import type { HoverTriggerProps } from '@/features/terreni/components/planner/hooks';
import {
  barLayout,
  type NotApplicableRow,
  type PlannerRow,
  type ScheduledRow,
  type Timeline,
} from '@/features/terreni/components/planner/model';
import {
  pct,
  PlannerBar,
  rowTint,
} from '@/features/terreni/components/planner/components';

interface PhaseTimelineRowProps {
  row: PlannerRow;
  index: number;
  timeline: Timeline;
  /** Its hover box is open. */
  open: boolean;
  trigger: HoverTriggerProps;
}

interface NotApplicableTrackProps {
  row: NotApplicableRow;
  timeline: Timeline;
}

interface ScheduledTrackProps extends Omit<PhaseTimelineRowProps, 'row'> {
  row: ScheduledRow;
}

interface RowTrackProps {
  index: number;
  open: boolean;
  children: ReactNode;
}

/** A 44px row, tinted while its hover box is open. */
const RowTrack = ({ index, open, children }: RowTrackProps) => (
  <Box
    className={cx(
      'relative h-[44px] border-b border-pl-hair',
      rowTint(index, open),
    )}
  >
    {children}
  </Box>
);

/** A "nuk aplikohet" phase: its planned dates as a grey dashed track. */
const NotApplicableTrack = ({ row, timeline }: NotApplicableTrackProps) => {
  const start = timeline.pos(row.dates.plannedStart);
  const end = timeline.pos(row.dates.plannedEnd);
  return (
    <>
      <Box
        className='absolute top-[12px] h-[20px] rounded-[7px] border-[1.5px] border-dashed border-line-strong'
        style={{ left: pct(start), width: `max(6px, ${pct(end - start)})` }}
      />
      <Text
        component='span'
        inherit
        className='absolute top-[13px] whitespace-nowrap text-[12px] text-tertiary'
        style={{ left: `calc(${pct(end)} + 8px)` }}
      >
        nuk aplikohet
      </Text>
    </>
  );
};

/** A scheduled phase: its bar (with its hover box) and the delay label. */
const ScheduledTrack = ({
  row,
  index,
  timeline,
  open,
  trigger,
}: ScheduledTrackProps) => {
  const layout = barLayout(row, index, timeline);
  const { label } = layout;
  return (
    <>
      <PlannerBar row={row} layout={layout} open={open} trigger={trigger} />
      {label && (
        <Text
          component='span'
          inherit
          className='absolute top-[13px] z-10 whitespace-nowrap rounded-md bg-surface px-1.5 py-px text-[11.5px] font-bold text-pl-late-line ring-1 ring-pl-pill-ring'
          style={
            label.before
              ? { right: `calc(${pct(100 - layout.start)} + 8px)` }
              : { left: `calc(${pct(layout.end)} + 8px)` }
          }
        >
          {label.text}
        </Text>
      )}
    </>
  );
};

/** One phase's row on the timeline. */
const PhaseTimelineRow = (props: PhaseTimelineRowProps) => {
  const { row, index, timeline, open } = props;
  return (
    <RowTrack index={index} open={open}>
      {row.kind === 'undated' && (
        <Text
          component='span'
          inherit
          className='absolute left-2 top-[13px] text-[12.5px] text-pl-muted'
        >
          {row.notApplicable ? 'nuk aplikohet' : 'pa afat'}
        </Text>
      )}
      {row.kind === 'not_applicable' && (
        <NotApplicableTrack row={row} timeline={timeline} />
      )}
      {row.kind === 'scheduled' && <ScheduledTrack {...props} row={row} />}
    </RowTrack>
  );
};

export default PhaseTimelineRow;
