import {
  ActionIcon,
  Box,
  Button,
  Indicator,
  Popover,
  ScrollArea,
  Text,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconBell, IconChecks } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '@/api/queries';
import { Callout } from '@/components/common';
import { STOCK_LOAD_ERRORS } from '@/config';
import type { INotification } from '@/interfaces';
import NotificationItem from './NotificationItem';

/** The header bell: unread count, the latest 30, polled every 30 s. */
const NotificationsBell = () => {
  const [opened, { toggle, close }] = useDisclosure(false);
  const { data, isLoading, isError } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const navigate = useNavigate();

  const unread = data?.unreadCount ?? 0;
  const items = data?.items ?? [];

  const openNotification = (notification: INotification) => {
    if (notification.readAt === null) markRead.mutate(notification.id);
    close();
    if (notification.link) void navigate(notification.link);
  };

  return (
    <Popover
      opened={opened}
      onChange={(next) => !next && close()}
      position='bottom-end'
      width={420}
      shadow='md'
      radius='md'
      withinPortal
    >
      <Popover.Target>
        <Indicator
          label={unread > 99 ? '99+' : unread}
          size={22}
          color='danger'
          offset={6}
          disabled={unread === 0}
          className='text-sm font-bold'
        >
          <ActionIcon
            variant='subtle'
            color='dark'
            size={48}
            radius='xl'
            onClick={toggle}
            aria-label={
              unread > 0 ? `Njoftimet, ${unread} të palexuara` : 'Njoftimet'
            }
            aria-expanded={opened}
          >
            <IconBell size={28} />
          </ActionIcon>
        </Indicator>
      </Popover.Target>
      <Popover.Dropdown className='max-w-[calc(100vw-1.5rem)] p-0'>
        <Box className='flex flex-col gap-3 border-b border-line p-4'>
          <Text className='text-xl font-bold text-default'>
            Njoftimet
            {unread > 0 && (
              <span className='ml-2 text-base font-medium text-secondary'>
                ({unread} të palexuara)
              </span>
            )}
          </Text>
          {unread > 0 && (
            <Button
              size='md'
              variant='light'
              leftSection={<IconChecks size={20} aria-hidden />}
              loading={markAllRead.isPending}
              onClick={() => markAllRead.mutate()}
            >
              Shëno të gjitha si të lexuara
            </Button>
          )}
        </Box>
        <ScrollArea.Autosize mah={480} type='auto'>
          <Box className='flex flex-col gap-1 p-2'>
            {isLoading ? (
              <Text className='p-3 text-base text-secondary'>
                Duke u ngarkuar…
              </Text>
            ) : isError ? (
              <Callout tone='danger' role='alert'>
                {STOCK_LOAD_ERRORS.notifications}
              </Callout>
            ) : items.length === 0 ? (
              <Text className='p-3 text-base text-secondary'>
                Nuk keni asnjë njoftim. Kur dikush kërkon material ose ju
                përgjigjet, do ta shihni këtu.
              </Text>
            ) : (
              items.map((n) => (
                <NotificationItem
                  key={n.id}
                  notification={n}
                  onOpen={openNotification}
                />
              ))
            )}
          </Box>
        </ScrollArea.Autosize>
      </Popover.Dropdown>
    </Popover>
  );
};

export default NotificationsBell;
