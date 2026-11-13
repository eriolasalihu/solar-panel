import { Box, Text, Tooltip } from '@mantine/core';
import CountUp from '@/components/common/CountUp';
import { cx } from '@/components/common/cx';
import { formatNumber } from '@/utils';

export type ShareSegment = {
  key: string;
  label: string;
  value: number;
  /** A class for the step's colour (bg-stage-1…). */
  colorClass: string;
};

/**
 * Where things stand along the work: one thick bar split into its parts
 * (each says its numbers on hover), then a row per step in the same
 * order: the count, the step's name, its colour with "Hapi N", and its
 * share. An empty step's count is grey.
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
  const tip = (s: ShareSegment) =>
    `${s.label}: ${s.value} ${unit} (${share(s.value)})`;

  return (
    <Box className='flex flex-col gap-4'>
      <Box className='grow-x flex h-3.5 gap-1' role='img' aria-label='Ndarja'>
        {total === 0 ? (
          <Box className='h-full flex-1 rounded-full bg-surface-muted' />
        ) : (
          segments
            .filter((s) => s.value > 0)
            .map((s) => (
              <Tooltip key={s.key} label={tip(s)}>
                <Box
                  className={cx(
                    'h-full rounded-full transition-[flex-grow] duration-500',
                    s.colorClass,
                  )}
                  style={{ flexGrow: s.value, flexBasis: 0 }}
                />
              </Tooltip>
            ))
        )}
      </Box>

      <Box component='ol' className='flex flex-col gap-2'>
        {segments.map((s, i) => (
          <Box
            component='li'
            key={s.key}
            className='flex items-center gap-4 rounded-tile bg-surface-muted px-4 py-2.5'
          >
            <Text
              className={cx(
                'w-8 shrink-0 text-[30px] font-extrabold leading-none tabular-nums',
                s.value > 0 ? 'text-default' : 'text-tertiary',
              )}
            >
              <CountUp value={s.value} />
            </Text>
            <Box className='min-w-0 flex-1'>
              <Text className='truncate text-sm font-semibold text-default'>
                {s.label}
              </Text>
              <Text className='flex items-center gap-1.5 text-caption text-secondary'>
                <span
                  aria-hidden
                  className={cx('h-2.5 w-2.5 rounded-full', s.colorClass)}
                />
                Hapi {i + 1}
              </Text>
            </Box>
            <Text className='shrink-0 text-sub tabular-nums text-secondary'>
              {share(s.value)}
            </Text>
          </Box>
        ))}
      </Box>
    </Box>
  );
};

export default StageBlocks;
