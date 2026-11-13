import { Box, Text, UnstyledButton } from '@mantine/core';
import { Link } from 'react-router-dom';
import CountUp from '@/components/common/CountUp';
import { cx } from '@/components/common/cx';
import type { Tone } from '@/config';

export type DonutRow = {
  key: string;
  label: string;
  value: number;
  tone: Tone;
  /** Opens a filtered list. */
  to?: string;
};

/** A tone's full colour, for the ring's strokes. */
const STROKE: Record<Tone, string> = {
  primary: 'rgb(var(--c-primary))',
  accent: 'rgb(var(--c-accent))',
  success: 'rgb(var(--c-success-solid))',
  warning: 'rgb(var(--c-warning-solid))',
  danger: 'rgb(var(--c-danger-solid))',
  info: 'rgb(var(--c-info-solid))',
  neutral: 'rgb(var(--c-neutral-solid))',
};

const DOT: Record<Tone, string> = {
  primary: 'bg-primary',
  accent: 'bg-accent',
  success: 'bg-success-solid',
  warning: 'bg-warning-solid',
  danger: 'bg-danger-solid',
  info: 'bg-info-solid',
  neutral: 'bg-neutral-solid',
};

const R = 52;
const C = 2 * Math.PI * R;
const GAP = 3;

/**
 * "Gjendja": the active projects by status as a ring with the total in
 * its middle, and the same statuses as a list beside it (the colour, the
 * word and the count), so the colour is never the only way to read it.
 * A row with a link opens the projects filtered.
 */
const StatusDonut = ({ rows }: { rows: DonutRow[] }) => {
  const total = rows.reduce((sum, r) => sum + r.value, 0);
  let offset = 0;
  const arcs = rows
    .filter((r) => r.value > 0)
    .map((r) => {
      const length = (r.value / total) * C;
      const arc = {
        key: r.key,
        color: STROKE[r.tone],
        dash: `${Math.max(length - GAP, 0.5)} ${C}`,
        offset: -offset,
      };
      offset += length;
      return arc;
    });

  return (
    <Box className='flex flex-col items-center gap-6 sm:flex-row sm:gap-8'>
      <Box className='relative h-36 w-36 shrink-0'>
        <svg
          viewBox='0 0 128 128'
          className='h-full w-full -rotate-90'
          role='img'
          aria-label={rows.map((r) => `${r.label}: ${r.value}`).join(', ')}
        >
          <circle
            cx='64'
            cy='64'
            r={R}
            fill='none'
            stroke='rgb(var(--c-surface-muted))'
            strokeWidth='14'
          />
          {arcs.map((a) => (
            <circle
              key={a.key}
              cx='64'
              cy='64'
              r={R}
              fill='none'
              stroke={a.color}
              strokeWidth='14'
              strokeDasharray={a.dash}
              strokeDashoffset={a.offset}
            />
          ))}
        </svg>
        <Text className='absolute inset-0 flex items-center justify-center text-[34px] font-extrabold tabular-nums text-default'>
          <CountUp value={total} />
        </Text>
      </Box>
      <Box
        component='ul'
        className='w-full min-w-0 flex-1 divide-y divide-line'
      >
        {rows.map((r) => {
          const body = (
            <>
              <span
                aria-hidden
                className={cx('h-3 w-3 shrink-0 rounded-[4px]', DOT[r.tone])}
              />
              <Text className='min-w-0 flex-1 truncate text-body text-default'>
                {r.label}
              </Text>
              <Text
                className={cx(
                  'text-lead font-bold tabular-nums',
                  r.tone === 'danger' && r.value > 0
                    ? 'text-danger-fg'
                    : 'text-default',
                )}
              >
                {r.value}
              </Text>
            </>
          );
          const row = 'flex min-h-[48px] w-full items-center gap-3 px-1';
          return (
            <Box component='li' key={r.key}>
              {r.to ? (
                <UnstyledButton
                  component={Link}
                  to={r.to}
                  aria-label={`${r.label}: ${r.value}`}
                  className={cx(
                    row,
                    'rounded-lg hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
                  )}
                >
                  {body}
                </UnstyledButton>
              ) : (
                <Box className={row}>{body}</Box>
              )}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
};

export default StatusDonut;
