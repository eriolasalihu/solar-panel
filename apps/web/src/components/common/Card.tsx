import { Box, createPolymorphicComponent, type BoxProps } from '@mantine/core';
import { forwardRef, type ReactNode } from 'react';
import { TONE_EDGE_CLASSES, TONE_SURFACE_CLASSES, type Tone } from '@/config';
import { cx } from '@/components/common';

export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

type CardProps = BoxProps & {
  /** Inner spacing; 'md' (18px on phones, 24px from there) by default. */
  padding?: CardPadding;
  /** A coloured left edge saying what the card is about (late, done…). */
  tone?: Tone;
  /** With `tone`: the whole card takes the tone's soft tint (attention). */
  tinted?: boolean;
  /** Hover lift + focus ring; pair with `component={Link}` / 'button' / 'a'. */
  interactive?: boolean;
  /** The quieter inset surface (a box inside a card, a table head). */
  muted?: boolean;
  children?: ReactNode;
};

const PADDING: Record<CardPadding, string> = {
  none: '',
  sm: 'p-3 sm:p-4',
  md: 'p-[18px] sm:p-7',
  lg: 'p-6 sm:p-8',
};

/**
 * THE surface: every white rounded box (22px corners and a soft shadow,
 * floating on the page; a hairline instead of the shadow's lift in the
 * dark scheme) is a Card.
 * Use it instead of hand-written `rounded-2xl bg-white ring-1 ring-slate-200`.
 * Polymorphic: `<Card component={Link} to='/x' interactive>`.
 */
const CardBase = forwardRef<HTMLDivElement, CardProps>(
  (
    {
      padding = 'md',
      tone,
      tinted = false,
      interactive = false,
      muted = false,
      className,
      ...others
    },
    ref,
  ) => {
    const surface =
      tone && tinted
        ? TONE_SURFACE_CLASSES[tone]
        : muted
          ? 'bg-surface-muted ring-transparent'
          : 'bg-surface shadow-card ring-transparent dark:ring-line';
    return (
      <Box
        ref={ref}
        className={cx(
          'block min-w-0 rounded-card text-left ring-1',
          surface,
          PADDING[padding],
          tone && `border-l-4 ${TONE_EDGE_CLASSES[tone]}`,
          interactive &&
            'cursor-pointer transition-[box-shadow,transform] hover:-translate-y-px hover:shadow-raised focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          className,
        )}
        {...others}
      />
    );
  },
);
CardBase.displayName = 'Card';

const Card = createPolymorphicComponent<'div', CardProps>(CardBase);

export default Card;
