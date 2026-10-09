import { Box, Text } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import { cx } from '@/components/common/cx';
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
  compact = false,
}: {
  project: Pick<IEngineerProject, 'phase' | 'finished'>;
  /** The split view on a computer: 28px circles, 14px/12px text. */
  compact?: boolean;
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
            className={cx(
              'relative flex last:pb-0',
              compact ? 'gap-2.5 pb-3' : 'gap-3 pb-4',
            )}
          >
            {/* The line joins the circles' centres: 19px/13px is half the
                circle less half the line, top is the circle's height. */}
            {i < ENGINEER_PHASES.length - 1 && (
              <span
                aria-hidden
                className={cx(
                  'absolute w-0.5',
                  compact
                    ? 'left-[13px] top-7 h-[calc(100%-1.75rem)]'
                    : 'left-[19px] top-10 h-[calc(100%-2.5rem)]',
                  state === 'done' ? 'bg-success-solid' : 'bg-line',
                )}
              />
            )}
            <span
              aria-hidden
              className={cx(
                'z-[1] flex shrink-0 items-center justify-center rounded-full font-bold',
                compact ? 'h-7 w-7 text-xs' : 'h-10 w-10 text-base',
                compact && state === 'current'
                  ? 'bg-accent text-on-accent ring-2 ring-accent/40'
                  : CIRCLE[state],
              )}
            >
              {state === 'done' ? (
                <IconCheck size={compact ? 16 : 22} />
              ) : (
                i + 1
              )}
            </span>
            <Box className={cx('min-w-0', compact ? 'pt-0.5' : 'pt-1.5')}>
              <Text
                className={cx(
                  compact ? 'text-sm' : 'text-base',
                  state === 'current'
                    ? 'font-bold text-default'
                    : 'font-medium text-secondary',
                )}
              >
                <span className='sr-only'>
                  Faza {i + 1}
                  {state === 'done' ? ', u krye' : ''}:{' '}
                </span>
                {p.label}
                {state === 'current' && (
                  <span
                    className={cx(
                      'ml-2 rounded-full bg-accent font-semibold text-on-accent',
                      compact ? 'px-1.5 py-px text-xs' : 'px-2 py-0.5 text-sm',
                    )}
                  >
                    në punë
                  </span>
                )}
              </Text>
              <Text
                className={cx(
                  'text-secondary',
                  compact ? 'text-xs' : 'text-sm',
                )}
              >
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
