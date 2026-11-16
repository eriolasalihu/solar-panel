import { Box, Title, UnstyledButton } from '@mantine/core';
import type { ReactNode } from 'react';
import { Card, TagPill } from '@/components/common';
import { cx } from '@/components/common/cx';

interface FormCardProps {
  number: number;
  title: string;
  /** Who fills the card, when it is not the person asking. */
  tag?: string;
  children: ReactNode;
}

interface ChoiceProps {
  selected: boolean;
  onSelect: () => void;
  disabled?: boolean;
  /** A card (product, destination) or a small chip (quantity, person). */
  kind?: 'card' | 'chip';
  /**
   * One of a set where exactly one is chosen (a radio), or a shortcut
   * that may or may not match the value (a toggle button).
   */
  as?: 'radio' | 'toggle';
  children: ReactNode;
}

/** One numbered card of the form. */
export const FormCard = ({ number, title, tag, children }: FormCardProps) => (
  <Card padding='none' component='section' className='p-5'>
    <Box className='mb-4 flex items-center gap-3'>
      <Box
        aria-hidden
        className='flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sub font-bold text-on-primary'
      >
        {number}
      </Box>
      <Title order={2} className='text-title text-default'>
        {title}
      </Title>
      {tag && (
        <Box className='ml-auto'>
          <TagPill label={tag} />
        </Box>
      )}
    </Box>
    {children}
  </Card>
);

/** One option of a set: the chosen one navy-edged (card) or navy (chip). */
export const Choice = ({
  selected,
  onSelect,
  disabled = false,
  kind = 'card',
  as = 'radio',
  children,
}: ChoiceProps) => (
  <UnstyledButton
    {...(as === 'radio'
      ? { role: 'radio', 'aria-checked': selected }
      : { 'aria-pressed': selected })}
    disabled={disabled}
    onClick={onSelect}
    className={cx(
      'transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50',
      kind === 'card'
        ? 'rounded-tile px-4 py-3 ring-inset'
        : 'rounded-full px-4 py-2 text-sub font-bold',
      kind === 'card' &&
        (selected
          ? 'bg-primary-soft ring-2 ring-primary'
          : 'bg-surface ring-1 ring-line-strong hover:ring-secondary'),
      kind === 'chip' &&
        (selected
          ? 'bg-primary text-on-primary'
          : 'bg-surface-sunken text-default hover:bg-surface-hover'),
    )}
  >
    {children}
  </UnstyledButton>
);
