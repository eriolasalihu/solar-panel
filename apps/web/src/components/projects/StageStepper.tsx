import { Box, Text } from '@mantine/core';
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
 * The 9 stages in one row, joined by short lines between the circles
 * (never through them): done ones solid green with a tick, the current one
 * sun yellow with a halo and "tani" under its name, the rest outlined. On a
 * phone it scrolls sideways, with the current stage brought into view.
 * `relative` keeps the sr-only labels inside the scroller; without it they
 * widen the page on a phone.
 */
const StageStepper = ({ stage }: { stage: ProjectStage }) => {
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
            title={s.description}
            className='relative flex w-[84px] shrink-0 snap-center flex-col items-center gap-1.5 text-center lg:w-auto lg:flex-1'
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
            <span
              aria-hidden
              className={`relative flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold transition-colors ${CIRCLE[state]}`}
            >
              {state === 'done' ? <IconCheck size={16} stroke={3} /> : s.number}
            </span>
            <Text
              className={`px-0.5 text-xs leading-tight ${
                state === 'current'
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
          </Box>
        );
      })}
    </Box>
  );
};

export default StageStepper;
