import { Box, Text } from '@mantine/core';
import { IconArrowUpRight, type Icon } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Sparkline } from '@/components/charts';
import { cx } from '@/components/common/cx';
import { TONE_CLASSES, TONE_TEXT_CLASSES, type Tone } from '@/config';
import type { Trend } from '@/hooks';
import TrendPill from './TrendPill';

type TrendTileProps = {
  label: string;
  value: ReactNode;
  icon: Icon;
  /** The icon's round chip and the line take this tone. */
  tone?: Tone;
  /** Colours the number too (e.g. late projects, only when > 0). */
  alert?: boolean;
  /** Twelve months for the line; none for a number without a history. */
  series?: number[];
  seriesLabel?: string;
  trend?: Trend;
  note?: ReactNode;
  to?: string;
};

/**
 * A KPI card, white like every card: a round tinted icon with the label
 * (and ↗ when it opens a list), the big number with how it moved against
 * the period before, a note, and the twelve months as a soft curve along
 * the card's bottom edge.
 */
const TrendTile = ({
  label,
  value,
  icon: TileIcon,
  tone = 'primary',
  alert = false,
  series,
  seriesLabel,
  trend,
  note,
  to,
}: TrendTileProps) => {
  const body = (
    <>
      <Box className='flex items-center gap-2.5 px-4 pt-4'>
        <span
          className={cx(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1',
            TONE_CLASSES[tone],
          )}
        >
          <TileIcon size={18} aria-hidden />
        </span>
        <Text className='min-w-0 flex-1 truncate text-sm font-medium text-secondary'>
          {label}
        </Text>
        {to && (
          <IconArrowUpRight
            size={18}
            aria-hidden
            className='shrink-0 text-tertiary transition-colors group-hover:text-default'
          />
        )}
      </Box>
      <Box className='flex flex-wrap items-center gap-2 px-4 pt-4'>
        <Text
          className={cx(
            'text-[28px] font-semibold leading-none tracking-tightest tabular-nums',
            alert ? TONE_TEXT_CLASSES[tone] : 'text-default',
          )}
        >
          {value}
        </Text>
        {trend && <TrendPill trend={trend} />}
      </Box>
      {note && (
        <Text className='px-4 pt-1.5 text-xs text-secondary'>{note}</Text>
      )}
      <Box
        className={cx(
          'mt-auto h-12 pt-3',
          series ? TONE_TEXT_CLASSES[tone] : '',
        )}
      >
        {series ? (
          <Sparkline
            values={series}
            label={seriesLabel ?? label}
            className='block h-full w-full'
            stretch
          />
        ) : (
          <span aria-hidden className='block h-full' />
        )}
      </Box>
    </>
  );
  const className =
    'group flex h-full min-h-[172px] flex-col overflow-hidden rounded-3xl bg-surface shadow-card ring-1 ring-line/60';
  return to ? (
    <Box
      component={Link}
      to={to}
      className={cx(
        className,
        'transition-[box-shadow,transform] hover:-translate-y-px hover:shadow-raised focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
      )}
    >
      {body}
    </Box>
  ) : (
    <Box className={className}>{body}</Box>
  );
};

export default TrendTile;
