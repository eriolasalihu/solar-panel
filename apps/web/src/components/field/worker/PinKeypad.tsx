import { UnstyledButton } from '@mantine/core';
import { IconBackspace } from '@tabler/icons-react';

type PinKeypadProps = {
  value: string;
  onChange: (next: string) => void;
  /** Most digits accepted. */
  maxLength: number;
  disabled?: boolean;
};

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

const KEY_CLASS =
  'flex h-16 items-center justify-center rounded-2xl bg-surface text-3xl font-bold text-default shadow-sm ring-1 ring-line transition-transform active:scale-95 active:bg-surface-hover disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/**
 * A big phone-style number pad for the PIN (64px keys, easy with gloves):
 * 1–9, clear, 0 and delete. The typed PIN shows as dots above it (PinDots).
 */
const PinKeypad = ({
  value,
  onChange,
  maxLength,
  disabled = false,
}: PinKeypadProps) => {
  const press = (digit: string) => {
    if (value.length < maxLength) onChange(value + digit);
  };
  return (
    <div className='grid grid-cols-3 gap-3' aria-label='Tastiera e PIN-it'>
      {KEYS.map((digit) => (
        <UnstyledButton
          key={digit}
          className={KEY_CLASS}
          onClick={() => press(digit)}
          disabled={disabled}
        >
          {digit}
        </UnstyledButton>
      ))}
      <UnstyledButton
        className={KEY_CLASS}
        onClick={() => onChange('')}
        disabled={disabled || value.length === 0}
        aria-label='Fshi PIN-in'
      >
        <span className='text-base font-semibold'>Fshi</span>
      </UnstyledButton>
      <UnstyledButton
        className={KEY_CLASS}
        onClick={() => press('0')}
        disabled={disabled}
      >
        0
      </UnstyledButton>
      <UnstyledButton
        className={KEY_CLASS}
        onClick={() => onChange(value.slice(0, -1))}
        disabled={disabled || value.length === 0}
        aria-label='Fshi shifrën e fundit'
      >
        <IconBackspace size={30} aria-hidden />
      </UnstyledButton>
    </div>
  );
};

/** The PIN as dots: filled for typed digits, empty up to `length`. */
export const PinDots = ({
  count,
  length,
}: {
  count: number;
  length: number;
}) => (
  <div
    className='flex justify-center gap-3'
    role='status'
    aria-label={`${count} shifra të shtypura`}
  >
    {Array.from({ length }, (_, i) => (
      <span
        key={i}
        className={`h-5 w-5 rounded-full ring-2 ring-navy-fg ${i < count ? 'bg-navy-fg' : 'bg-transparent'}`}
      />
    ))}
  </div>
);

export default PinKeypad;
