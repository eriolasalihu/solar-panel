import { Avatar, Tooltip, type MantineSize } from '@mantine/core';
import { initials } from '@/utils';

// Each person keeps the same colour everywhere (picked from their id).
// Identity colours, like a chart's categories: not status, so not tones.
const COLORS = [
  'violet',
  'pink',
  'green',
  'blue',
  'orange',
  'cyan',
  'grape',
  'teal',
];

type PersonAvatarProps = {
  person: { id: number; fullName: string } | null;
  size?: MantineSize | number;
  /** Show the full name on hover. */
  withTooltip?: boolean;
  /** A circle (inside a pill-shaped chip) instead of the rounded square. */
  round?: boolean;
};

// Mantine's named avatar sizes, in pixels.
const NAMED_SIZE: Record<string, number> = {
  xs: 16,
  sm: 26,
  md: 38,
  lg: 56,
  xl: 84,
};

/**
 * A person's initials on a rounded square of their own colour; the name
 * on hover.
 */
const PersonAvatar = ({
  person,
  size = 'sm',
  withTooltip = true,
  round = false,
}: PersonAvatarProps) => {
  const px = typeof size === 'number' ? size : (NAMED_SIZE[size] ?? 26);
  const avatar = (
    <Avatar
      size={size}
      // The corner follows the size: 8px at 28, 10px at 34, 13px at 44.
      radius={round ? 'xl' : Math.round(px * 0.3)}
      classNames={{ placeholder: 'font-bold' }}
      color={person ? COLORS[person.id % COLORS.length] : 'neutral'}
      variant='filled'
      aria-label={person?.fullName ?? 'Askush'}
    >
      {person ? initials(person.fullName) || '?' : '–'}
    </Avatar>
  );
  return withTooltip ? (
    <Tooltip label={person?.fullName ?? 'Pa përgjegjës'} withArrow>
      {avatar}
    </Tooltip>
  ) : (
    avatar
  );
};

export default PersonAvatar;
