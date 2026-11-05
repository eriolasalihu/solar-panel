import { Box, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import { cx } from './cx';
import HeaderStats, { type HeaderStat } from './HeaderStats';

type DpPageHeaderProps = {
  title: string;
  /** A small line above the title (a breadcrumb, the module's name). */
  eyebrow?: ReactNode;
  /** A small badge right beside the title: a StatusPill, "Drejtpërdrejt". */
  aside?: ReactNode;
  /** The page's buttons (one or a few, as a fragment): on the right. */
  action?: ReactNode;
  /** The page's few numbers, in one light row under the title. */
  stats?: HeaderStat[];
  className?: string;
};

/**
 * The header of every page (admin and Inxhinieri), the same everywhere:
 * the title (h1, brand navy) with an optional small badge right beside
 * it ("Drejtpërdrejt"), and the page's buttons on the right, top-aligned
 * with the title. No description line under it. On a phone the buttons
 * wrap under the title and share the width.
 */
const DpPageHeader = ({
  title,
  eyebrow,
  aside,
  action,
  stats,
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
          className='min-w-0 text-[28px] font-semibold leading-tight tracking-tightest text-navy-fg sm:text-[32px]'
        >
          {title}
        </Title>
        {aside && <Box className='shrink-0'>{aside}</Box>}
      </Box>
      {stats && stats.length > 0 && (
        <Box className='mt-4'>
          <HeaderStats stats={stats} />
        </Box>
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
