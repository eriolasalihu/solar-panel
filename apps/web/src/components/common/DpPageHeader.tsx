import { Box, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import { cx } from './cx';

type DpPageHeaderProps = {
  title: string;
  /** A small line above the title (a breadcrumb, the module's name). */
  eyebrow?: ReactNode;
  /** Under the title: one sentence, the date, the project's line… */
  description?: ReactNode;
  /** Stays on the title row: a StatusPill, an icon button. */
  aside?: ReactNode;
  /** The page's main button: right of the title, full width on phones. */
  action?: ReactNode;
  className?: string;
};

/**
 * The page title, on every page (admin and Inxhinieri). The title is the
 * page's h1, in the brand navy (default text colour in dark mode).
 */
const DpPageHeader = ({
  title,
  eyebrow,
  description,
  aside,
  action,
  className,
}: DpPageHeaderProps) => (
  <Box
    component='header'
    className={cx(
      'flex flex-wrap items-center justify-between gap-4',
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
      <Box className='flex items-start justify-between gap-3'>
        <Title
          order={1}
          className='min-w-0 text-2xl font-bold leading-tight text-navy-fg sm:text-[1.75rem]'
        >
          {title}
        </Title>
        {aside && <Box className='shrink-0'>{aside}</Box>}
      </Box>
      {description && (
        <Text component='div' className='mt-1 text-base text-secondary'>
          {description}
        </Text>
      )}
    </Box>
    {action && <Box className='w-full sm:w-auto [&>*]:w-full'>{action}</Box>}
  </Box>
);

export default DpPageHeader;
