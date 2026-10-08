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
 * A large modal, full screen on phones, with room under the notch. Forms
 * use it through FormModal; sheets that only show something put their
 * button in a SheetFooter.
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
      fullScreen={isMobile}
      classNames={{
        title: 'text-xl font-bold text-default',
        header: 'pt-[max(1rem,env(safe-area-inset-top))]',
        body: 'pb-0',
      }}
      closeButtonProps={{ 'aria-label': 'Mbyll', size: 'xl' }}
    >
      {children}
    </Modal>
  );
};

/**
 * The buttons at the bottom of a sheet. On phones they stick to the
 * bottom, above the iPhone's home indicator, so they stay reachable while
 * typing or scrolling. With `summary` the sentence sits above the buttons
 * and the whole footer sticks on every screen, so the user always sees
 * what will happen next to the button that does it.
 */
export const SheetFooter = ({
  children,
  summary,
}: {
  children: ReactNode;
  summary?: ReactNode;
}) =>
  summary ? (
    <Box className='sticky bottom-0 z-10 -mx-4 mt-6 border-t border-line bg-surface px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3'>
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
      <Box className='flex flex-col-reverse gap-3 sm:flex-row sm:justify-end'>
        {children}
      </Box>
    </Box>
  ) : (
    <Box className='sticky bottom-0 z-10 -mx-4 mt-6 flex flex-col-reverse gap-3 border-t border-line bg-surface px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:static sm:mx-0 sm:flex-row sm:justify-end sm:border-0 sm:px-0'>
      {children}
    </Box>
  );
