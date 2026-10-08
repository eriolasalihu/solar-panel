import { Box, Text, UnstyledButton } from '@mantine/core';
import type { INotification } from '@/interfaces';
import { formatDayLabel } from '@/utils';

type NotificationItemProps = {
  notification: INotification;
  onOpen: (notification: INotification) => void;
};

/** One row of the bell's list; unread ones are bold, tinted, with a dot. */
const NotificationItem = ({ notification, onOpen }: NotificationItemProps) => {
  const unread = notification.readAt === null;
  return (
    <UnstyledButton
      onClick={() => onOpen(notification)}
      className={`flex min-h-[56px] w-full gap-3 rounded-xl px-3 py-3 text-left hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
        unread ? 'bg-primary-soft' : ''
      }`}
    >
      <span
        aria-hidden
        className={`mt-2 h-3 w-3 shrink-0 rounded-full ${unread ? 'bg-primary' : 'bg-transparent'}`}
      />
      <Box className='min-w-0 flex-1'>
        <Text
          className={`text-base text-default ${unread ? 'font-bold' : 'font-medium'}`}
        >
          {unread && <span className='sr-only'>E palexuar: </span>}
          {notification.title}
        </Text>
        {notification.body && (
          <Text className='line-clamp-3 text-base text-secondary'>
            {notification.body}
          </Text>
        )}
        <Text className='mt-1 text-sm text-secondary'>
          {formatDayLabel(notification.createdAt, { time: true })}
        </Text>
      </Box>
    </UnstyledButton>
  );
};

export default NotificationItem;
