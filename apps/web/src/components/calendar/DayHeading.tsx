import { Box, Text } from '@mantine/core';
import { isToday, parseISO } from 'date-fns';
import { TagPill } from '@/components/common';
import { formatWeekdayDate } from '@/utils';

/** "e hënë, 13 tetor", with a "Sot" chip on today. */
const DayHeading = ({
  day,
  component = 'h3',
}: {
  /** 'yyyy-MM-dd' */
  day: string;
  component?: 'h3' | 'h4';
}) => (
  <Box className='flex items-center gap-2'>
    <Text component={component} className='text-sm font-semibold text-default'>
      {formatWeekdayDate(day)}
    </Text>
    {isToday(parseISO(day)) && <TagPill label='Sot' tone='primary' />}
  </Box>
);

export default DayHeading;
