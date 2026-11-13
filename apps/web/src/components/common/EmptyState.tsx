import { Box, Text } from '@mantine/core';
import { IconInbox, type Icon } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { cx } from './cx';
import IconTile from './IconTile';

type EmptyStateProps = {
  /** The tile's icon; a tray (nothing here yet) by default. */
  icon?: Icon;
  title?: ReactNode;
  /** What is missing and, ideally, what to do next. */
  children: ReactNode;
  /** The button(s) that do that next step. */
  action?: ReactNode;
  /** Inside panels, lists and tabs: less room, 14px text. */
  compact?: boolean;
  className?: string;
};

/**
 * THE empty state, the same everywhere: centred on a dashed outline, an
 * icon in a soft tile, an optional bold title, one plain sentence on why
 * nothing shows, and the button for the next step when there is one.
 */
const EmptyState = ({
  icon = IconInbox,
  title,
  children,
  action,
  compact = false,
  className,
}: EmptyStateProps) => (
  <Box
    className={cx(
      'flex flex-col items-center rounded-tile border border-dashed border-line-strong text-center',
      compact ? 'gap-2 px-4 py-6' : 'gap-3 px-6 py-10',
      className,
    )}
  >
    <IconTile icon={icon} tone='neutral' size={compact ? 'md' : 'lg'} />
    <Box className='max-w-md'>
      {title && (
        <Text
          className={cx(
            'font-semibold text-default',
            compact ? 'text-sm' : 'text-base',
          )}
        >
          {title}
        </Text>
      )}
      <Text
        component='div'
        className={cx(
          'text-secondary',
          compact ? 'text-sm' : 'text-sm sm:text-base',
          Boolean(title) && 'mt-1',
        )}
      >
        {children}
      </Text>
    </Box>
    {action && (
      <Box className='mt-1 flex w-full flex-col justify-center gap-2 sm:w-auto sm:flex-row'>
        {action}
      </Box>
    )}
  </Box>
);

export default EmptyState;
