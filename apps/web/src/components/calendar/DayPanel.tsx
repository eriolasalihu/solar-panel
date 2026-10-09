import { Box, Button } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { Card } from '@/components/common';
import type { ICalendarItem } from '@/interfaces';
import DayHeading from './DayHeading';
import DayItems from './DayItems';

type DayPanelProps = {
  /** 'yyyy-MM-dd' */
  day: string;
  items: ICalendarItem[];
  onAdd: (day: string) => void;
  onEdit: (item: ICalendarItem) => void;
};

/** The selected day in full, beside the month grid (under it on phones). */
const DayPanel = ({ day, items, onAdd, onEdit }: DayPanelProps) => (
  <Card component='section' padding='sm' aria-live='polite'>
    <Box className='mb-3 flex items-center justify-between gap-2'>
      <DayHeading day={day} />
      <Button
        size='compact-sm'
        variant='subtle'
        leftSection={<IconPlus size={16} aria-hidden />}
        onClick={() => onAdd(day)}
      >
        Shto
      </Button>
    </Box>
    <DayItems items={items} onEdit={onEdit} />
  </Card>
);

export default DayPanel;
