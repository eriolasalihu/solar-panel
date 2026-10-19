import { Box, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconCheck, IconX } from '@tabler/icons-react';

type ToastTone = 'success' | 'danger';

/** A one-click button in the toast, e.g. "Zhbëj" after a save. */
export type ToastAction = { label: string; onClick: () => void };

// A toast with a button stays longer, so there is time to reach it.
const AUTO_CLOSE_MS = 4000;
const AUTO_CLOSE_WITH_ACTION_MS = 8000;
const AUTO_CLOSE_ERROR_MS = 6000;

/**
 * Every toast of the app: a dark pill at the bottom centre (where the
 * eye is after a click, and the thumb on a phone), a round icon, the
 * sentence, and a yellow "Zhbëj" when the change can be undone.
 * Errors look the same with a red icon and stay a little longer.
 */
const useNotification = () => {
  const show = (
    tone: ToastTone,
    message: string,
    title?: string,
    action?: ToastAction,
  ) => {
    const id = notifications.show({
      message: (
        <Box className='flex items-center gap-3'>
          <span
            className={
              tone === 'success'
                ? 'flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-success-solid text-white'
                : 'flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-danger-solid text-white'
            }
          >
            {tone === 'success' ? (
              <IconCheck size={14} stroke={3} aria-hidden />
            ) : (
              <IconX size={14} stroke={3} aria-hidden />
            )}
          </span>
          <Text component='div' className='min-w-0 flex-1 text-sm text-on-navy'>
            {title && <span className='font-semibold'>{title} · </span>}
            {message}
          </Text>
          {action && (
            <button
              type='button'
              // Closed first, so a second click can't run it twice.
              onClick={() => {
                notifications.hide(id);
                action.onClick();
              }}
              className='shrink-0 rounded-full bg-accent px-3.5 py-1 text-sm font-semibold text-on-accent transition hover:brightness-95'
            >
              {action.label}
            </button>
          )}
        </Box>
      ),
      position: 'bottom-center',
      withCloseButton: false,
      radius: 'xl',
      autoClose:
        tone === 'danger'
          ? AUTO_CLOSE_ERROR_MS
          : action
            ? AUTO_CLOSE_WITH_ACTION_MS
            : AUTO_CLOSE_MS,
      classNames: {
        root: '!bg-navy !py-2.5 !pl-3 !pr-2.5 shadow-xl ring-1 ring-black/10 before:!hidden mx-auto !w-fit max-w-[min(560px,calc(100vw-32px))] mb-[env(safe-area-inset-bottom)]',
        body: '!mr-0',
        description: '!text-on-navy',
      },
    });
  };

  return {
    success: (message: string, title?: string, action?: ToastAction) =>
      show('success', message, title, action),
    error: (message: string, title?: string) => show('danger', message, title),
  };
};

export default useNotification;
