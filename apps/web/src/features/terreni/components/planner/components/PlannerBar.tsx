import { Box, UnstyledButton } from '@mantine/core';
import { cx } from '@/components/common';
import { initials } from '@/features/fazat/look';
import type { HoverTriggerProps } from '@/features/terreni/components/planner/hooks';
import {
  type BarLayout,
  barName,
  type ScheduledRow,
} from '@/features/terreni/components/planner/model';
import {
  BAR_TONE,
  HoverBox,
  pct,
} from '@/features/terreni/components/planner/components';

interface PlannerBarProps {
  row: ScheduledRow;
  layout: BarLayout;
  /** Its hover box is open. */
  open: boolean;
  trigger: HoverTriggerProps;
}

/** The initials go before the bar when the delay label sits after it, or
 * the bar ends near the right edge. */
const initialsBefore = ({ label, end }: BarLayout) =>
  label ? !label.before : end > 90;

/** The smallest bar and extension stay visible (px). */
const MIN_PART_PX = 6;

/**
 * A phase's bar on its plan, with the real progress inside it and a striped
 * extension after it when the phase ran late (solid when finished late,
 * dashed while still open). A button, so it opens the hover box on focus too.
 */
const PlannerBar = ({ row, layout, open, trigger }: PlannerBarProps) => {
  const { extensionShare, fill } = layout;
  const extensionWidth =
    extensionShare === null
      ? null
      : `max(${MIN_PART_PX}px, ${pct(extensionShare)})`;
  return (
    <HoverBox row={row} tip={layout.tip} opened={open}>
      <UnstyledButton
        aria-label={barName(row)}
        {...trigger}
        className='absolute top-[12px] z-10 flex h-[20px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
        style={{
          left: pct(layout.start),
          width: `max(${extensionWidth ? 2 * MIN_PART_PX : MIN_PART_PX}px, ${pct(layout.span)})`,
        }}
      >
        <Box
          component='span'
          className={cx(
            'relative h-full overflow-hidden border-[1.5px]',
            BAR_TONE[row.state],
            extensionWidth ? 'rounded-l-[7px]' : 'rounded-[7px]',
          )}
          style={{
            width: extensionWidth ? `calc(100% - ${extensionWidth})` : '100%',
          }}
        >
          {fill > 0 && (
            <Box
              component='span'
              className='tr-bar-fill absolute inset-y-0 left-0 bg-pl-fill'
              style={{ width: pct(fill * 100) }}
            />
          )}
        </Box>
        {extensionWidth && (
          <Box
            component='span'
            className={cx(
              'tr-plan-ext h-full rounded-r-[7px] border-y-[1.5px] border-r-[1.5px] border-pl-late-line',
              row.state === 'done_late' ? 'border-solid' : 'border-dashed',
            )}
            style={{ width: extensionWidth }}
          />
        )}
        {/* Who holds the phase (Fazat dhe përgjegjësit): initials beside
            the bar, on the side the delay label leaves free. */}
        {row.phase.responsible.user && (
          <Box
            component='span'
            aria-hidden
            title={row.phase.responsible.user.fullName}
            className='absolute top-0 flex h-[20px] min-w-[24px] items-center justify-center rounded-[6px] bg-navy px-1 text-[10.5px] font-bold leading-none text-white'
            style={
              initialsBefore(layout)
                ? { right: 'calc(100% + 4px)' }
                : { left: 'calc(100% + 4px)' }
            }
          >
            {initials(row.phase.responsible.user)}
          </Box>
        )}
      </UnstyledButton>
    </HoverBox>
  );
};

export default PlannerBar;
