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
      <Box className='flex items-start justify-between gap-2'>
        <IconTile
          icon={icon}
          tone={tone}
          className={cx('!h-12 !w-12 !rounded-[14px]', alert && '!bg-surface')}
        />
        {to && (
          <span
            aria-hidden
            className='flex h-11 w-11 items-center justify-center rounded-control bg-surface text-default ring-1 ring-control-line transition-colors group-hover:ring-primary'
          >
            <IconArrowUpRight size={18} />
          </span>
        )}
      </Box>
      <Text className={cx('mt-5 text-lead font-medium', ink)}>{label}</Text>
      <Box className='mt-1 flex flex-wrap items-center gap-2.5'>
        <Text
          className={cx(
            'text-[44px] font-extrabold leading-tight tracking-tightest tabular-nums',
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
            'mt-1 text-sub',
            alert ? TONE_TEXT_CLASSES[tone] : 'text-secondary',
          )}
        >
          {note}
        </Text>
      )}
    </>
  );
  const className = cx(
    'group flex h-full flex-col rounded-card p-6',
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
