import { Box, Text, UnstyledButton } from '@mantine/core';
import { IconPoint, type Icon } from '@tabler/icons-react';
import { useState, type ReactNode } from 'react';
import { TONE_CLASSES, TONE_TEXT_CLASSES, type Tone } from '@/config';
import { formatDate, formatDayLabel } from '@/utils';
import { cx } from '@/components/common';

export type HistoryItem = {
  key: string | number;
  /** ISO date: the month heading and, by default, the date on the right. */
  date: string;
  /** The round icon on the line (a dot by default). */
  icon?: Icon;
  /** The icon's tint (neutral by default). */
  tone?: Tone;
  /** Instead of the icon: e.g. the person's avatar. */
  media?: ReactNode;
  /** A step still to come: a hollow circle. */
  pending?: boolean;
  /** What happened, in bold: "U mor nga depoja". */
  title: ReactNode;
  /** Big on the right: "-96 copë". */
  amount?: ReactNode;
  /** Green for what came in; default colour otherwise. */
  amountTone?: 'success' | 'default';
  /** Under the title: where and who. */
  subtitle?: ReactNode;
  /** Under the amount; `formatDayLabel(date)` by default, null hides it. */
  dateLabel?: ReactNode | null;
  /** Under it all: a bar, the changed fields, photos… */
  extra?: ReactNode;
};

type HistoryTimelineProps = {
  items: HistoryItem[];
  /** Month headings ("TETOR 2026"); off for short histories. */
  byMonth?: boolean;
  /** Show this many, then "Shfaq të gjitha (n)". */
  fold?: number;
  /** Inside drawers and narrow panels: smaller icons and type. */
  compact?: boolean;
};

const groupByMonth = (items: HistoryItem[]) => {
  const groups: { month: string | null; items: HistoryItem[] }[] = [];
  for (const item of items) {
    const month = formatDate(item.date, 'MMMM yyyy');
    const last = groups[groups.length - 1];
    if (last?.month === month) last.items.push(item);
    else groups.push({ month, items: [item] });
  }
  return groups;
};

/**
 * THE history, everywhere the app shows one (stock, projects, field
 * reports, damage): newest first, by month, each event a tinted round
 * icon on a line, what happened in bold with the amount big on the right,
 * where and who under it with the day on the right, then any extra
 * (a "left in the depot" bar, the changed fields, a note).
 */
const HistoryTimeline = ({
  items,
  byMonth = true,
  fold,
  compact = false,
}: HistoryTimelineProps) => {
  const [all, setAll] = useState(false);
  const shown = fold && !all ? items.slice(0, fold) : items;
  const groups = byMonth
    ? groupByMonth(shown)
    : [{ month: null, items: shown }];
  const size = compact ? 'h-8 w-8' : 'h-10 w-10';

  return (
    <Box className='flex flex-col gap-6'>
      {groups.map((group, g) => (
        <Box key={group.month ?? g} component='section'>
          {group.month && (
            <Text className='mb-2 text-[11px] font-semibold uppercase tracking-wider text-tertiary'>
              {group.month}
            </Text>
          )}
          <Box component='ol' className='relative'>
            {group.items.length > 1 && (
              <span
                aria-hidden
                className={cx(
                  'absolute w-px bg-line',
                  compact
                    ? 'bottom-5 left-[15px] top-5'
                    : 'bottom-6 left-[19px] top-6',
                )}
              />
            )}
            {group.items.map((item) => (
              <Row key={item.key} item={item} size={size} compact={compact} />
            ))}
          </Box>
        </Box>
      ))}
      {fold && items.length > fold && (
        <UnstyledButton
          onClick={() => setAll((v) => !v)}
          className='self-start text-sm font-semibold text-primary-fg hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
        >
          {all ? 'Shfaq më pak' : `Shfaq të gjitha (${items.length})`}
        </UnstyledButton>
      )}
    </Box>
  );
};

const Row = ({
  item,
  size,
  compact,
}: {
  item: HistoryItem;
  size: string;
  compact: boolean;
}) => {
  const RowIcon = item.icon ?? IconPoint;
  const date =
    item.dateLabel === undefined ? formatDayLabel(item.date) : item.dateLabel;
  return (
    <Box
      component='li'
      className={cx(
        'relative flex',
        compact ? 'gap-3 py-1.5' : 'gap-3 py-2 sm:gap-4',
      )}
    >
      <Box className={cx('relative z-[1] mt-1 shrink-0', size)}>
        {item.media ? (
          <span className='block rounded-full ring-4 ring-surface'>
            {item.media}
          </span>
        ) : (
          <span
            className={cx(
              'flex h-full w-full items-center justify-center rounded-full ring-4 ring-surface',
              item.pending
                ? 'border-2 border-dashed border-line-strong bg-surface text-tertiary'
                : TONE_CLASSES[item.tone ?? 'neutral'],
            )}
          >
            <RowIcon size={compact ? 15 : 18} stroke={2} aria-hidden />
          </span>
        )}
      </Box>

      <Box
        className={cx(
          'min-w-0 flex-1 rounded-xl transition-colors hover:bg-surface-muted',
          compact ? 'px-2 py-1' : 'px-3 py-2',
        )}
      >
        <Box className='flex items-baseline justify-between gap-3'>
          <Text
            component='div'
            className={cx(
              'min-w-0 font-semibold',
              item.pending ? 'text-secondary' : 'text-default',
              compact ? 'text-[13px]' : 'text-sm',
            )}
          >
            {item.title}
          </Text>
          {item.amount !== undefined && (
            <Text
              className={cx(
                'shrink-0 whitespace-nowrap font-semibold tabular-nums',
                compact ? 'text-sm' : 'text-base',
                item.amountTone === 'success'
                  ? TONE_TEXT_CLASSES.success
                  : 'text-default',
              )}
            >
              {item.amount}
            </Text>
          )}
        </Box>
        {(item.subtitle || date) && (
          <Box className='flex items-baseline justify-between gap-3'>
            <Text
              component='div'
              className='min-w-0 truncate text-xs text-secondary'
            >
              {item.subtitle}
            </Text>
            {date && (
              <Text className='shrink-0 whitespace-nowrap text-xs text-tertiary'>
                {date}
              </Text>
            )}
          </Box>
        )}
        {item.extra && <Box className='mt-2'>{item.extra}</Box>}
      </Box>
    </Box>
  );
};

export default HistoryTimeline;
