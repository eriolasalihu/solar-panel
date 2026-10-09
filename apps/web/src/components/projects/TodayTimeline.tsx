import { Box, Button, Text, UnstyledButton } from '@mantine/core';
import {
  IconCalendarOff,
  IconCalendarPlus,
  IconChevronRight,
} from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, Panel } from '@/components/common';
import {
  PROJECT_ACTIONS,
  TODAY_TONE_TO_TONE,
  TONE_DOT_CLASSES,
} from '@/config';
import type { ITodayItem } from '@/interfaces';
import { projectPath } from '@/routes/paths';

type TodayTimelineProps = {
  items: ITodayItem[];
  onAddToPlan: () => void;
};

const ROW_CLASS =
  'flex min-h-[44px] w-full items-center gap-3 rounded-lg px-2 py-2 text-left';

/** A line opens its project when it has one. */
const Row = ({ item, children }: { item: ITodayItem; children: ReactNode }) =>
  item.projectId === null ? (
    <Box className={ROW_CLASS}>{children}</Box>
  ) : (
    <UnstyledButton
      component={Link}
      to={projectPath(item.projectId)}
      className={`${ROW_CLASS} transition-colors hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary`}
    >
      {children}
      <IconChevronRight
        size={16}
        aria-hidden
        className='shrink-0 text-tertiary'
      />
    </UnstyledButton>
  );

/**
 * "Sot": today's plan, deadlines and late projects, by hour. Each line is
 * a quiet row: the hour as a small chip, a dot in the item's colour, the
 * title over a muted detail.
 */
const TodayTimeline = ({ items, onAddToPlan }: TodayTimelineProps) => (
  <Panel
    title='Sot'
    compact
    action={
      <Button
        size='sm'
        variant='light'
        leftSection={<IconCalendarPlus size={16} aria-hidden />}
        onClick={onAddToPlan}
      >
        {PROJECT_ACTIONS.addToPlan}
      </Button>
    }
    footer='Lista krijohet vetë nga afatet dhe planet e projekteve.'
  >
    {items.length === 0 ? (
      <EmptyState icon={IconCalendarOff} compact>
        Sot nuk ka asgjë të planifikuar.
      </EmptyState>
    ) : (
      <Box component='ol' className='-mx-2 flex flex-col divide-y divide-line'>
        {items.map((item) => (
          <Box component='li' key={item.key}>
            <Row item={item}>
              <Text className='w-14 shrink-0 rounded-md bg-surface-muted py-0.5 text-center text-xs font-semibold tabular-nums text-default'>
                {item.time ?? '–'}
              </Text>
              <span
                aria-hidden
                className={`h-2 w-2 shrink-0 rounded-full ${TONE_DOT_CLASSES[TODAY_TONE_TO_TONE[item.tone]]}`}
              />
              <Box className='min-w-0 flex-1'>
                <Text className='text-sm font-medium text-default'>
                  {item.title}
                </Text>
                <Text className='text-xs text-secondary'>{item.detail}</Text>
              </Box>
            </Row>
          </Box>
        ))}
      </Box>
    )}
  </Panel>
);

export default TodayTimeline;
