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
import type { ReactNode } from 'react';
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
  /** Between the title and the views: the category chips. */
  children?: ReactNode;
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
  children,
}: CalendarToolbarProps) => {
  const unit = view === 'week' ? 'Java' : 'Muaji';
  return (
    <Box className='flex flex-wrap items-center gap-x-4 gap-y-3'>
      <Box className='flex min-w-0 items-center gap-2'>
        <Tooltip label={`${unit} e kaluar`}>
          <ActionIcon
            variant='default'
            size={40}
            radius={13}
            aria-label={`${unit} e kaluar`}
            onClick={onPrevious}
          >
            <IconChevronLeft size={18} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label={`${unit} tjetër`}>
          <ActionIcon
            variant='default'
            size={40}
            radius={13}
            aria-label={`${unit} tjetër`}
            onClick={onNext}
          >
            <IconChevronRight size={18} />
          </ActionIcon>
        </Tooltip>
        <Button size='sm' h={40} variant='default' onClick={onToday}>
          Sot
        </Button>
        <Text
          component='h2'
          aria-live='polite'
          className='ml-2 truncate text-[22px] font-extrabold tracking-tightest text-default'
        >
          {title}
        </Text>
        {fetching && <Loader size='xs' aria-label='Duke u ngarkuar' />}
      </Box>
      {children && (
        <Box className='min-w-0 max-xl:order-last max-xl:basis-full xl:flex-1'>
          {children}
        </Box>
      )}
      <SegmentedControl
        className='ml-auto'
        aria-label='Pamja'
        data={CALENDAR_VIEW_OPTIONS}
        value={view}
        onChange={(value) => onView(value as CalendarView)}
      />
    </Box>
  );
};

export default CalendarToolbar;
