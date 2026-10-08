import { notifications } from '@mantine/notifications';
import { IconCheck, IconX } from '@tabler/icons-react';
import { createElement } from 'react';
import { toneToMantine } from '@/config';

type ToastTone = 'success' | 'danger';

// Trimmed-down version of DP-Admin's useNotification.
const useNotification = () => {
  const show = (tone: ToastTone, message: string, title?: string) => {
    notifications.show({
      title,
      message,
      color: toneToMantine(tone),
      icon: createElement(tone === 'success' ? IconCheck : IconX, {
        size: 20,
      }),
      position: 'top-right',
      radius: 'md',
      autoClose: 4000,
    });
  };

  return {
    success: (message: string, title?: string) =>
      show('success', message, title),
    error: (message: string, title?: string) => show('danger', message, title),
  };
};

export default useNotification;
