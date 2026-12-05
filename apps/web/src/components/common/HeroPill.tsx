import type { ReactNode } from 'react';
import { cx } from './cx';

// Pills drawn for a navy hero band (a project's top).
const PILL = {
  soft: 'bg-on-navy/10 text-on-navy ring-on-navy/15',
  work: 'bg-accent/15 text-accent ring-accent/35',
  late: 'bg-danger-solid/25 text-on-navy ring-danger-solid/60',
  good: 'bg-success-solid/20 text-on-navy ring-success-solid/50',
  live: 'bg-success-solid/20 text-on-navy ring-success-solid/50',
} as const;

export type HeroPillTone = keyof typeof PILL;

/** A pill on the navy hero: type, what is in work, late, live. */
export const HeroPill = ({
  tone,
  children,
}: {
  tone: HeroPillTone;
  children: ReactNode;
}) => (
  <span
    className={cx(
      'inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold leading-tight ring-1',
      PILL[tone],
    )}
  >
    {tone === 'live' && (
      <span
        aria-hidden
        className='h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-success-solid'
      />
    )}
    {children}
  </span>
);
