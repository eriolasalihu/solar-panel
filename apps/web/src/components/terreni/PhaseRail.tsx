import { Box, Text, UnstyledButton } from '@mantine/core';
import { IconAlertTriangleFilled, IconCheck } from '@tabler/icons-react';
import { useEffect, useRef } from 'react';
import { PhaseSketch } from '@/components/field';
import {
  FIELD_CRITICAL_PHASES,
  FIELD_PHASE_ORDER,
  FIELD_PHASE_SHORT,
  FIELD_PHASE_STATUS_LOOKS,
  fieldPct,
  fieldPhaseNumber,
  fieldPhaseTone,
  TONE_DOT_CLASSES,
} from '@/config';
import {
  FieldPhaseStatus,
  type FieldPhaseKey,
  type FieldPhaseSummary,
} from '@/interfaces';

type PhaseRailProps = {
  phases: (FieldPhaseSummary & { late?: boolean })[];
  current: FieldPhaseKey | null;
  selected: FieldPhaseKey;
  onSelect: (phase: FieldPhaseKey) => void;
};

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/**
 * The 9 phases side by side, each known by its sketch: number and short
 * name, a thin progress bar, a tick when done. The current phase carries a
 * sun-yellow bar under its card (apart from the card, so it never cuts
 * the outline), critical phases (3, 5, 8) a yellow warning mark, the
 * picked one is outlined. Scrolls sideways on a phone and keeps the picked
 * phase in view; the scroller's padding keeps the outline from being
 * clipped.
 */
const PhaseRail = ({ phases, current, selected, onSelect }: PhaseRailProps) => {
  const byKey = new Map(phases.map((p) => [p.phase, p]));
  const selectedRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    selectedRef.current?.scrollIntoView({
      block: 'nearest',
      inline: 'center',
      behavior: 'smooth',
    });
  }, [selected]);

  return (
    <Box
      component='nav'
      aria-label='Fazat e terrenit'
      className='-mx-4 overflow-x-auto px-4 pb-3 pt-1 [scrollbar-width:none] md:-mx-1 md:px-1 [&::-webkit-scrollbar]:hidden'
    >
      <Box component='ol' className='flex w-max gap-2 md:w-full'>
        {FIELD_PHASE_ORDER.map((key) => {
          const p = byKey.get(key);
          const status = p?.status ?? FieldPhaseStatus.NOT_STARTED;
          const pct = p ? fieldPct(p.pct) : 0;
          const isSelected = key === selected;
          const isCurrent = key === current;
          const critical = FIELD_CRITICAL_PHASES.has(key);
          const tone = fieldPhaseTone(status, p?.late);
          return (
            <li key={key} className='md:min-w-0 md:flex-1'>
              <UnstyledButton
                ref={isSelected ? selectedRef : undefined}
                onClick={() => onSelect(key)}
                aria-pressed={isSelected}
                aria-label={`Faza ${fieldPhaseNumber(key)} ${FIELD_PHASE_SHORT[key]}: ${
                  FIELD_PHASE_STATUS_LOOKS[status].label
                }, ${pct}%${isCurrent ? ', faza aktuale' : ''}${
                  critical ? ', fazë kritike' : ''
                }`}
                className={`relative flex w-[76px] flex-col items-center gap-1 rounded-xl px-1 pb-2 pt-1.5 ring-1 transition-colors md:w-full ${FOCUS} ${
                  isSelected
                    ? 'bg-primary-soft ring-2 ring-primary'
                    : 'bg-surface ring-line hover:bg-surface-hover'
                }`}
              >
                {critical && (
                  <IconAlertTriangleFilled
                    size={16}
                    aria-hidden
                    className='absolute left-1 top-1 z-[1] text-accent'
                  />
                )}
                {status === FieldPhaseStatus.DONE && (
                  <span className='absolute right-1 top-1 z-[1] flex h-4 w-4 items-center justify-center rounded-full bg-success-solid text-on-primary'>
                    <IconCheck size={12} stroke={3} aria-hidden />
                  </span>
                )}
                <PhaseSketch
                  phase={key}
                  size='icon'
                  className={
                    status === FieldPhaseStatus.NOT_STARTED ? 'opacity-70' : ''
                  }
                />
                <Text
                  component='span'
                  className={`w-full truncate text-center text-xs font-semibold leading-tight ${
                    isSelected ? 'text-primary-fg' : 'text-default'
                  }`}
                >
                  {fieldPhaseNumber(key)}. {FIELD_PHASE_SHORT[key]}
                </Text>
                <span className='relative block h-1.5 w-full overflow-hidden rounded-full bg-line'>
                  <span
                    className={`absolute inset-y-0 left-0 rounded-full ${TONE_DOT_CLASSES[tone]}`}
                    style={{ width: `${pct}%` }}
                  />
                </span>
                {isCurrent && (
                  <span className='absolute inset-x-4 -bottom-2.5 h-1 rounded-full bg-accent' />
                )}
              </UnstyledButton>
            </li>
          );
        })}
      </Box>
    </Box>
  );
};

export default PhaseRail;
