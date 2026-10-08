import { Box, Text } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import { ENGINEER_PHASES } from '@/config';
import type { IEngineerProject } from '@/interfaces';
import { phasesDone } from '@/utils';

const CIRCLE = {
  done: 'bg-success-solid text-on-primary',
  current: 'bg-accent text-on-accent ring-4 ring-accent/40',
  future: 'bg-line text-secondary',
} as const;

/**
 * The 7 phases top to bottom: done ones ticked green, the current one
 * yellow "në punë", the rest gray, each with its short line from the PDF.
 */
const PhaseStepper = ({
  project,
}: {
  project: Pick<IEngineerProject, 'phase' | 'finished'>;
}) => {
  const done = phasesDone(project);
  return (
    <Box
      component='ol'
      aria-label='Fazat e projektit'
      className='flex flex-col'
    >
      {ENGINEER_PHASES.map((p, i) => {
        const state = i < done ? 'done' : i === done ? 'current' : 'future';
        return (
          <Box
            component='li'
            key={p.phase}
            aria-current={state === 'current' ? 'step' : undefined}
            className='relative flex gap-3 pb-4 last:pb-0'
          >
            {i < ENGINEER_PHASES.length - 1 && (
              <span
                aria-hidden
                className={`absolute left-[19px] top-10 h-[calc(100%-2.5rem)] w-0.5 ${
                  state === 'done' ? 'bg-success-solid' : 'bg-line'
                }`}
              />
            )}
            <span
              aria-hidden
              className={`z-[1] flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base font-bold ${CIRCLE[state]}`}
            >
              {state === 'done' ? <IconCheck size={22} /> : i + 1}
            </span>
            <Box className='min-w-0 pt-1.5'>
              <Text
                className={`text-base ${
                  state === 'current'
                    ? 'font-bold text-default'
                    : 'font-medium text-secondary'
                }`}
              >
                <span className='sr-only'>
                  Faza {i + 1}
                  {state === 'done' ? ', u krye' : ''}:{' '}
                </span>
                {p.label}
                {state === 'current' && (
                  <span className='ml-2 rounded-full bg-accent px-2 py-0.5 text-sm font-semibold text-on-accent'>
                    në punë
                  </span>
                )}
              </Text>
              <Text className='text-sm text-secondary'>
                {p.short} · {p.screen}
              </Text>
            </Box>
          </Box>
        );
      })}
    </Box>
  );
};

export default PhaseStepper;
