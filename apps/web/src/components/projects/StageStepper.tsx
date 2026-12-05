import { Box, Text, Tooltip, UnstyledButton } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import { cx } from '@/components/common';
import { PROJECT_STAGES, STAGE_BY_KEY } from '@/config';
import { useProjectActions, useProjectStageMove } from '@/hooks';
import type { ProjectStage } from '@/interfaces';

type State = 'done' | 'current' | 'future';

const CARD: Record<State, string> = {
  done: 'bg-surface ring-1 ring-line',
  current: 'bg-accent/10 ring-2 ring-accent/70',
  future: 'bg-surface ring-1 ring-line',
};

const DOT: Record<State, string> = {
  done: 'bg-success-solid text-on-primary',
  current: 'bg-accent text-on-accent',
  future: 'bg-surface-muted text-tertiary',
};

const BAR: Record<State, string> = {
  done: 'bg-success-solid',
  current: 'bg-accent',
  future: 'bg-line',
};

const STATE_WORDS: Record<State, string> = {
  done: 'U krye',
  current: 'Po punohet tani',
  future: 'Në vijim',
};

type StageStepperProps = {
  stage: ProjectStage;
  /** The stage the page shows (every tab filters to it). */
  selected: ProjectStage;
  onSelect: (stage: ProjectStage) => void;
  /** Inside the header card (no frame of its own). */
  embedded?: boolean;
};

/**
 * The 5 stages as cards, after the Terreni phase list: the number (a tick
 * when done), the name, where it is in words («U krye», «Po punohet
 * tani», «Në vijim») and a bar with its share done: full for done stages,
 * the checklist for the current one. The current card is sun yellow.
 * Each card is a button that filters the page to that stage; the picked
 * one turns blue with «Po e shihni». A phone scrolls them sideways.
 */
const StageStepper = ({
  stage,
  selected,
  onSelect,
  embedded = false,
}: StageStepperProps) => {
  const { project } = useProjectActions();
  const move = useProjectStageMove(project);
  const current = STAGE_BY_KEY[stage].number;
  const currentPct = move.total
    ? Math.round((move.done / move.total) * 100)
    : 0;

  return (
    <Box
      className={cx(
        'px-3 pb-3 pt-2.5',
        !embedded &&
          'rounded-card bg-surface shadow-card dark:ring-1 dark:ring-line',
      )}
    >
      <Box className='mb-2 flex items-baseline justify-between gap-3 px-0.5'>
        <Text className='text-[11px] font-bold uppercase tracking-wider text-tertiary'>
          Fazat e projektit
        </Text>
        <Text className='truncate text-xs text-tertiary max-sm:hidden'>
          Kliko një fazë për të parë vetëm punën e saj
        </Text>
      </Box>
      <Box
        component='ol'
        aria-label='Fazat e projektit'
        className='m-0 -mx-1 flex list-none gap-2.5 overflow-x-auto p-1 [scrollbar-width:none] sm:grid sm:grid-cols-5 [&::-webkit-scrollbar]:hidden'
      >
        {PROJECT_STAGES.map((s) => {
          const state: State =
            s.number < current
              ? 'done'
              : s.number === current
                ? 'current'
                : 'future';
          const picked = s.stage === selected && state !== 'current';
          const pct =
            state === 'done' ? 100 : state === 'current' ? currentPct : 0;
          return (
            <Box
              component='li'
              key={s.stage}
              aria-current={state === 'current' ? 'step' : undefined}
              className='min-w-[150px] flex-1 sm:min-w-0'
            >
              <Tooltip
                label={`${s.description} Kliko për të parë vetëm këtë fazë.`}
                withArrow
                openDelay={400}
                multiline
                maw={260}
              >
                <UnstyledButton
                  onClick={() => onSelect(s.stage)}
                  aria-pressed={s.stage === selected}
                  className={cx(
                    'flex h-full w-full flex-col gap-1.5 rounded-xl px-3 py-2 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                    picked
                      ? 'bg-primary-soft ring-2 ring-primary'
                      : cx(
                          CARD[state],
                          'hover:-translate-y-px hover:shadow-card',
                        ),
                  )}
                >
                  <Box className='flex min-w-0 items-center gap-2'>
                    <span
                      aria-hidden
                      className={cx(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums',
                        DOT[state],
                      )}
                    >
                      {state === 'done' ? (
                        <IconCheck size={12} stroke={3} />
                      ) : (
                        s.number
                      )}
                    </span>
                    <span
                      className={cx(
                        'min-w-0 truncate text-sm font-semibold leading-snug',
                        state === 'future' && !picked
                          ? 'text-secondary'
                          : picked
                            ? 'text-primary-fg'
                            : 'text-default',
                      )}
                    >
                      <span className='sr-only'>Faza {s.number}: </span>
                      {s.label}
                    </span>
                  </Box>
                  <Box className='mt-auto'>
                    <Box className='flex items-center justify-between text-xs'>
                      <span
                        className={cx(
                          picked
                            ? 'font-semibold text-primary-fg'
                            : state === 'done'
                              ? 'font-medium text-success-fg'
                              : state === 'current'
                                ? 'font-semibold text-warning-fg'
                                : 'text-tertiary',
                        )}
                      >
                        {picked ? 'Po e shihni' : STATE_WORDS[state]}
                      </span>
                      <span className='tabular-nums text-tertiary'>{pct}%</span>
                    </Box>
                    <span
                      aria-hidden
                      className='mt-1 block h-1 overflow-hidden rounded-full bg-surface-muted'
                    >
                      <span
                        className={cx('block h-full rounded-full', BAR[state])}
                        style={{ width: `${pct}%` }}
                      />
                    </span>
                  </Box>
                </UnstyledButton>
              </Tooltip>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
};

export default StageStepper;
