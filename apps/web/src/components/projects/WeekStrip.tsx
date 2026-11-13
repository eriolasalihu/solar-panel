import { Box, Button, Text, UnstyledButton } from '@mantine/core';
import { IconCalendarPlus } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { SectionHeader } from '@/components/common';
import { eventTone, PROJECT_ACTIONS, TONE_CLASSES } from '@/config';
import type { IWeekDay } from '@/interfaces';
import { projectPath } from '@/routes/paths';

/** One day of the week: its label and the planned work, as small chips. */
const DayCard = ({ day }: { day: IWeekDay }) => (
  <Box
    aria-current={day.isToday ? 'date' : undefined}
    className={`flex w-[70%] shrink-0 snap-start flex-col gap-2 rounded-card-sm p-4 sm:w-[40%] lg:w-auto lg:p-[18px] ${
      day.isToday
        ? 'bg-navy'
        : 'bg-surface shadow-card dark:ring-1 dark:ring-line'
    }`}
  >
    <Text
      className={`text-body font-bold ${day.isToday ? 'text-on-primary' : 'text-default'}`}
    >
      {day.label}
      {day.isToday && <span className='text-on-navy'> · sot</span>}
    </Text>
    {day.items.length === 0 ? (
      <Text
        className={`text-sub ${day.isToday ? 'text-on-navy' : 'text-secondary'}`}
      >
        Asgjë e planifikuar.
      </Text>
    ) : (
      day.items.map((item) => (
        <UnstyledButton
          key={item.eventId}
          component={Link}
          to={projectPath(item.projectId)}
          className={`flex min-h-[36px] items-center rounded-[10px] px-2.5 py-1.5 text-[13px] font-medium leading-snug transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${TONE_CLASSES[eventTone(item)]}`}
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
 * a strip of day cards to swipe through. No card around it: the day
 * cards are the surfaces, and today's is filled navy.
 */
const WeekStrip = ({
  week,
  onAddToPlan,
}: {
  week: IWeekDay[];
  onAddToPlan: () => void;
}) => (
  <Box component='section' aria-labelledby='week-heading'>
    <SectionHeader
      id='week-heading'
      title='Kjo javë'
      action={
        <Button
          variant='default'
          leftSection={<IconCalendarPlus size={18} aria-hidden />}
          onClick={onAddToPlan}
        >
          {PROJECT_ACTIONS.addToPlan}
        </Button>
      }
      order={3}
      className='mb-3'
    />
    <Box className='-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-5 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-5 lg:gap-[18px] lg:overflow-visible lg:px-0 lg:pb-0 [&::-webkit-scrollbar]:hidden'>
      {week.map((day) => (
        <DayCard key={day.date} day={day} />
      ))}
    </Box>
  </Box>
);

export default WeekStrip;
