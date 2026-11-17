import { Box } from '@mantine/core';
import type { Icon } from '@tabler/icons-react';
import { TONE_CLASSES, type StatusLook, type Tone } from '@/config';
import { cx } from '@/components/common';

type PillSize = 'sm' | 'md';

const SIZE: Record<PillSize, { box: string; icon: number }> = {
  sm: { box: 'gap-1 px-[9px] py-1 text-caption', icon: 14 },
  md: { box: 'gap-1.5 px-3 py-[5px] text-sub', icon: 17 },
};

type PillProps = {
  label: string;
  tone: Tone;
  icon?: Icon;
  size: PillSize;
};

// Never wider than its container: a long label ("Ka pak – duhet porositur")
// wraps onto a second line instead of widening the page on a phone.
// rounded-2xl is a full pill on one line and a soft box on two.
const Pill = ({ label, tone, icon: PillIcon, size }: PillProps) => (
  <Box
    component='span'
    className={cx(
      'inline-flex max-w-full items-center rounded-2xl text-left font-bold leading-tight ring-1',
      SIZE[size].box,
      TONE_CLASSES[tone],
    )}
  >
    {PillIcon && (
      <PillIcon size={SIZE[size].icon} aria-hidden className='shrink-0' />
    )}
    <span className='min-w-0 break-words'>{label}</span>
  </Box>
);

/**
 * THE status chip: an icon and a word on the tone's tint, never a colour
 * alone. Feed it a StatusLook from config (status → label, tone, icon).
 */
const StatusPill = ({
  look,
  size = 'md',
}: {
  look: StatusLook;
  /** 'md' by default; 'sm' inside dense rows and tables. */
  size?: PillSize;
}) => <Pill {...look} size={size} />;

/**
 * A category or tag (partner type, product family, deal phase) rather than
 * a status: same chip, quieter tones (neutral by default), icon optional.
 */
export const TagPill = ({
  label,
  tone = 'neutral',
  icon,
  size = 'sm',
}: {
  label: string;
  tone?: Tone;
  icon?: Icon;
  /** 'sm' by default. */
  size?: PillSize;
}) => <Pill label={label} tone={tone} icon={icon} size={size} />;

export default StatusPill;
