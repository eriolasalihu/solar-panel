import { Box } from '@mantine/core';
import {
  FIELD_PHASE_ORDER,
  FIELD_PHASE_SHORT,
  FIELD_PHASE_STATUS_LOOKS,
  fieldPct,
  fieldPhaseTone,
  TONE_DOT_CLASSES,
} from '@/config';
import type { FieldPhaseKey, FieldPhaseSummary } from '@/interfaces';

type PhaseMiniBarsProps = {
  phases: FieldPhaseSummary[];
  current: FieldPhaseKey | null;
  /** The project runs late: phases in progress turn red. */
  late?: boolean;
  /** Taller bars (cards on a phone) or thin ones (table cells). */
  size?: 'sm' | 'md';
  className?: string;
};

/**
 * The 10 phases as 10 small progress bars side by side: each fills by its
 * percentage (done green, in progress blue, late red), the current one
 * underlined in sun yellow.
 */
const PhaseMiniBars = ({
  phases,
  current,
  late = false,
  size = 'md',
  className,
}: PhaseMiniBarsProps) => {
  const byKey = new Map(phases.map((p) => [p.phase, p]));
  const label = FIELD_PHASE_ORDER.map((key) => {
    const p = byKey.get(key);
    return `${FIELD_PHASE_SHORT[key]} ${p ? `${fieldPct(p.pct)}%` : '0%'}`;
  }).join(', ');

  return (
    <Box
      role='img'
      aria-label={`Fazat: ${label}`}
      className={`flex items-end gap-[3px] ${className ?? ''}`}
    >
      {FIELD_PHASE_ORDER.map((key) => {
        const p = byKey.get(key);
        const pct = p ? fieldPct(p.pct) : 0;
        const tone = p ? fieldPhaseTone(p.status, late) : 'neutral';
        const isCurrent = key === current;
        return (
          <Box
            key={key}
            title={`${FIELD_PHASE_SHORT[key]}: ${
              p ? FIELD_PHASE_STATUS_LOOKS[p.status].label : ''
            } · ${pct}%`}
            className='flex flex-1 flex-col gap-[3px]'
          >
            <span
              className={`relative block w-full overflow-hidden rounded-full bg-line ${
                size === 'md' ? 'h-2.5' : 'h-1.5'
              }`}
            >
              <span
                className={`absolute inset-y-0 left-0 rounded-full ${TONE_DOT_CLASSES[tone]}`}
                style={{ width: `${pct}%` }}
              />
            </span>
            <span
              className={`block h-[3px] rounded-full ${
                isCurrent ? 'bg-accent' : 'bg-transparent'
              }`}
            />
          </Box>
        );
      })}
    </Box>
  );
};

export default PhaseMiniBars;
