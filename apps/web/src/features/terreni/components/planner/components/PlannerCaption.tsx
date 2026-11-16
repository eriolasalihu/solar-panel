import { Box, Text } from '@mantine/core';
import { labelDay } from '../model/plannerModel';
import type { ChartRange } from '../model/types';

interface PlannerCaptionProps {
  range: ChartRange;
}

/** "NË TERREN · 19 TET 2026 → 9 JAN 2027", and how to read the chart. */
const PlannerCaption = ({ range }: PlannerCaptionProps) => (
  <Box className='mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-pl-muted'>
    <Text component='span' inherit>
      <Text component='span' inherit className='text-pl-plan-ink'>
        Në terren
      </Text>{' '}
      · {labelDay(range.fieldStart)} → {labelDay(range.fieldEnd)}
    </Text>
    <Text
      component='span'
      inherit
      className='font-medium normal-case tracking-normal'
    >
      Javët fillojnë të hënën · kalo me maus mbi një fazë për datat
    </Text>
  </Box>
);

export default PlannerCaption;
