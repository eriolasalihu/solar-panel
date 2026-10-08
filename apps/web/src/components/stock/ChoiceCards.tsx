import { Box, Text, UnstyledButton } from '@mantine/core';
import {
  IconCircle,
  IconCircleCheckFilled,
  type Icon,
} from '@tabler/icons-react';
import { useId, type KeyboardEvent } from 'react';
import { IconTile } from '@/components/common';
import type { Tone } from '@/config';

type Choice<T extends string> = {
  value: T;
  label: string;
  /** One plain sentence under the label: what this choice means. */
  description: string;
  icon: Icon;
  tone?: Tone;
};

type ChoiceCardsProps<T extends string> = {
  /** The question, e.g. "Ku u gjet?". */
  label: string;
  options: Choice<T>[];
  /** '' while nothing is chosen. */
  value: T | '';
  onChange: (value: T) => void;
  error?: string;
  /** Two columns from the small breakpoint up. */
  columns?: 1 | 2;
  /** Admin density: smaller icon and type, still ≥ 44px tall. */
  dense?: boolean;
};

/**
 * A few big choices instead of a dropdown: each a tappable card (well
 * over 44px) with an icon, a word and one sentence. A radio group for
 * screen readers; the arrow keys move between the choices.
 */
function ChoiceCards<T extends string>({
  label,
  options,
  value,
  onChange,
  error,
  columns = 1,
  dense = false,
}: ChoiceCardsProps<T>) {
  const labelId = useId();
  const errorId = useId();

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    const step =
      e.key === 'ArrowDown' || e.key === 'ArrowRight'
        ? 1
        : e.key === 'ArrowUp' || e.key === 'ArrowLeft'
          ? -1
          : 0;
    if (step === 0) return;
    e.preventDefault();
    const next = options[(index + step + options.length) % options.length];
    if (!next) return;
    onChange(next.value);
    const group = e.currentTarget.parentElement;
    group?.querySelector<HTMLElement>(`[data-value="${next.value}"]`)?.focus();
  };

  return (
    <Box>
      <Text
        id={labelId}
        className={`mb-2 font-medium text-default ${dense ? 'text-sm' : 'text-base'}`}
      >
        {label}{' '}
        <span className='text-danger-fg' aria-hidden>
          *
        </span>
      </Text>
      <Box
        role='radiogroup'
        aria-labelledby={labelId}
        aria-describedby={error ? errorId : undefined}
        aria-invalid={Boolean(error)}
        className={`grid ${dense ? 'gap-2' : 'gap-3'} ${columns === 2 ? 'sm:grid-cols-2' : ''}`}
      >
        {options.map((option, index) => {
          const checked = option.value === value;
          const focusable = checked || (value === '' && index === 0);
          return (
            <UnstyledButton
              key={option.value}
              role='radio'
              aria-checked={checked}
              data-value={option.value}
              tabIndex={focusable ? 0 : -1}
              onClick={() => onChange(option.value)}
              onKeyDown={(e) => onKeyDown(e, index)}
              className={`flex items-center gap-3 rounded-xl px-3 text-left ${
                dense ? 'min-h-[52px] py-2' : 'min-h-[64px] py-3'
              } transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                checked
                  ? 'bg-primary-soft ring-2 ring-primary'
                  : 'bg-surface ring-1 ring-line-strong hover:bg-surface-hover'
              }`}
            >
              <IconTile
                icon={option.icon}
                tone={option.tone ?? 'primary'}
                size={dense ? 'sm' : 'md'}
              />
              <Box className='min-w-0 flex-1'>
                <Text
                  className={`font-semibold text-default ${dense ? 'text-sm' : 'text-base'}`}
                >
                  {option.label}
                </Text>
                <Text
                  className={`text-secondary ${dense ? 'text-[13px] leading-snug' : 'text-sm'}`}
                >
                  {option.description}
                </Text>
              </Box>
              {checked ? (
                <IconCircleCheckFilled
                  size={dense ? 20 : 26}
                  className='shrink-0 text-primary-fg'
                  aria-hidden
                />
              ) : (
                <IconCircle
                  size={dense ? 20 : 26}
                  className='shrink-0 text-tertiary'
                  aria-hidden
                />
              )}
            </UnstyledButton>
          );
        })}
      </Box>
      {error && (
        <Text id={errorId} className='mt-1 text-sm text-danger-fg'>
          {error}
        </Text>
      )}
    </Box>
  );
}

export default ChoiceCards;
