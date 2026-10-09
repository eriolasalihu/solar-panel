import { Box, Text, UnstyledButton } from '@mantine/core';
import { Link } from 'react-router-dom';
import { Panel } from '@/components/common';
import { eventTone, TONE_CLASSES } from '@/config';
import type { IWeekDay } from '@/interfaces';
import { projectPath } from '@/routes/paths';

/** One day of the week: its label and the planned work, as small chips. */
const DayCard = ({ day }: { day: IWeekDay }) => (
  <Box
    aria-current={day.isToday ? 'date' : undefined}
    className={`flex w-[70%] shrink-0 snap-start flex-col gap-1.5 rounded-xl p-2.5 ring-1 sm:w-[40%] md:w-auto ${
      day.isToday
        ? 'bg-accent-soft ring-2 ring-accent'
        : 'bg-surface-muted ring-line'
    }`}
  >
    <Text className='text-sm font-semibold text-default'>
      {day.label}
      {day.isToday && (
        <span className='text-xs font-medium text-accent-fg'> · sot</span>
      )}
    </Text>
    {day.items.length === 0 ? (
      <Text className='text-xs text-secondary'>Asgjë e planifikuar.</Text>
    ) : (
      day.items.map((item) => (
        <UnstyledButton
          key={item.eventId}
          component={Link}
          to={projectPath(item.projectId)}
          className={`flex min-h-[32px] items-center rounded-lg px-2 py-1 text-xs font-medium ring-1 transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${TONE_CLASSES[eventTone(item)]}`}
        >
          {item.time && (
            <span className='mr-1 font-semibold tabular-nums'>{item.time}</span>
          )}
          {item.title}
        </UnstyledButton>
      ))
    )}
  </Box>
);

/**
 * "Kjo javë": Monday to Friday side by side on a wide screen; on a phone
 * a strip of compact day cards to swipe through.
 */
const WeekStrip = ({ week }: { week: IWeekDay[] }) => (
  <Panel title='Kjo javë' compact>
    <Box className='-mx-3 flex snap-x snap-mandatory gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:-mx-4 sm:px-4 md:mx-0 md:grid md:grid-cols-5 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden'>
      {week.map((day) => (
        <DayCard key={day.date} day={day} />
      ))}
    </Box>
  </Panel>
);

export default WeekStrip;
