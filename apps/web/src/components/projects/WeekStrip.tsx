import { Box, Text, UnstyledButton } from '@mantine/core';
import { Link } from 'react-router-dom';
import { Panel } from '@/components/common';
import { eventTone, TONE_CLASSES } from '@/config';
import type { IWeekDay } from '@/interfaces';
import { projectPath } from '@/routes/paths';

/** One day of the week: its label and the planned work, as chips. */
const DayCard = ({ day }: { day: IWeekDay }) => (
  <Box
    aria-current={day.isToday ? 'date' : undefined}
    className={`flex w-[78%] shrink-0 snap-start flex-col gap-2 rounded-2xl p-3 ring-1 sm:w-[45%] md:w-auto ${
      day.isToday
        ? 'bg-accent-soft ring-2 ring-accent'
        : 'bg-surface-muted ring-line'
    }`}
  >
    <Text className='text-base font-bold text-default'>
      {day.label}
      {day.isToday && (
        <span className='font-medium text-accent-fg'> · sot</span>
      )}
    </Text>
    {day.items.length === 0 ? (
      <Text className='text-sm text-secondary'>Asgjë e planifikuar.</Text>
    ) : (
      day.items.map((item) => (
        <UnstyledButton
          key={item.eventId}
          component={Link}
          to={projectPath(item.projectId)}
          className={`flex min-h-[44px] items-center rounded-xl px-3 py-2 text-sm font-medium ring-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${TONE_CLASSES[eventTone(item)]}`}
        >
          {item.time && <span className='mr-1 font-bold'>{item.time}</span>}
          {item.title}
        </UnstyledButton>
      ))
    )}
  </Box>
);

/**
 * "Kjo javë": Monday to Friday side by side on a wide screen; on a phone
 * a strip of day cards to swipe through.
 */
const WeekStrip = ({ week }: { week: IWeekDay[] }) => (
  <Panel title='Kjo javë'>
    <Box className='-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-5 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden'>
      {week.map((day) => (
        <DayCard key={day.date} day={day} />
      ))}
    </Box>
  </Panel>
);

export default WeekStrip;
