import { Box, Text } from '@mantine/core';
import { IconArrowUpRight, type Icon } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { IconTile } from '@/components/common';
import { cx } from '@/components/common/cx';
import { TONE_TEXT_CLASSES, type Tone } from '@/config';
import type { Trend } from '@/hooks';
import TrendPill from './TrendPill';

type TrendTileProps = {
  label: string;
  value: ReactNode;
  icon: Icon;
  /** The icon's tile takes this tone. */
  tone?: Tone;
  /** Tints the whole card and colours the number (late projects, > 0). */
  alert?: boolean;
  trend?: Trend;
  note?: ReactNode;
  to?: string;
};

/**
 * A KPI card: the icon on its tinted tile (and ↗ when it opens a list),
 * the label, the big number with how it moved against the period
 * before, and a note. An alert tints the whole card in its tone.
 */
const TrendTile = ({
  label,
  value,
  icon,
  tone = 'primary',
  alert = false,
  trend,
  note,
  to,
}: TrendTileProps) => {
  const ink = alert ? TONE_TEXT_CLASSES[tone] : 'text-default';
  const body = (
    <>
      <Box className='flex items-center gap-2.5'>
        <IconTile
          icon={icon}
          tone={tone}
          className={cx(
            '!h-8 !w-8 shrink-0 !rounded-[10px]',
            alert && '!bg-surface',
          )}
        />
        <Text
          className={cx('min-w-0 flex-1 truncate text-sub font-medium', ink)}
        >
          {label}
        </Text>
        {to && (
          <span
            aria-hidden
            className='flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-surface text-default ring-1 ring-control-line transition-colors group-hover:ring-primary'
          >
            <IconArrowUpRight size={16} />
          </span>
        )}
      </Box>
      <Box className='mt-2 flex flex-wrap items-center gap-2.5'>
        <Text
          className={cx(
            'text-[28px] font-extrabold leading-none tracking-tightest tabular-nums',
            ink,
          )}
        >
          {value}
        </Text>
        {trend && <TrendPill trend={trend} />}
      </Box>
      {note && (
        <Text
          className={cx(
            'mt-1.5 line-clamp-1 text-caption',
            alert ? TONE_TEXT_CLASSES[tone] : 'text-secondary',
          )}
        >
          {note}
        </Text>
      )}
    </>
  );
  const className = cx(
    'group flex h-full flex-col rounded-card-sm p-4',
    alert
      ? 'bg-danger-soft ring-1 ring-danger-line'
      : 'bg-surface shadow-card dark:ring-1 dark:ring-line',
  );
  return to ? (
    <Box
      component={Link}
      to={to}
      aria-label={label}
      className={cx(
        className,
        'transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
      )}
    >
      {body}
    </Box>
  ) : (
    <Box className={className}>{body}</Box>
  );
};

export default TrendTile;
