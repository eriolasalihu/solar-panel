import { Box } from '@mantine/core';
import { IconCalendarOff } from '@tabler/icons-react';
import { EmptyState, LoadState } from '@/components/common';
import { CALENDAR_TEXT } from '@/config';
import type { ICalendarItem } from '@/interfaces';
import DayHeading from './DayHeading';
import DayItems from './DayItems';

type AgendaListProps = {
  days: string[];
  byDay: Map<string, ICalendarItem[]>;
  onEdit: (item: ICalendarItem) => void;
  loading?: boolean;
};

/**
 * The visible range as one list, grouped by day; days with nothing are
 * left out. The easiest view on a phone.
 */
const AgendaList = ({ days, byDay, onEdit, loading }: AgendaListProps) => {
  const filled = days.filter((day) => byDay.get(day)?.length);
  return (
    <LoadState
      loading={loading}
      rows={5}
      empty={
        filled.length ? null : (
          <EmptyState icon={IconCalendarOff}>
            {CALENDAR_TEXT.emptyRange}
          </EmptyState>
        )
      }
    >
      <Box className='flex flex-col gap-5'>
        {filled.map((day) => (
          <Box component='section' key={day} className='flex flex-col gap-2'>
            <DayHeading day={day} />
            <DayItems items={byDay.get(day) ?? []} onEdit={onEdit} />
          </Box>
        ))}
      </Box>
    </LoadState>
  );
};

export default AgendaList;
