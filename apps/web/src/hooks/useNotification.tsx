import { Button, Group, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconCheck, IconX } from '@tabler/icons-react';
import { toneToMantine } from '@/config';

type ToastTone = 'success' | 'danger';

/** A one-click button in the toast, e.g. "Zhbëj" after a save. */
export type ToastAction = { label: string; onClick: () => void };

// A toast with a button stays longer, so there is time to reach it.
const AUTO_CLOSE_MS = 4000;
const AUTO_CLOSE_WITH_ACTION_MS = 8000;

// Trimmed-down version of DP-Admin's useNotification.
const useNotification = () => {
  const show = (
    tone: ToastTone,
    message: string,
    title?: string,
    action?: ToastAction,
  ) => {
    const id = notifications.show({
      title,
      message: action ? (
        <Group gap='sm' wrap='nowrap' justify='space-between'>
          <Text className='text-sm'>{message}</Text>
          <Button
            size='xs'
            variant='light'
            className='shrink-0'
            // Closed first, so a second click can't run it twice.
            onClick={() => {
              notifications.hide(id);
              action.onClick();
            }}
          >
            {action.label}
          </Button>
        </Group>
      ) : (
        message
      ),
      color: toneToMantine(tone),
      icon: tone === 'success' ? <IconCheck size={20} /> : <IconX size={20} />,
      position: 'top-right',
      radius: 'md',
      autoClose: action ? AUTO_CLOSE_WITH_ACTION_MS : AUTO_CLOSE_MS,
    });
  };

  return {
    success: (message: string, title?: string, action?: ToastAction) =>
      show('success', message, title, action),
    error: (message: string, title?: string) => show('danger', message, title),
  };
};

export default useNotification;
