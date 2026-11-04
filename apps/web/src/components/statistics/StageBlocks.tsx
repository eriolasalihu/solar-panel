import { Box, Text, Tooltip } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import CountUp from '@/components/common/CountUp';
import { formatNumber } from '@/utils';

export type ShareSegment = {
  key: string;
  label: string;
  value: number;
  color: string;
};

/**
 * Where things stand along the work, read left to right: one thick bar
 * split into its parts (3px gaps, each says its numbers on hover), then a
 * tile per step in the same order, joined by a chevron: the step's colour
 * and number, the count, the name and its share. Names sit on their own
 * tiles, so no separate legend.
 */
const StageBlocks = ({
  segments,
  unit,
}: {
  segments: ShareSegment[];
  /** "projekte": what the counts are. */
  unit: string;
}) => {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const share = (value: number) =>
    total > 0 ? `${formatNumber((value / total) * 100, 0)}%` : '0%';
  const shown = segments.filter((s) => s.value > 0);
  const tip = (s: ShareSegment) =>
    `${s.label}: ${s.value} ${unit} (${share(s.value)})`;

  return (
    <Box className='flex flex-col gap-4'>
      <Box
        className='grow-x flex h-3.5 gap-[3px]'
        role='img'
        aria-label='Ndarja'
      >
        {total === 0 ? (
          <Box className='h-full flex-1 rounded-full bg-surface-muted' />
        ) : (
          shown.map((s) => (
            <Tooltip key={s.key} label={tip(s)}>
              <Box
                className='h-full rounded-full transition-[flex-grow] duration-500'
                style={{ flexGrow: s.value, flexBasis: 0, background: s.color }}
              />
            </Tooltip>
          ))
        )}
      </Box>

      <Box
        component='ol'
        className='grid grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-3'
      >
        {segments.map((s, i) => (
          <Box component='li' key={s.key} className='relative min-w-0'>
            <Tooltip label={tip(s)}>
              <Box className='flex h-full flex-col rounded-2xl bg-surface-muted/70 p-3 ring-1 ring-line/50'>
                <Box className='flex items-center gap-1.5'>
                  <span
                    aria-hidden
                    className='h-2.5 w-2.5 shrink-0 rounded-full'
                    style={{ background: s.color }}
                  />
                  <Text className='text-[11px] font-medium tabular-nums text-tertiary'>
                    Hapi {i + 1}
                  </Text>
                </Box>
                <Text className='mt-2 text-2xl font-semibold leading-none tracking-tightest tabular-nums text-default'>
                  <CountUp value={s.value} />
                </Text>
                <Text className='mt-1.5 truncate text-xs font-medium text-default'>
                  {s.label}
                </Text>
                <Text className='text-xs tabular-nums text-secondary'>
                  {share(s.value)}
                </Text>
              </Box>
            </Tooltip>
            {i < segments.length - 1 && (
              <span
                aria-hidden
                className='absolute -right-[13px] top-1/2 z-10 hidden h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-surface text-tertiary shadow-card ring-1 ring-line/60 sm:flex'
              >
                <IconChevronRight size={12} />
              </span>
            )}
          </Box>
        ))}
      </Box>
    </Box>
  );
};

export default StageBlocks;
