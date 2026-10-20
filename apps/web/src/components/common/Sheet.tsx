import { Box, Modal, Text } from '@mantine/core';
import { IconInfoCircle } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { useIsMobile } from '@/hooks';

type SheetProps = {
  opened: boolean;
  onClose: () => void;
  title: string;
  size?: string;
  children: ReactNode;
};

/**
 * A modal in DP-Admin's style (12px corners, a quiet title, the fields,
 * the buttons on the right under a line), full screen on phones with room
 * under the notch. Forms use it through FormModal; sheets that only show
 * something put their button in a SheetFooter.
 */
export const Sheet = ({
  opened,
  onClose,
  title,
  size = 'lg',
  children,
}: SheetProps) => {
  const isMobile = useIsMobile();
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={title}
      size={size}
      centered
      radius={12}
      fullScreen={isMobile}
      // DP-Admin's dialogs: slide up on a phone, fade up elsewhere.
      transitionProps={{
        transition: isMobile ? 'slide-up' : 'fade-up',
        duration: 300,
      }}
      classNames={{
        title: 'text-base font-medium text-default',
        header: 'pt-[max(1rem,env(safe-area-inset-top))]',
        body: 'pb-0',
      }}
      closeButtonProps={{ 'aria-label': 'Mbyll' }}
    >
      {children}
    </Modal>
  );
};

/**
 * The buttons at the bottom of a sheet, 40px high: "Anulo" on the left,
 * the action on the right. On phones they stick to the bottom, just above the app's
 * own bottom buttons, so they stay reachable while typing or scrolling. With `summary` the sentence sits above the buttons
 * and the whole footer sticks on every screen, so the user always sees
 * what will happen next to the button that does it.
 */
export const SheetFooter = ({
  children,
  summary,
}: {
  children: ReactNode;
  summary?: ReactNode;
}) => (
  <>
    {/* The gap above; on phones the footer then drops to the bottom. */}
    <span aria-hidden className='block h-5 shrink-0' />
    {summary ? (
      <Box className='sticky bottom-0 z-10 -mx-4 mt-auto border-t border-line bg-surface px-4 pt-3 pb-[max(0.75rem,calc(env(safe-area-inset-bottom)-var(--app-bar-bottom,0px)))]'>
        <Box
          aria-live='polite'
          className='mb-3 flex items-start gap-2 text-base font-medium text-default'
        >
          <IconInfoCircle
            size={22}
            aria-hidden
            className='mt-0.5 shrink-0 text-primary-fg'
          />
          <Text component='div' className='min-w-0 text-base'>
            {summary}
          </Text>
        </Box>
        <Box className='flex items-center justify-between gap-3 sm:justify-end [&_.mantine-Button-root]:h-10 [&_.mantine-Button-root]:px-5 [&_.mantine-Button-root]:text-sm'>
          {children}
        </Box>
      </Box>
    ) : (
      <Box className='sticky bottom-0 z-10 -mx-4 mt-auto flex items-center justify-between gap-3 border-t border-line bg-surface px-4 pt-3 pb-[max(0.75rem,calc(env(safe-area-inset-bottom)-var(--app-bar-bottom,0px)))] sm:static sm:mx-0 sm:justify-end sm:px-0 sm:pt-4 sm:pb-4 [&_.mantine-Button-root]:h-10 [&_.mantine-Button-root]:px-5 [&_.mantine-Button-root]:text-sm'>
        {children}
      </Box>
    )}
  </>
);
