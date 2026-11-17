import { Box, Text } from '@mantine/core';
import { IconCornerDownLeft } from '@tabler/icons-react';
import { cx } from '@/components/common';
import { SEARCH_MODULE_LOOKS, searchTagText } from '@/config';
import type { SearchResult } from '@/interfaces';
import { formatDate, timeAgo } from '@/utils';
import { Highlight } from '@/components/search';

/** Reports and meetings have a day that matters; the rest don't. */
const dayOf = (result: SearchResult) =>
  result.module === 'REPORT' || result.module === 'MEETING'
    ? formatDate(result.timestamp.slice(0, 10), 'd MMM')
    : null;

type SearchResultRowProps = {
  result: SearchResult;
  query: string;
  /** The row the arrow keys are on. */
  active?: boolean;
  /** "3 orë më parë", for the recent list. */
  openedAt?: string;
  id?: string;
  onOpen: () => void;
  onHover?: () => void;
};

/**
 * One hit: the module's icon, the title with the searched words marked,
 * then "client · place · stage" under it; the day for reports and
 * meetings. The row under the arrow keys shows ↵.
 */
const SearchResultRow = ({
  result,
  query,
  active = false,
  openedAt,
  id,
  onOpen,
  onHover,
}: SearchResultRowProps) => {
  const look = SEARCH_MODULE_LOOKS[result.module];
  const ModuleIcon = look.icon;
  const meta = [result.subtitle, searchTagText(result)]
    .filter(Boolean)
    .join(' · ');
  const right = openedAt ? timeAgo(openedAt) : dayOf(result);

  return (
    <Box
      component='button'
      type='button'
      id={id}
      role='option'
      aria-selected={active}
      tabIndex={-1}
      onClick={onOpen}
      onMouseMove={onHover}
      className={cx(
        'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors',
        active ? 'bg-primary-soft' : 'hover:bg-surface-muted',
      )}
    >
      <span
        className={cx(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
          active
            ? 'bg-surface text-primary-fg'
            : 'bg-surface-muted text-secondary',
        )}
      >
        <ModuleIcon size={18} aria-hidden />
      </span>
      <Box className='min-w-0 flex-1'>
        <Text className='truncate text-sm font-semibold text-default'>
          <Highlight text={result.title} query={query} />
        </Text>
        {meta && (
          <Text className='truncate text-xs text-secondary'>
            <Highlight text={meta} query={query} />
          </Text>
        )}
      </Box>
      {active ? (
        <IconCornerDownLeft
          size={16}
          aria-hidden
          className='shrink-0 text-primary-fg'
        />
      ) : (
        right && (
          <Text className='shrink-0 text-xs tabular-nums text-tertiary'>
            {right}
          </Text>
        )
      )}
    </Box>
  );
};

export default SearchResultRow;
