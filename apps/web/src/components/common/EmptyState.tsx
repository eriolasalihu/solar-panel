import { Box, Text } from '@mantine/core';
import type { Icon } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import Card from './Card';
import { cx } from './cx';
import IconTile from './IconTile';

type EmptyStateProps = {
  icon?: Icon;
  title?: ReactNode;
  /** What is missing and, ideally, what to do next. */
  children: ReactNode;
  /** The button(s) that do that next step. */
  action?: ReactNode;
  /** The admin's denser size: small icon, 14px text, less padding. */
  compact?: boolean;
  className?: string;
};

/**
 * In place of an empty list: says plainly why nothing shows and offers the
 * next step. The one empty state for every module.
 */
const EmptyState = ({
  icon,
  title,
  children,
  action,
  compact = false,
  className,
}: EmptyStateProps) => (
  <Card muted padding={compact ? 'sm' : 'md'} className={className}>
    <Box className={cx('flex gap-3', compact ? 'items-center' : 'items-start')}>
      {icon && (
        <IconTile icon={icon} tone='neutral' size={compact ? 'sm' : 'md'} />
      )}
      <Box className='min-w-0 flex-1'>
        {title && (
          <Text
            className={cx(
              'font-semibold text-default',
              compact ? 'text-sm' : 'text-lg',
            )}
          >
            {title}
          </Text>
        )}
        <Text
          component='div'
          className={cx(
            'text-secondary',
            compact ? 'text-sm' : 'text-base',
            Boolean(title) && (compact ? 'mt-0.5' : 'mt-1'),
          )}
        >
          {children}
        </Text>
      </Box>
    </Box>
    {action && (
      <Box className='mt-4 flex w-full flex-col gap-3 sm:w-auto sm:flex-row'>
        {action}
      </Box>
    )}
  </Card>
);

export default EmptyState;
