import { Box, Button, Text, UnstyledButton } from '@mantine/core';
import { IconCalendarPlus } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Panel } from '@/components/common';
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
  'flex min-h-[56px] w-full items-start gap-3 rounded-xl px-2 py-3 text-left';

/** A line opens its project when it has one. */
const Row = ({ item, children }: { item: ITodayItem; children: ReactNode }) =>
  item.projectId === null ? (
    <Box className={ROW_CLASS}>{children}</Box>
  ) : (
    <UnstyledButton
      component={Link}
      to={projectPath(item.projectId)}
      className={`${ROW_CLASS} hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary`}
    >
      {children}
    </UnstyledButton>
  );

/** "Sot": today's plan, deadlines and late projects, by hour. */
const TodayTimeline = ({ items, onAddToPlan }: TodayTimelineProps) => (
  <Panel
    title='Sot'
    action={
      <Button
        size='md'
        variant='light'
        fullWidth
        leftSection={<IconCalendarPlus size={20} aria-hidden />}
        onClick={onAddToPlan}
      >
        {PROJECT_ACTIONS.addToPlan}
      </Button>
    }
    footer='Lista krijohet vetë nga afatet dhe planet e projekteve.'
  >
    {items.length === 0 ? (
      <Text className='text-lg text-secondary'>
        Sot nuk ka asgjë të planifikuar.
      </Text>
    ) : (
      <Box component='ol' className='-mx-2 flex flex-col'>
        {items.map((item) => (
          <Box component='li' key={item.key}>
            <Row item={item}>
              <Text className='w-14 shrink-0 pt-0.5 text-base font-bold tabular-nums text-default'>
                {item.time ?? '–'}
              </Text>
              <span
                aria-hidden
                className={`mt-2 h-3 w-3 shrink-0 rounded-full ${TONE_DOT_CLASSES[TODAY_TONE_TO_TONE[item.tone]]}`}
              />
              <Box className='min-w-0 flex-1'>
                <Text className='text-base font-semibold text-default'>
                  {item.title}
                </Text>
                <Text className='text-base text-secondary'>{item.detail}</Text>
              </Box>
            </Row>
          </Box>
        ))}
      </Box>
    )}
  </Panel>
);

export default TodayTimeline;
