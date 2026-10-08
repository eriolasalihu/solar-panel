import { useId } from 'react';
import { FIELD_PHASE_TITLES } from '@/config';
import type { FieldPhaseKey } from '@/interfaces';
import { PHASE_SKETCHES } from './sketches';
import { SK } from './sketches/palette';

type PhaseSketchSize = 'icon' | 'sm' | 'md' | 'lg';

type PhaseSketchProps = {
  phase: FieldPhaseKey;
  /** icon 40px (rail, chips) · sm 72px · md 160px · lg full width up to 360px. */
  size?: PhaseSketchSize;
  /** What screen readers hear; the phase's title by default, '' = decorative. */
  title?: string;
  className?: string;
};

const WIDTH: Record<PhaseSketchSize, string> = {
  icon: 'w-10',
  sm: 'w-[72px]',
  md: 'w-40',
  lg: 'w-full max-w-[360px]',
};

/**
 * The flat illustration that identifies a field phase (the client's PDF
 * style): use it wherever a phase is picked or shown — the phase rail
 * (`icon`), the worker's phase tiles (`sm`), phase headers (`md`/`lg`).
 * Colours are design tokens (`--c-sk-*`), so it follows dark mode.
 */
const PhaseSketch = ({
  phase,
  size = 'md',
  title,
  className,
}: PhaseSketchProps) => {
  const Sketch = PHASE_SKETCHES[phase];
  const clip = useId();
  const radius = size === 'icon' ? 20 : 14;
  const label = title ?? FIELD_PHASE_TITLES[phase];
  return (
    <svg
      viewBox='0 0 160 120'
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      className={['block h-auto shrink-0', WIDTH[size], className]
        .filter(Boolean)
        .join(' ')}
    >
      <clipPath id={clip}>
        <rect width={160} height={120} rx={radius} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect width={160} height={120} fill={SK.sky} />
        <Sketch detail={size !== 'icon'} />
      </g>
    </svg>
  );
};

export default PhaseSketch;
