import { notifications } from '@mantine/notifications';
import { IconCheck, IconX } from '@tabler/icons-react';
import { createElement } from 'react';

// Trimmed-down version of DP-Admin's useNotification.
const useNotification = () => {
  const show = (color: 'green' | 'red', message: string, title?: string) => {
    notifications.show({
      title,
      message,
      color,
      icon: createElement(color === 'green' ? IconCheck : IconX, {
        size: 20,
      }),
      position: 'top-right',
      radius: 'md',
      autoClose: 4000,
    });
  };

  return {
    success: (message: string, title?: string) => show('green', message, title),
    error: (message: string, title?: string) => show('red', message, title),
  };
};

export default useNotification;
