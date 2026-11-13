import { ActionIcon, Box, Button, Text, Tooltip } from '@mantine/core';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';

type WeekPickerProps = {
  /** e.g. "Week 41, 6–12 October 2026"; null while loading. */
  label: string | null;
  isThisWeek: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onThisWeek: () => void;
};

/** "Java 46, 9–15 nëntor 2026" → "Java 46 · 9–15 nëntor 2026" (display only). */
const shown = (label: string) => label.replace(/^(\S+ \d+), /, '$1 · ');

/**
 * The week beside the page title: ‹ the week › in one white pill, and
 * "Kjo javë" after it once you have stepped back.
 */
const WeekPicker = ({
  label,
  isThisWeek,
  onPrevious,
  onNext,
  onThisWeek,
}: WeekPickerProps) => (
  <Box className='flex flex-wrap items-center gap-2 sm:ml-3'>
    <Box className='flex items-center gap-1 rounded-[15px] bg-surface p-1 shadow-card dark:ring-1 dark:ring-line'>
      <Tooltip label='Java e kaluar'>
        <ActionIcon
          variant='subtle'
          size={36}
          radius={11}
          aria-label='Java e kaluar'
          onClick={onPrevious}
          className='!text-secondary hover:!bg-surface-hover'
        >
          <IconChevronLeft size={18} />
        </ActionIcon>
      </Tooltip>
      <Text className='min-w-[180px] px-1 text-center text-[15px] font-bold tabular-nums text-default'>
        {label ? shown(label) : '…'}
      </Text>
      <Tooltip label='Java tjetër'>
        <ActionIcon
          variant='subtle'
          size={36}
          radius={11}
          aria-label='Java tjetër'
          disabled={isThisWeek}
          onClick={onNext}
          className='!text-secondary hover:!bg-surface-hover disabled:!bg-transparent disabled:!text-tertiary'
        >
          <IconChevronRight size={18} />
        </ActionIcon>
      </Tooltip>
    </Box>
    {!isThisWeek && (
      <Button size='compact-sm' variant='subtle' onClick={onThisWeek}>
        Kjo javë
      </Button>
    )}
  </Box>
);

export default WeekPicker;
