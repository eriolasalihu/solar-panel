import { Box, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import { cx } from '@/components/common';

type DpPageHeaderProps = {
  title: string;
  /** A small line above the title (a breadcrumb, the module's name). */
  eyebrow?: ReactNode;
  /** A small badge right beside the title: a StatusPill, "Drejtpërdrejt". */
  aside?: ReactNode;
  /** One quiet line under the title: the day and what it holds ("Sot"). */
  description?: ReactNode;
  /** Extra classes for that line, e.g. 'sm:hidden' (a phone-only summary). */
  descriptionClassName?: string;
  /** The page's buttons (one or a few, as a fragment): on the right. */
  action?: ReactNode;
  className?: string;
};

/**
 * The header of every page (admin and Inxhinieri), the same everywhere:
 * the title (h1, brand navy) with an optional small badge right beside
 * it ("Drejtpërdrejt"), and the page's buttons on the right, top-aligned
 * with the title. A page may add one quiet line under the title (the day
 * on "Sot"); its numbers go right under the header as tiles (HeaderStats).
 * On a phone the buttons wrap under the title and share the width.
 */
const DpPageHeader = ({
  title,
  eyebrow,
  aside,
  description,
  descriptionClassName,
  action,
  className,
}: DpPageHeaderProps) => (
  <Box
    component='header'
    className={cx(
      'flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between',
      className,
    )}
  >
    <Box className='min-w-0 flex-1'>
      {eyebrow && (
        <Text
          component='div'
          className='mb-1 text-sm font-medium text-secondary'
        >
          {eyebrow}
        </Text>
      )}
      <Box className='flex flex-wrap items-center gap-x-3 gap-y-1'>
        <Title
          order={1}
          className='min-w-0 text-display-sm tracking-tightest text-navy-fg sm:text-display'
        >
          {title}
        </Title>
        {aside && <Box className='min-w-0 max-w-full'>{aside}</Box>}
      </Box>
      {description && (
        <Text
          component='div'
          className={cx(
            'mt-1.5 text-body text-secondary',
            descriptionClassName,
          )}
        >
          {description}
        </Text>
      )}
    </Box>
    {action && (
      <Box className='flex flex-wrap items-center gap-2 max-sm:w-full max-sm:[&>*]:flex-1 sm:shrink-0 sm:justify-end'>
        {action}
      </Box>
    )}
  </Box>
);

export default DpPageHeader;
