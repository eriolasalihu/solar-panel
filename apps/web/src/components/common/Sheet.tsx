import { Box, Modal, Text } from '@mantine/core';
import { IconInfoCircle } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { useIsMobile } from '@/hooks';

type SheetProps = {
  opened: boolean;
  onClose: () => void;
  title: string;
  /** A small line over the title ("Raport nga terreni · Demo"). */
  eyebrow?: string | null;
  size?: string;
  children: ReactNode;
};

/**
 * A modal in the app's style (22px corners, a strong title, the fields,
 * the buttons on the right under a line), full screen on phones with room
 * under the notch. Forms use it through FormModal; sheets that only show
 * something put their button in a SheetFooter.
 */
export const Sheet = ({
  opened,
  onClose,
  title,
  eyebrow,
  size = 'lg',
  children,
}: SheetProps) => {
  const isMobile = useIsMobile();
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={
        eyebrow ? (
          <>
            <span className='block text-[13px] font-medium text-secondary'>
              {eyebrow}
            </span>
            {title}
          </>
        ) : (
          title
        )
      }
      size={size}
      fullScreen={isMobile}
      // 28px around the content; a phone's full screen keeps 16px.
      padding={isMobile ? 16 : 28}
      // Corners, centring, the fade-up and the title's look come from the
      // theme's Modal defaults; a phone gets the full screen sliding up.
      transitionProps={
        isMobile ? { transition: 'slide-up', duration: 300 } : undefined
      }
      classNames={{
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
 * The buttons at the bottom of a sheet, 44px high: "Anulo" on the left,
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
    <span aria-hidden className='block h-6 shrink-0' />
    {summary ? (
      <Box className='sticky bottom-0 z-10 -mx-[var(--mb-padding)] mt-auto border-t border-line bg-surface px-[var(--mb-padding)] pt-3 pb-[max(0.75rem,calc(env(safe-area-inset-bottom)-var(--app-bar-bottom,0px)))]'>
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
        <Box className='flex items-center justify-between gap-3 sm:justify-end [&_.mantine-Button-root]:px-5'>
          {children}
        </Box>
      </Box>
    ) : (
      <Box className='sticky bottom-0 z-10 -mx-4 mt-auto flex items-center justify-between gap-3 border-t border-line bg-surface px-4 pt-3 pb-[max(0.75rem,calc(env(safe-area-inset-bottom)-var(--app-bar-bottom,0px)))] sm:static sm:mx-0 sm:justify-end sm:px-0 sm:pt-5 sm:pb-7 [&_.mantine-Button-root]:px-5'>
        {children}
      </Box>
    )}
  </>
);
