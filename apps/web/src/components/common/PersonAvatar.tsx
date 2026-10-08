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
};

/** A person's initials in their own colour; the name on hover. */
const PersonAvatar = ({
  person,
  size = 'sm',
  withTooltip = true,
}: PersonAvatarProps) => {
  const avatar = (
    <Avatar
      size={size}
      radius='xl'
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
