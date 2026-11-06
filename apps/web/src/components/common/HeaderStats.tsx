import { Box, Text } from '@mantine/core';
import type { Icon } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { TONE_CLASSES, TONE_TEXT_CLASSES, type Tone } from '@/config';
import { cx } from './cx';

export type HeaderStat = {
  icon: Icon;
  value: ReactNode;
  label: string;
  /** A small tinted note beside the number: "+2 këtë javë", "3 vonohen". */
  badge?: { label: string; tone: Tone };
  /** Colours the icon and the number; only when it is news (> 0). */
  tone?: Tone;
  to?: string;
  onClick?: () => void;
};

/**
 * The page's few numbers right under its title, light and in one row:
 * a round icon, the number with an optional badge, a small label. Each
 * can open the list behind it. Replaces big KPI cards where the numbers
 * only summarise the page; on a phone they stay in one row, a bit
 * smaller.
 */
const HeaderStats = ({
  stats,
  label = 'Përmbledhje',
}: {
  stats: HeaderStat[];
  label?: string;
}) => (
  <Box
    component='ul'
    aria-label={label}
    className='flex gap-x-4 max-sm:overflow-x-auto max-sm:[scrollbar-width:none] sm:flex-wrap sm:gap-x-8 sm:gap-y-3 [&::-webkit-scrollbar]:hidden'
  >
    {stats.map((s) => {
      const StatIcon = s.icon;
      const body = (
        <>
          <span
            className={cx(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface ring-1 ring-line sm:h-10 sm:w-10',
              s.tone ? TONE_TEXT_CLASSES[s.tone] : 'text-secondary',
            )}
          >
            <StatIcon size={16} aria-hidden />
          </span>
          <Box className='min-w-0 text-left'>
            <Box className='flex items-center gap-2'>
              <Text
                className={cx(
                  'whitespace-nowrap text-lg font-semibold leading-tight tabular-nums sm:text-xl',
                  s.tone ? TONE_TEXT_CLASSES[s.tone] : 'text-default',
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
            <Text className='whitespace-nowrap text-xs text-secondary'>
              {s.label}
            </Text>
          </Box>
        </>
      );
      const cls =
        'flex items-center gap-2 rounded-xl -m-1.5 p-1.5 transition-colors sm:gap-3';
      return (
        <li key={s.label}>
          {s.to ? (
            <Link to={s.to} className={cx(cls, 'hover:bg-surface-hover')}>
              {body}
            </Link>
          ) : s.onClick ? (
            <button
              type='button'
              onClick={s.onClick}
              className={cx(cls, 'hover:bg-surface-hover')}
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
