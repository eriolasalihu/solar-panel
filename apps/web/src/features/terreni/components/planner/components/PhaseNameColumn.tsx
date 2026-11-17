import { Box, Text } from '@mantine/core';
import { cx } from '@/components/common';
import {
  isNotApplicable,
  type PlannerRow,
} from '@/features/terreni/components/planner/model';
import {
  NAME_INK,
  rowTint,
} from '@/features/terreni/components/planner/components';

interface PhaseNameColumnProps {
  rows: PlannerRow[];
  /** The phase whose hover box is open; its row is tinted. */
  openCode: string | null;
}

const nameInk = (row: PlannerRow) => {
  if (isNotApplicable(row)) {
    return 'font-medium text-tertiary';
  }
  return row.kind === 'scheduled' ? NAME_INK[row.state] : 'text-pl-muted';
};

/** The phase numbers and names, one per row, in their state's colour. */
const PhaseNameColumn = ({ rows, openCode }: PhaseNameColumnProps) => (
  <Box className='w-[300px] shrink-0'>
    <Box className='h-[54px] border-b border-pl-hair' />
    {rows.map((row, index) => (
      <Box
        key={row.phase.code}
        className={cx(
          'flex h-[44px] items-center border-b border-pl-hair pr-3 font-semibold transition-colors',
          rowTint(index, openCode === row.phase.code),
          nameInk(row),
        )}
      >
        <Text
          component='span'
          inherit
          className='w-[34px] shrink-0 pl-1 text-[12.5px] tabular-nums'
        >
          {row.phase.nr}
        </Text>
        <Text component='span' inherit className='truncate'>
          {row.phase.shortTitle}
        </Text>
      </Box>
    ))}
  </Box>
);

export default PhaseNameColumn;
