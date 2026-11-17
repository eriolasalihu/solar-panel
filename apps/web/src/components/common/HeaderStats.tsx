import { Box, Text } from '@mantine/core';
import type { Icon } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { TONE_CLASSES, TONE_TEXT_CLASSES, type Tone } from '@/config';
import { cx } from '@/components/common';

export type HeaderStat = {
  icon: Icon;
  value: ReactNode;
  label: string;
  /** A small tinted note beside the number: "+2 këtë javë", "3 vonohen". */
  badge?: { label: string; tone: Tone };
  /** The colour of the icon square: what the number is about. */
  tone?: Tone;
  /** News (> 0): the whole tile takes the tone's tint, the number its colour. */
  alarm?: boolean;
  /** The tile is a filter that is on right now. */
  pressed?: boolean;
  to?: string;
  onClick?: () => void;
};

/** The icon square on a white tile: the tone's tint and colour. */
const CHIP: Record<Tone, string> = {
  primary: 'bg-primary-soft text-primary-fg',
  accent: 'bg-accent-soft text-accent-fg',
  success: 'bg-success-soft text-success-fg',
  warning: 'bg-warning-soft text-warning-fg',
  danger: 'bg-danger-soft text-danger-fg',
  info: 'bg-info-soft text-info-fg',
  neutral: 'bg-neutral-soft text-neutral-fg',
};

/** A tile that is news: the tone's tint over the whole tile. */
const ALARM_TILE: Record<Tone, string> = {
  primary: 'bg-primary-soft',
  accent: 'bg-accent-soft',
  success: 'bg-success-soft',
  warning: 'bg-warning-soft',
  danger: 'bg-danger-soft',
  info: 'bg-info-soft',
  neutral: 'bg-neutral-soft',
};

const TILE =
  'flex h-full w-full min-w-0 items-center gap-3.5 rounded-card-sm p-4 text-left transition-[box-shadow,transform]';
const PLAIN_TILE = 'bg-surface shadow-card';
const CLICKABLE =
  'cursor-pointer hover:-translate-y-px hover:shadow-raised focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/**
 * The page's few numbers right under its title, as a row of small tiles:
 * an icon square in the colour of what it counts, the number in bold, a
 * small label under it. A tile that is news (something is late) takes its
 * tone's tint; one that filters the list says so when it is on. Two by
 * two on a tablet, one row on a wide screen.
 */
const HeaderStats = ({
  stats,
  label = 'Përmbledhje',
  className,
}: {
  stats: HeaderStat[];
  label?: string;
  className?: string;
}) => (
  <Box
    component='ul'
    aria-label={label}
    className={cx(
      'grid grid-cols-2 gap-3 sm:grid-cols-[repeat(2,minmax(0,268px))] xl:grid-cols-[repeat(4,minmax(0,268px))] xl:gap-[18px]',
      className,
    )}
  >
    {stats.map((s) => {
      const StatIcon = s.icon;
      const tone = s.tone ?? 'neutral';
      const alarm = Boolean(s.alarm);
      const body = (
        <>
          <span
            aria-hidden
            className={cx(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px]',
              alarm ? cx('bg-surface', TONE_TEXT_CLASSES[tone]) : CHIP[tone],
            )}
          >
            <StatIcon size={22} stroke={1.8} />
          </span>
          <Box className='min-w-0'>
            <Box className='flex items-center gap-2'>
              <Text
                className={cx(
                  'whitespace-nowrap text-[24px] font-extrabold leading-none tracking-tightest tabular-nums',
                  alarm ? TONE_TEXT_CLASSES[tone] : 'text-default',
                )}
              >
                {s.value}
              </Text>
              {s.badge && (
                <span
                  className={cx(
                    'rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1',
                    TONE_CLASSES[s.badge.tone],
                  )}
                >
                  {s.badge.label}
                </span>
              )}
            </Box>
            <Text
              className={cx(
                'mt-1.5 truncate text-sub leading-tight',
                alarm ? TONE_TEXT_CLASSES[tone] : 'text-secondary',
              )}
            >
              {s.label}
            </Text>
          </Box>
        </>
      );
      const cls = cx(
        TILE,
        alarm ? ALARM_TILE[tone] : PLAIN_TILE,
        // On: a ring in the brand colour. Off: the dark scheme's hairline.
        s.pressed
          ? 'ring-2 ring-primary'
          : !alarm && 'dark:ring-1 dark:ring-line',
      );
      return (
        <li key={s.label} className='min-w-0'>
          {s.to ? (
            <Link to={s.to} className={cx(cls, CLICKABLE)}>
              {body}
            </Link>
          ) : s.onClick ? (
            <button
              type='button'
              onClick={s.onClick}
              aria-pressed={s.pressed}
              className={cx(cls, CLICKABLE)}
            >
              {body}
            </button>
          ) : (
            <Box className={cls}>{body}</Box>
          )}
        </li>
      );
    })}
  </Box>
);

export default HeaderStats;
