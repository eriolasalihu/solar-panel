import { Text, UnstyledButton } from '@mantine/core';
import { isToday, parseISO } from 'date-fns';
import { EVENT_STATUS_LOOKS, eventTone, TONE_CLASSES } from '@/config';
import { ProjectEventStatus, type IProjectEvent } from '@/interfaces';
import { formatDate } from '@/utils';

type EventTileProps = {
  event: IProjectEvent;
  onOpen: () => void;
};

/**
 * A day of the plan: date, title and how it went, tinted by status (done
 * green, problem red); today gets an amber ring. Tapping it edits it.
 */
const EventTile = ({ event, onOpen }: EventTileProps) => {
  const today = isToday(parseISO(event.date));
  const status = EVENT_STATUS_LOOKS[event.status];
  return (
    <UnstyledButton
      onClick={onOpen}
      aria-label={`${event.title}, ${formatDate(event.date, 'd MMMM')}, ${status.label}. Ndrysho`}
      className={`flex min-h-[72px] w-full flex-col items-start gap-0.5 rounded-lg p-2.5 text-left ring-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${TONE_CLASSES[eventTone(event)]} ${
        today ? 'ring-2 ring-accent' : ''
      }`}
    >
      <Text className='text-xs font-semibold'>
        {today ? 'Sot' : formatDate(event.date, 'EEE dd.MM')}
        {event.time && ` · ${event.time}`}
      </Text>
      <Text className='text-sm font-semibold'>{event.title}</Text>
      {event.status !== ProjectEventStatus.PLANNED && (
        <Text className='flex items-center gap-1 text-xs'>
          <status.icon size={14} aria-hidden />
          {status.label}
        </Text>
      )}
    </UnstyledButton>
  );
};

export default EventTile;
