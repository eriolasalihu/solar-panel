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
  className,
}: EmptyStateProps) => (
  <Card muted padding='md' className={className}>
    <Box className='flex items-start gap-3'>
      {icon && <IconTile icon={icon} tone='neutral' />}
      <Box className='min-w-0 flex-1'>
        {title && (
          <Text className='text-lg font-semibold text-default'>{title}</Text>
        )}
        <Text
          component='div'
          className={cx('text-base text-secondary', Boolean(title) && 'mt-1')}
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
