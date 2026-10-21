import { EmptyState } from '@/components/common';
import { Box, Text } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

type ReportListItemProps = {
  title: ReactNode;
  /** One small grey line under the title. */
  meta?: ReactNode;
  /** Right: a StatusPill or a number. */
  trailing?: ReactNode;
  /** Where the row opens, if anywhere. */
  to?: string | null;
};

/**
 * One row of a report list: the admin's 14px size, so a card holds five or
 * six of them (ListRow is the bigger, tappable row of the phone screens).
 */
export const ReportListItem = ({
  title,
  meta,
  trailing,
  to,
}: ReportListItemProps) => {
  const body = (
    <>
      <Box className='min-w-0 flex-1'>
        <Text className='text-sm font-medium text-default'>{title}</Text>
        {meta && (
          <Text component='div' className='text-xs text-secondary'>
            {meta}
          </Text>
        )}
      </Box>
      {trailing && <Box className='shrink-0'>{trailing}</Box>}
      {to && (
        <IconChevronRight
          size={16}
          aria-hidden
          className='shrink-0 text-tertiary'
        />
      )}
    </>
  );
  return (
    <Box component='li'>
      {to ? (
        <Link
          to={to}
          className='-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
        >
          {body}
        </Link>
      ) : (
        <Box className='flex items-center gap-3 py-2.5'>{body}</Box>
      )}
    </Box>
  );
};

/** The rows, or one plain sentence when there are none. */
const ReportList = ({
  empty,
  children,
}: {
  /** Shown instead of the list; null when there are rows. */
  empty: string | null;
  children: ReactNode;
}) =>
  empty ? (
    <EmptyState compact>{empty}</EmptyState>
  ) : (
    <Box component='ul' className='-my-2.5 divide-y divide-line'>
      {children}
    </Box>
  );

export default ReportList;
