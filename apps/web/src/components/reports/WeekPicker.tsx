import { ActionIcon, Button, Group, Text, Tooltip } from '@mantine/core';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';

type WeekPickerProps = {
  /** e.g. "Week 41, 6–12 October 2026"; null while loading. */
  label: string | null;
  isThisWeek: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onThisWeek: () => void;
};

const WeekPicker = ({
  label,
  isThisWeek,
  onPrevious,
  onNext,
  onThisWeek,
}: WeekPickerProps) => (
  <Group mt='md' gap='xs'>
    <Tooltip label='Java e kaluar'>
      <ActionIcon
        variant='default'
        aria-label='Java e kaluar'
        onClick={onPrevious}
      >
        <IconChevronLeft size={16} />
      </ActionIcon>
    </Tooltip>
    <Text className='min-w-[180px] text-center text-sm font-medium text-default'>
      {label ?? '…'}
    </Text>
    <Tooltip label='Java tjetër'>
      <ActionIcon
        variant='default'
        aria-label='Java tjetër'
        disabled={isThisWeek}
        onClick={onNext}
      >
        <IconChevronRight size={16} />
      </ActionIcon>
    </Tooltip>
    {!isThisWeek && (
      <Button size='compact-sm' variant='subtle' onClick={onThisWeek}>
        Kjo javë
      </Button>
    )}
  </Group>
);

export default WeekPicker;
