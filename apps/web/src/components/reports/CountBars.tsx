import { Box } from '@mantine/core';
import { TONE_DOT_CLASSES, type Tone } from '@/config';

type CountBarsProps = {
  items: { key: string; label: string; count: number }[];
  tone?: Tone;
  /** Shown when every count is zero or there are no items. */
  empty: string;
};

/** Counts as horizontal bars, each relative to the biggest one. */
const CountBars = ({ items, tone = 'primary', empty }: CountBarsProps) => {
  const max = Math.max(0, ...items.map((i) => i.count));
  if (max === 0) {
    return <p className='py-2 text-sm text-secondary'>{empty}</p>;
  }
  return (
    <Box component='ul' className='flex flex-col gap-3'>
      {items.map((item) => (
        <Box component='li' key={item.key}>
          <Box className='mb-1 flex items-baseline justify-between gap-3 text-sm'>
            <span className='text-secondary'>{item.label}</span>
            <span className='font-semibold tabular-nums text-default'>
              {item.count}
            </span>
          </Box>
          <Box aria-hidden className='h-2 w-full rounded-full bg-surface-muted'>
            <Box
              className={`h-2 rounded-full ${TONE_DOT_CLASSES[tone]}`}
              style={{ width: `${(item.count / max) * 100}%` }}
            />
          </Box>
        </Box>
      ))}
    </Box>
  );
};

export default CountBars;
