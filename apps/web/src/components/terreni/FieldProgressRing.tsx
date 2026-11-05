import { Box, Text } from '@mantine/core';
import { CountUp } from '@/components/common';
import { FIELD_PHASE_ORDER, fieldPct } from '@/config';
import { FieldPhaseStatus, type FieldPhaseSummary } from '@/interfaces';

const SIZE = 104;
const STROKE = 8;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;
const SLOT = C / FIELD_PHASE_ORDER.length;
// Room between two segments, plus the round caps (half a stroke each end).
const GAP = 4 + STROKE;

const FILL: Partial<Record<FieldPhaseStatus, string>> = {
  [FieldPhaseStatus.DONE]: 'text-success-solid',
  [FieldPhaseStatus.IN_PROGRESS]: 'text-primary',
};

/**
 * The project's field progress as a ring of 9 segments, one per phase
 * (clockwise from the top, phase 1 first): green when done, blue as far as
 * it has come, a light track otherwise. The overall percentage counts up
 * in the middle, with how many phases are done under it. Smaller on a
 * phone (the SVG scales with its box).
 */
const FieldProgressRing = ({
  pct,
  phases,
}: {
  pct: number;
  phases: FieldPhaseSummary[];
}) => {
  const byKey = new Map(phases.map((p) => [p.phase, p]));
  const done = phases.filter((p) => p.status === FieldPhaseStatus.DONE).length;
  const segment = (i: number, share: number, className: string) => {
    const length = Math.max(0, (SLOT - GAP) * share);
    return (
      <circle
        key={`${className}-${i}`}
        cx={SIZE / 2}
        cy={SIZE / 2}
        r={R}
        fill='none'
        strokeWidth={STROKE}
        strokeLinecap='round'
        className={`stroke-current transition-[stroke-dasharray] duration-700 ${className}`}
        strokeDasharray={`${length} ${C}`}
        strokeDashoffset={-(i * SLOT + GAP / 2)}
      />
    );
  };

  return (
    <Box
      role='img'
      aria-label={`Progresi në terren ${fieldPct(pct)}%, ${done} nga ${FIELD_PHASE_ORDER.length} faza të kryera`}
      className='relative h-20 w-20 shrink-0 sm:h-[104px] sm:w-[104px]'
    >
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className='h-full w-full -rotate-90'
        aria-hidden
      >
        {FIELD_PHASE_ORDER.map((_, i) => segment(i, 1, 'text-line'))}
        {FIELD_PHASE_ORDER.map((key, i) => {
          const p = byKey.get(key);
          const fill = p && FILL[p.status];
          if (!p || !fill) return null;
          const share =
            p.status === FieldPhaseStatus.DONE ? 1 : fieldPct(p.pct) / 100;
          return share > 0 ? segment(i, share, fill) : null;
        })}
      </svg>
      <Box className='absolute inset-0 flex flex-col items-center justify-center leading-none'>
        <Text className='text-lg font-bold tabular-nums tracking-tight text-navy-fg sm:text-2xl'>
          <CountUp value={fieldPct(pct)} />
          <span className='ml-px text-xs font-semibold text-secondary sm:text-sm'>
            %
          </span>
        </Text>
        <Text className='mt-0.5 text-[9px] font-medium uppercase tracking-wide text-tertiary sm:mt-1 sm:text-[10px]'>
          {done}/{FIELD_PHASE_ORDER.length} faza
        </Text>
      </Box>
    </Box>
  );
};

export default FieldProgressRing;
