import { Stack, Text } from '@mantine/core';
import { CALENDAR_TEXT } from '@/config';
import type { ICalendarItem } from '@/interfaces';
import { CalendarItemRow } from '@/components/calendar';

type DayItemsProps = {
  items: ICalendarItem[];
  onEdit: (item: ICalendarItem) => void;
  compact?: boolean;
};

/** A day's items, or "Asgjë këtë ditë." */
const DayItems = ({ items, onEdit, compact }: DayItemsProps) =>
  items.length ? (
    <Stack gap={compact ? 6 : 'xs'}>
      {items.map((item) => (
        <CalendarItemRow
          key={item.key}
          item={item}
          onEdit={onEdit}
          compact={compact}
        />
      ))}
    </Stack>
  ) : (
    <Text className='py-1 text-sm text-secondary'>
      {CALENDAR_TEXT.emptyDay}
    </Text>
  );

export default DayItems;
