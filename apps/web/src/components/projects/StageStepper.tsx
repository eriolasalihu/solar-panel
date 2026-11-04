import { Box, Text, UnstyledButton } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import { useEffect, useRef } from 'react';
import { PROJECT_STAGES, STAGE_BY_KEY } from '@/config';
import type { ProjectStage } from '@/interfaces';

// Solid fills, so nothing behind a circle ever shows through it.
const CIRCLE = {
  done: 'bg-success-solid text-white',
  current: 'bg-accent text-on-accent shadow-[0_0_0_5px] shadow-accent/25',
  future: 'bg-surface text-secondary ring-1 ring-line',
} as const;

/**
 * The 5 stages in one row, joined by short lines between the circles
 * (never through them): done ones solid green with a tick, the current one
 * sun yellow with a halo and "tani" under its name, the rest outlined. On a
 * phone it scrolls sideways, with the current stage brought into view.
 * Each stage is a button: it opens that stage's checklist and notes in
 * "Puna", so a finished stage can be read back; the open one is ringed.
 * `relative` keeps the sr-only labels inside the scroller; without it they
 * widen the page on a phone.
 */
type StageStepperProps = {
  stage: ProjectStage;
  /** The stage open in "Puna". */
  selected: ProjectStage;
  onSelect: (stage: ProjectStage) => void;
};

const StageStepper = ({ stage, selected, onSelect }: StageStepperProps) => {
  const current = STAGE_BY_KEY[stage].number;
  const currentRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    currentRef.current?.scrollIntoView({
      inline: 'center',
      block: 'nearest',
    });
  }, [stage]);

  return (
    <Box
      component='ol'
      aria-label='Fazat e projektit'
      className='relative -mx-4 flex snap-x overflow-x-auto px-4 pb-1 pt-1.5 [scrollbar-width:none] lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden'
    >
      {PROJECT_STAGES.map((s, i) => {
        const state =
          s.number < current
            ? 'done'
            : s.number === current
              ? 'current'
              : 'future';
        return (
          <Box
            component='li'
            key={s.stage}
            ref={state === 'current' ? currentRef : undefined}
            aria-current={state === 'current' ? 'step' : undefined}
            className='relative flex w-[84px] shrink-0 snap-center lg:w-auto lg:flex-1'
          >
            {/* The line from the previous circle's edge to this one's: green
                once we reached this stage. 20px = half a circle + a gap. */}
            {i > 0 && (
              <span
                aria-hidden
                className={`absolute left-[calc(-50%+20px)] right-[calc(50%+20px)] top-[15px] h-0.5 rounded-full ${
                  state === 'future' ? 'bg-line' : 'bg-success-solid'
                }`}
              />
            )}
            <UnstyledButton
              onClick={() => onSelect(s.stage)}
              aria-pressed={s.stage === selected}
              title={s.description}
              className='group flex w-full flex-col items-center gap-1.5 rounded-lg pb-1 text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
            >
              <span
                aria-hidden
                className={`relative flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold transition ${CIRCLE[state]} ${
                  s.stage === selected && state !== 'current'
                    ? 'outline outline-2 outline-offset-2 outline-primary'
                    : 'group-hover:scale-110'
                }`}
              >
                {state === 'done' ? (
                  <IconCheck size={16} stroke={3} />
                ) : (
                  s.number
                )}
              </span>
              <Text
                className={`px-0.5 text-xs leading-tight ${
                  s.stage === selected && state !== 'current'
                    ? 'font-bold text-primary-fg'
                    : state === 'current'
                      ? 'font-bold text-default'
                      : state === 'done'
                        ? 'font-medium text-default'
                        : 'text-tertiary'
                }`}
              >
                <span className='sr-only'>
                  Faza {s.number}
                  {state === 'done' ? ', u krye' : ''}:{' '}
                </span>
                {s.label}
              </Text>
              {state === 'current' && (
                <Text
                  aria-hidden
                  className='-mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-warning-fg'
                >
                  tani
                </Text>
              )}
            </UnstyledButton>
          </Box>
        );
      })}
    </Box>
  );
};

export default StageStepper;
