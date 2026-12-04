import { Box, Text, UnstyledButton } from '@mantine/core';
import { IconCircle, IconCircleCheckFilled } from '@tabler/icons-react';
import type { ReactNode } from 'react';

/**
 * One answer of a question on the request and plan boards («Depo
 * kryesore» / «Dogana, direkt», a day, how it comes off the truck): a
 * big card that shows when it is chosen.
 */
const ChoiceCard = ({
  selected,
  onClick,
  title,
  note,
  disabled = false,
  aside,
}: {
  selected: boolean;
  onClick: () => void;
  title: ReactNode;
  note?: ReactNode;
  disabled?: boolean;
  /** Right of the title: a badge ("Propozimi", "I zënë"). */
  aside?: ReactNode;
}) => (
  <UnstyledButton
    onClick={onClick}
    disabled={disabled}
    aria-pressed={selected}
    className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
      selected
        ? 'border-primary bg-primary-soft'
        : 'border-line bg-surface hover:bg-surface-muted'
    }`}
  >
    {selected ? (
      <IconCircleCheckFilled
        size={20}
        className='mt-0.5 shrink-0 text-primary'
        aria-hidden
      />
    ) : (
      <IconCircle
        size={20}
        className='mt-0.5 shrink-0 text-tertiary'
        aria-hidden
      />
    )}
    <Box className='min-w-0 flex-1'>
      <Box className='flex flex-wrap items-center gap-2'>
        <Text className='text-sm font-semibold text-default'>{title}</Text>
        {aside}
      </Box>
      {note && <Text className='text-xs text-secondary'>{note}</Text>}
    </Box>
  </UnstyledButton>
);

export default ChoiceCard;
