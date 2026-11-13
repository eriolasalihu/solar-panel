import { Box, Text, UnstyledButton } from '@mantine/core';
import type { Icon } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import CountUp from '@/components/common/CountUp';
import { cx } from '@/components/common/cx';

export type BarListRow = {
  key: string;
  label: string;
  value: number;
  /** The fill's class; the brand blue by default. */
  barClass?: string;
  /** Shown before the label (a status keeps its icon, never colour alone). */
  icon?: Icon;
  iconClass?: string;
  /** Opens a filtered list. */
  to?: string;
};

/**
 * A ranked list as thin horizontal bars: the label on the left, the bar
 * from a shared zero, the number on the right in text ink. One series,
 * so no legend: the panel's title names it.
 */
const BarList = ({
  rows,
  formatValue = (v) => String(Math.round(v)),
  stacked = false,
}: {
  rows: BarListRow[];
  formatValue?: (value: number) => string;
  /** The name and the number above a full-width bar. */
  stacked?: boolean;
}) => {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <Box component='ul' className='-mx-2 flex flex-1 flex-col justify-around'>
      {rows.map((row) => {
        const RowIcon = row.icon;
        const fill = (
          <Box
            className={cx(
              'min-w-0 flex-1 rounded-full bg-surface-muted',
              stacked ? 'h-2.5' : 'h-3',
            )}
          >
            {row.value > 0 && (
              <Box
                className={cx(
                  'grow-x h-full rounded-full transition-[width] duration-500',
                  row.barClass ?? 'bg-primary',
                )}
                style={{ width: `${(row.value / max) * 100}%` }}
              />
            )}
          </Box>
        );
        if (stacked) {
          return (
            <Box component='li' key={row.key} className='px-2 py-2.5'>
              <Box className='mb-2 flex items-center justify-between gap-3'>
                <Text className='truncate text-body text-default'>
                  {row.label}
                </Text>
                <Text
                  className={cx(
                    'text-lead font-bold tabular-nums',
                    row.value > 0 ? 'text-default' : 'text-tertiary',
                  )}
                >
                  <CountUp value={row.value} format={formatValue} />
                </Text>
              </Box>
              {fill}
            </Box>
          );
        }
        const body: ReactNode = (
          <>
            <Box className='flex w-36 shrink-0 items-center gap-1.5 sm:w-44'>
              {RowIcon && (
                <RowIcon
                  size={16}
                  aria-hidden
                  className={cx('shrink-0', row.iconClass)}
                />
              )}
              <Text className='truncate text-sm text-default'>{row.label}</Text>
            </Box>
            {fill}
            <Text className='w-14 shrink-0 text-right text-sm font-semibold tabular-nums text-default'>
              <CountUp value={row.value} format={formatValue} />
            </Text>
          </>
        );
        const rowClass =
          'flex min-h-[40px] w-full items-center gap-3 rounded-xl px-2 py-1';
        return (
          <Box component='li' key={row.key}>
            {row.to ? (
              <UnstyledButton
                component={Link}
                to={row.to}
                aria-label={`${row.label}: ${formatValue(row.value)}`}
                className={cx(
                  rowClass,
                  'transition-colors hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
                )}
              >
                {body}
              </UnstyledButton>
            ) : (
              <Box className={rowClass}>{body}</Box>
            )}
          </Box>
        );
      })}
    </Box>
  );
};

export default BarList;
