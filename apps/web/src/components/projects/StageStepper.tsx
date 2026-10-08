import { Box, Text } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import { useEffect, useRef } from 'react';
import { PROJECT_STAGES, STAGE_BY_KEY } from '@/config';
import type { ProjectStage } from '@/interfaces';

const CIRCLE = {
  done: 'bg-success-soft text-success-fg ring-1 ring-success-line',
  current: 'bg-accent text-on-accent ring-4 ring-accent/30',
  future: 'bg-surface-muted text-secondary ring-1 ring-line',
} as const;

/**
 * The 9 stages in a row: done ones ticked green, the current one sun yellow,
 * the rest neutral. On a phone it scrolls sideways, with the current stage
 * brought into view. `relative` keeps the sr-only labels inside the
 * scroller; without it they widen the page on a phone.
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
      className='relative -mx-4 flex snap-x gap-1 overflow-x-auto px-4 pb-2 [scrollbar-width:none] lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden'
    >
      {PROJECT_STAGES.map((s) => {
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
            className='flex w-[92px] shrink-0 snap-center flex-col items-center gap-1.5 text-center lg:w-auto lg:flex-1'
          >
            <span
              aria-hidden
              className={`flex h-10 w-10 items-center justify-center rounded-full text-base font-bold ${CIRCLE[state]}`}
            >
              {state === 'done' ? <IconCheck size={22} /> : s.number}
            </span>
            <Text
              className={`text-sm leading-tight ${
                state === 'current'
                  ? 'font-bold text-default'
                  : 'text-secondary'
              }`}
            >
              <span className='sr-only'>
                Faza {s.number}
                {state === 'done' ? ', u krye' : ''}:{' '}
              </span>
              {s.label}
            </Text>
          </Box>
        );
      })}
    </Box>
  );
};

export default StageStepper;
