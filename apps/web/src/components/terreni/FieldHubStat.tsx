import { Box } from '@mantine/core';
import type { Icon } from '@tabler/icons-react';
import { StatCard } from '@/components/common';
import { TONE_TEXT_CLASSES, type Tone } from '@/config';

type FieldHubStatProps = {
  value: number;
  label: string;
  icon: Icon;
  /** The colour it takes only while the count is above zero. */
  tone: Extract<Tone, 'warning' | 'danger'>;
  /** '#id' of the block it jumps to. */
  to: string;
};

/**
 * One of the three counts atop "Terreni". The colour has to tell the
 * truth: a 0 stays grey (nothing to do), only a real count turns warning
 * or danger, so Rroni's eye goes to what needs him.
 */
const FieldHubStat = ({
  value,
  label,
  icon: StatIcon,
  tone,
  to,
}: FieldHubStatProps) => {
  const active = value > 0;
  return (
    <StatCard
      layout='compact'
      label={label}
      to={to}
      tone={active ? tone : 'neutral'}
      value={
        <Box
          component='span'
          className={`flex items-center gap-1.5 ${
            active ? TONE_TEXT_CLASSES[tone] : 'text-tertiary'
          }`}
        >
          <StatIcon size={22} stroke={2} aria-hidden className='shrink-0' />
          {value}
        </Box>
      }
    />
  );
};

export default FieldHubStat;
