import { Box, Button, Progress, Text, UnstyledButton } from '@mantine/core';
import {
  IconArrowRight,
  IconCalendarEvent,
  IconChevronRight,
  IconCircleCheck,
  IconFlag,
  IconPencil,
  type Icon,
} from '@tabler/icons-react';
import { useId } from 'react';
import { Card, IconTile, StatusPill } from '@/components/common';
import { PROJECT_ACTIONS } from '@/config';
import { useProjectActions, useProjectStageMove } from '@/hooks';
import { formatDayLabel } from '@/utils';

/** A row at the bottom of the card: icon, words, chevron. */
const ActionRow = ({
  icon: RowIcon,
  label,
  onClick,
}: {
  icon: Icon;
  label: string;
  onClick: () => void;
}) => (
  <UnstyledButton
    onClick={onClick}
    className='flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-default transition-colors hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary'
  >
    <RowIcon size={16} aria-hidden className='shrink-0 text-secondary' />
    <span className='flex-1'>{label}</span>
    <IconChevronRight
      size={16}
      aria-hidden
      className='shrink-0 text-tertiary'
    />
  </UnstyledButton>
);

/**
 * The one main action of the profile, at the top of the side column: what
 * comes next, the stage's deadline as a pill, the checklist as a progress
 * bar, and "Kalo te …" once the list is done. Until then a sentence says
 * what's missing, with "Kalo gjithsesi…" for moving on with a reason. The
 * deadline and the details change from the rows at the bottom.
 */
const NextStepCard = () => {
  const { project, open } = useProjectActions();
  const move = useProjectStageMove(project);
  const titleId = useId();
  const late = project.daysLate > 0;
  const percent = move.total ? Math.round((move.done / move.total) * 100) : 100;

  return (
    <Card
      padding='none'
      component='section'
      aria-labelledby={titleId}
      className='overflow-hidden'
    >
      <Box className='flex flex-col gap-3 p-4'>
        <Box className='flex items-start gap-3'>
          <IconTile icon={IconFlag} tone='primary' size='sm' />
          <Box className='min-w-0'>
            <Text
              component='h2'
              id={titleId}
              className='text-xs font-semibold uppercase tracking-wide text-secondary'
            >
              Hapi i radhës
            </Text>
            <Text className='mt-0.5 text-sm font-semibold leading-snug text-default'>
              {project.nextStep ?? 'Lista e kësaj faze është plotësuar.'}
            </Text>
          </Box>
        </Box>

        <Box>
          <StatusPill
            size='sm'
            look={{
              label: project.stageDueAt
                ? late
                  ? `${project.daysLate} ditë vonesë · afati ${formatDayLabel(project.stageDueAt)}`
                  : `Afati: ${formatDayLabel(project.stageDueAt)}`
                : 'Kjo fazë nuk ka afat',
              tone: late ? 'danger' : 'neutral',
              icon: IconCalendarEvent,
            }}
          />
        </Box>

        {move.next ? (
          <>
            <Box>
              <Box className='flex items-center justify-between text-xs'>
                <Text className='text-xs text-secondary'>
                  Lista e kontrollit
                </Text>
                <Text className='text-xs font-semibold tabular-nums text-default'>
                  {move.done} nga {move.total}
                </Text>
              </Box>
              <Progress
                mt={6}
                size='sm'
                radius='xl'
                value={percent}
                color={move.complete ? 'success' : 'primary'}
                aria-label={`Lista e kontrollit: ${move.done} nga ${move.total}`}
              />
            </Box>

            {move.complete ? (
              <Button
                size='sm'
                fullWidth
                rightSection={<IconArrowRight size={16} aria-hidden />}
                classNames={{
                  root: 'h-auto min-h-9 py-2',
                  label: 'whitespace-normal leading-snug',
                }}
                onClick={() => open({ kind: 'advance', force: false })}
              >
                Kalo te {move.next.label}
              </Button>
            ) : (
              // Not a greyed-out button: say what's missing instead.
              <Box className='rounded-lg bg-surface-muted px-3 py-2.5'>
                <Text className='text-xs leading-snug text-secondary'>
                  Plotësoni listën që projekti të kalojë te{' '}
                  <span className='font-semibold text-default'>
                    {move.next.label}
                  </span>
                  .
                </Text>
                <Button
                  variant='subtle'
                  size='compact-xs'
                  color='warning'
                  // The token text colour: ≥ 4.5:1 on the muted surface in both schemes.
                  c='var(--ds-warning-fg)'
                  className='-ml-1.5 mt-1'
                  onClick={() => open({ kind: 'advance', force: true })}
                >
                  {PROJECT_ACTIONS.forceAdvance}
                </Button>
              </Box>
            )}
          </>
        ) : (
          <Text className='flex items-center gap-1.5 text-sm font-medium text-success-fg'>
            <IconCircleCheck size={16} aria-hidden />
            Projekti është në fazën e fundit: garancia.
          </Text>
        )}
      </Box>

      <Box className='divide-y divide-line border-t border-line'>
        <ActionRow
          icon={IconCalendarEvent}
          label={PROJECT_ACTIONS.changeDue}
          onClick={() => open({ kind: 'dueDate' })}
        />
        <ActionRow
          icon={IconPencil}
          label={PROJECT_ACTIONS.edit}
          onClick={() => open({ kind: 'edit' })}
        />
      </Box>
    </Card>
  );
};

export default NextStepCard;
