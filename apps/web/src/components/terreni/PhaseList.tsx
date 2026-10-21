import { Box, Text, UnstyledButton } from '@mantine/core';
import { IconAlertTriangleFilled, IconCheck } from '@tabler/icons-react';
import { cx } from '@/components/common/cx';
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

type PhaseListProps = {
  phases: (FieldPhaseSummary & { late?: boolean })[];
  current: FieldPhaseKey | null;
  selected: FieldPhaseKey;
  onSelect: (phase: FieldPhaseKey) => void;
};

/**
 * The 10 phases as a list down the side (computers): each with its sketch,
 * the full short name, "në punë" under the name of every phase being
 * worked on (several can run at once), its percentage and a thin bar.
 * Done phases carry a tick, critical ones a yellow mark, the earliest one
 * in work a sun-yellow edge; the picked one is tinted. On a phone
 * PhaseRail is used.
 */
const PhaseList = ({ phases, current, selected, onSelect }: PhaseListProps) => {
  const byKey = new Map(phases.map((p) => [p.phase, p]));
  return (
    <Box component='nav' aria-label='Fazat e terrenit'>
      <Box component='ol' className='flex flex-col gap-1'>
        {FIELD_PHASE_ORDER.map((key) => {
          const p = byKey.get(key);
          const status = p?.status ?? FieldPhaseStatus.NOT_STARTED;
          const pct = p ? fieldPct(p.pct) : 0;
          const isSelected = key === selected;
          const isCurrent = key === current;
          const critical = FIELD_CRITICAL_PHASES.has(key);
          const look = FIELD_PHASE_STATUS_LOOKS[status];
          return (
            <li key={key}>
              <UnstyledButton
                onClick={() => onSelect(key)}
                aria-pressed={isSelected}
                aria-label={`Faza ${fieldPhaseNumber(key)} ${FIELD_PHASE_SHORT[key]}: ${look.label}, ${pct}%${isCurrent ? ', faza aktuale' : ''}${critical ? ', fazë kritike' : ''}`}
                className={cx(
                  'relative flex w-full items-center gap-3 rounded-xl py-2 pl-3 pr-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
                  isSelected
                    ? 'bg-primary-soft ring-1 ring-primary/40'
                    : 'hover:bg-surface-hover',
                )}
              >
                {isCurrent && (
                  <span
                    aria-hidden
                    className='absolute inset-y-2 left-0 w-1 rounded-full bg-accent'
                  />
                )}
                <PhaseSketch
                  phase={key}
                  size='icon'
                  className={
                    status === FieldPhaseStatus.NOT_STARTED ? 'opacity-60' : ''
                  }
                />
                <Box className='min-w-0 flex-1'>
                  <Text
                    className={cx(
                      'flex items-center gap-1 truncate text-sm font-semibold',
                      isSelected ? 'text-primary-fg' : 'text-default',
                    )}
                  >
                    {fieldPhaseNumber(key)}. {FIELD_PHASE_SHORT[key]}
                    {critical && (
                      <IconAlertTriangleFilled
                        size={13}
                        aria-hidden
                        className='shrink-0 text-accent'
                      />
                    )}
                  </Text>
                  {status === FieldPhaseStatus.IN_PROGRESS && (
                    <Text className='text-[11px] font-medium text-info-fg'>
                      në punë
                    </Text>
                  )}
                  <Box className='mt-1 flex items-center gap-2'>
                    <span className='relative block h-1 flex-1 overflow-hidden rounded-full bg-line'>
                      <span
                        className={cx(
                          'absolute inset-y-0 left-0 rounded-full',
                          TONE_DOT_CLASSES[fieldPhaseTone(status, p?.late)],
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </span>
                    <span className='w-9 text-right text-[11px] tabular-nums text-secondary'>
                      {pct}%
                    </span>
                  </Box>
                </Box>
                {status === FieldPhaseStatus.DONE && (
                  <span className='flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success-solid text-on-primary'>
                    <IconCheck size={13} stroke={3} aria-hidden />
                  </span>
                )}
              </UnstyledButton>
            </li>
          );
        })}
      </Box>
    </Box>
  );
};

export default PhaseList;
