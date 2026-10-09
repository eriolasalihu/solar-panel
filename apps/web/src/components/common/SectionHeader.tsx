import { Box, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { cx } from './cx';

type SectionHeaderSize = 'sm' | 'md' | 'lg';

type SectionHeaderProps = {
  title: ReactNode;
  /** One plain sentence under the title. */
  description?: ReactNode;
  /** Right of the title (wraps below on narrow screens), e.g. a button. */
  action?: ReactNode;
  /** Heading level; 2 by default. */
  order?: 2 | 3 | 4;
  /** sm: card titles · md (default): page sections · lg: Panel titles. */
  size?: SectionHeaderSize;
  /** Put on the heading, for the section's `aria-labelledby`. */
  id?: string;
  className?: string;
};

const TITLE: Record<SectionHeaderSize, string> = {
  sm: 'text-base font-semibold',
  md: 'text-lg font-semibold',
  lg: 'text-xl font-bold',
};

/**
 * The heading of a block: title, optional sentence, optional action on the
 * same row. Use it wherever a section/card needs a real heading (not
 * SectionLabel, which is only a small overline).
 */
const SectionHeader = ({
  title,
  description,
  action,
  order = 2,
  size = 'md',
  id,
  className,
}: SectionHeaderProps) => (
  <Box
    className={cx(
      'flex min-h-[44px] flex-wrap items-center justify-between gap-x-4 gap-y-2',
      className,
    )}
  >
    <Box className='min-w-0'>
      <Text
        component={`h${order}`}
        id={id}
        className={cx('text-default', TITLE[size])}
      >
        {title}
      </Text>
      {description && (
        <Text
          className={cx(
            'mt-1 text-secondary',
            size === 'sm' ? 'text-sm' : 'text-base',
          )}
        >
          {description}
        </Text>
      )}
    </Box>
    {action && <Box className='shrink-0'>{action}</Box>}
  </Box>
);

export default SectionHeader;
