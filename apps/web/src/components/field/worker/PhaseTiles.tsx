import { UnstyledButton } from '@mantine/core';
import { IconCircleCheckFilled } from '@tabler/icons-react';
import {
  FIELD_CRITICAL_PHASES,
  FIELD_PHASE_SHORT,
  fieldPhaseNumber,
} from '@/config';
import type { FieldPhaseKey } from '@/interfaces';
import PhaseSketch from '../PhaseSketch';

type PhaseTilesProps = {
  phases: FieldPhaseKey[];
  value: FieldPhaseKey | null;
  onChange: (phase: FieldPhaseKey) => void;
};

/**
 * The phase the report is about, as big sketch tiles (only the phases in
 * progress). The picked one has a blue ring and a check.
 */
const PhaseTiles = ({ phases, value, onChange }: PhaseTilesProps) => (
  <div role='radiogroup' aria-label='Faza' className='grid grid-cols-2 gap-3'>
    {phases.map((phase) => {
      const selected = phase === value;
      return (
        <UnstyledButton
          key={phase}
          role='radio'
          aria-checked={selected}
          onClick={() => onChange(phase)}
          className={`relative flex min-h-[132px] flex-col items-center gap-2 rounded-2xl p-3 text-center ring-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            selected
              ? 'bg-primary-soft ring-primary'
              : 'bg-surface ring-line hover:bg-surface-hover'
          }`}
        >
          <PhaseSketch
            phase={phase}
            size='sm'
            title=''
            className='w-full max-w-[120px]'
          />
          <span className='text-base font-bold leading-tight text-default'>
            {fieldPhaseNumber(phase)}. {FIELD_PHASE_SHORT[phase]}
          </span>
          {FIELD_CRITICAL_PHASES.has(phase) && (
            <span className='rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent-fg'>
              Kujdes i veçantë
            </span>
          )}
          {selected && (
            <IconCircleCheckFilled
              size={30}
              aria-hidden
              className='absolute right-2 top-2 text-primary'
            />
          )}
        </UnstyledButton>
      );
    })}
  </div>
);

export default PhaseTiles;
