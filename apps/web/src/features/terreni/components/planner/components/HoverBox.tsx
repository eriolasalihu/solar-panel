import { Box, Text, Tooltip } from '@mantine/core';
import type { ReactElement } from 'react';
import { cx } from '@/components/common';
import {
  type BarLayout,
  dayWithYear,
  hoverLines,
  type ScheduledRow,
} from '@/features/terreni/components/planner/model';
import { TIP_TONE } from '@/features/terreni/components/planner/components';

interface HoverBoxProps {
  row: ScheduledRow;
  tip: BarLayout['tip'];
  opened: boolean;
  /** The bar it belongs to (one element that takes a ref). */
  children: ReactElement;
}

interface HoverDetailsProps {
  row: ScheduledRow;
}

interface HoverItemProps {
  label: string;
  value: string;
  late?: boolean;
}

/** Space between the bar and its box (px). */
const GAP_PX = 8;

const BOX_CLASS =
  'w-[264px] rounded-[14px] border border-pl-tip-line bg-pl-tip-bg px-4 py-3.5 text-[12.5px] shadow-raised';

const HoverItem = ({ label, value, late = false }: HoverItemProps) => (
  <Box className='flex items-baseline justify-between gap-3'>
    <Text component='dt' inherit className='text-pl-tip-label'>
      {label}
    </Text>
    <Text
      component='dd'
      inherit
      className={cx(
        'font-semibold tabular-nums',
        late ? 'text-pl-tip-late' : 'text-pl-tip-date',
      )}
    >
      {value}
    </Text>
  </Box>
);

/** The phase's dates, its duration and a status line. */
const HoverDetails = ({ row }: HoverDetailsProps) => {
  const { phase, dates } = row;
  const lines = hoverLines(dates, row.state, row.delayDays);
  return (
    <>
      <Text inherit className='mb-2 text-[13px] font-bold text-pl-tip-ink'>
        {phase.nr} {phase.shortTitle}
      </Text>
      <Box component='dl' className='flex flex-col gap-1'>
        <HoverItem label='Fillimi' value={dayWithYear(dates.plannedStart)} />
        <HoverItem
          label='Mbarimi (plan)'
          value={dayWithYear(dates.plannedEnd)}
        />
        <HoverItem
          label='Mbarimi (real)'
          value={lines.realEnd}
          late={lines.realEndLate}
        />
        <HoverItem label='Kohëzgjatja' value={lines.duration} />
      </Box>
      <Text
        inherit
        className={cx(
          'mt-2.5 border-t border-pl-tip-line pt-2 font-semibold',
          TIP_TONE[lines.tone],
        )}
      >
        {lines.status}
      </Text>
    </>
  );
};

/**
 * A phase's hover box: a Mantine Tooltip around its bar, opened by the
 * planner (hover or focus, see usePhaseHover). It opens above the bar,
 * below it for the top rows, and lines up with the bar's end in the right
 * half; Mantine flips and shifts it to stay on screen, and links it to the
 * bar for screen readers (role="tooltip", aria-describedby).
 */
const HoverBox = ({ row, tip, opened, children }: HoverBoxProps) => (
  <Tooltip
    opened={opened}
    label={<HoverDetails row={row} />}
    position={`${tip.below ? 'bottom' : 'top'}-${tip.alignEnd ? 'end' : 'start'}`}
    offset={GAP_PX}
    withArrow={false}
    multiline
    classNames={{ tooltip: BOX_CLASS }}
  >
    {children}
  </Tooltip>
);

export default HoverBox;
