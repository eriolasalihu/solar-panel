import { Box, Button, Text } from '@mantine/core';
import {
  IconArrowRight,
  IconCalendarEvent,
  IconPencil,
} from '@tabler/icons-react';
import { Card } from '@/components/common';
import { PROJECT_ACTIONS } from '@/config';
import { useProjectActions, useProjectStageMove } from '@/hooks';
import { formatDayLabel } from '@/utils';

/**
 * The one main action of the profile: the next step in a sentence and
 * "Kalo te faza tjetër", available once the checklist is done (or with a
 * reason, "Kalo gjithsesi…"). Deadline and details change from here too.
 */
const NextStepCard = () => {
  const { project, open } = useProjectActions();
  const move = useProjectStageMove(project);

  return (
    <Card tone='primary' tinted className='flex flex-col gap-4'>
      <Box>
        <Text className='text-lg text-default'>
          <strong>Hapi i radhës:</strong>{' '}
          {project.nextStep ?? 'Lista e kësaj faze është plotësuar.'}
        </Text>
        <Text className='text-base text-secondary'>
          {project.stageDueAt
            ? `Afati i fazës: ${formatDayLabel(project.stageDueAt)}${
                project.daysLate > 0 ? ` (${project.daysLate} ditë vonesë)` : ''
              }.`
            : 'Kjo fazë nuk ka afat.'}
        </Text>
      </Box>

      {move.next ? (
        <Box className='flex flex-col gap-2'>
          <Button
            size='lg'
            fullWidth
            className='sm:w-auto sm:self-start'
            rightSection={<IconArrowRight size={22} aria-hidden />}
            disabled={!move.complete}
            onClick={() => open({ kind: 'advance', force: false })}
          >
            {PROJECT_ACTIONS.advance}: {move.next.label}
          </Button>
          {!move.complete && (
            <Box className='flex flex-wrap items-center gap-x-3'>
              <Text className='text-base text-default'>
                Plotësoni listën e kontrollit: {move.done} nga {move.total}.
              </Text>
              <Button
                variant='subtle'
                size='md'
                color='warning'
                // The token text colour: ≥ 4.5:1 on the primary tint in both schemes.
                c='var(--ds-warning-fg)'
                className='px-2'
                onClick={() => open({ kind: 'advance', force: true })}
              >
                {PROJECT_ACTIONS.forceAdvance}
              </Button>
            </Box>
          )}
        </Box>
      ) : (
        <Text className='text-base font-medium text-success-fg'>
          Projekti është në fazën e fundit: garancia.
        </Text>
      )}

      <Box className='flex flex-col gap-2 sm:flex-row'>
        <Button
          size='md'
          variant='default'
          leftSection={<IconCalendarEvent size={20} aria-hidden />}
          onClick={() => open({ kind: 'dueDate' })}
        >
          {PROJECT_ACTIONS.changeDue}
        </Button>
        <Button
          size='md'
          variant='default'
          leftSection={<IconPencil size={20} aria-hidden />}
          onClick={() => open({ kind: 'edit' })}
        >
          {PROJECT_ACTIONS.edit}
        </Button>
      </Box>
    </Card>
  );
};

export default NextStepCard;
