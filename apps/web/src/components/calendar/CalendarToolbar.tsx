import {
  ActionIcon,
  Box,
  Button,
  Loader,
  SegmentedControl,
  Text,
  Tooltip,
} from '@mantine/core';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { CALENDAR_VIEW_OPTIONS, type CalendarView } from '@/config';

type CalendarToolbarProps = {
  title: string;
  view: CalendarView;
  onView: (view: CalendarView) => void;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
  /** A new month or week is loading (the old one stays on screen). */
  fetching?: boolean;
};

/** ‹ › Sot, the month or week shown, and the view switch. */
const CalendarToolbar = ({
  title,
  view,
  onView,
  onPrevious,
  onNext,
  onToday,
  fetching,
}: CalendarToolbarProps) => {
  const unit = view === 'week' ? 'Java' : 'Muaji';
  return (
    <Box className='flex flex-wrap items-center justify-between gap-3'>
      <Box className='flex min-w-0 items-center gap-2'>
        <Tooltip label={`${unit} e kaluar`}>
          <ActionIcon
            variant='default'
            size='lg'
            aria-label={`${unit} e kaluar`}
            onClick={onPrevious}
          >
            <IconChevronLeft size={18} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label={`${unit} tjetër`}>
          <ActionIcon
            variant='default'
            size='lg'
            aria-label={`${unit} tjetër`}
            onClick={onNext}
          >
            <IconChevronRight size={18} />
          </ActionIcon>
        </Tooltip>
        <Button size='sm' variant='default' onClick={onToday}>
          Sot
        </Button>
        <Text
          component='h2'
          aria-live='polite'
          className='ml-1 truncate text-lg font-semibold text-default'
        >
          {title}
        </Text>
        {fetching && <Loader size='xs' aria-label='Duke u ngarkuar' />}
      </Box>
      <SegmentedControl
        size='sm'
        aria-label='Pamja'
        data={CALENDAR_VIEW_OPTIONS}
        value={view}
        onChange={(value) => onView(value as CalendarView)}
      />
    </Box>
  );
};

export default CalendarToolbar;
