import { Box, Button, Text } from '@mantine/core';
import { IconCalculator } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Card, SectionHeader } from '@/components/common';
import { cx } from '@/components/common/cx';
import { ENGINEER_BUTTON, ENGINEER_TEXT } from '@/config';
import {
  EngineerPhase,
  type IEngineerProject,
  type IEngineerTask,
} from '@/interfaces';
import { engineerCalcPath } from '@/routes/paths';
import { remainingHint } from '@/utils';
import TaskList from './TaskList';

type RemainingCardProps = {
  project: IEngineerProject;
  open: IEngineerTask[];
  onToggle: (task: IEngineerTask) => void;
  pendingId: number | null;
  /**
   * The split view on a computer: admin sizes (14px title and rows, small
   * buttons) and `action` at the header's right.
   */
  compact?: boolean;
  /** Only with `compact`: e.g. "Raport nga terreni", beside the count. */
  action?: ReactNode;
};

/**
 * "Çka mbetet": what is left of the current phase, ready to tick, and
 * one line on where ticking it all leads.
 */
const RemainingCard = ({
  project,
  open,
  onToggle,
  pendingId,
  compact = false,
  action,
}: RemainingCardProps) => {
  const total = project.tasks.length;
  const count = (
    <Text
      className={cx(
        'font-medium text-secondary',
        compact ? 'text-xs tabular-nums' : 'text-sm',
      )}
    >
      {total - open.length} nga {total} të kryera
    </Text>
  );
  return (
    <Card
      component='section'
      aria-labelledby='remaining-title'
      padding='none'
      className={cx(
        'border-t-accent',
        compact ? 'border-t-2 p-4' : 'border-t-4 p-4',
      )}
    >
      {compact ? (
        // Admin card header: the title and its count on the left, the
        // panel's main action on the right, all on one 32px line.
        <Box className='mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2'>
          <Box className='flex min-w-0 items-baseline gap-2'>
            <Text
              component='h2'
              id='remaining-title'
              className='text-sm font-semibold text-default'
            >
              Çka mbetet
            </Text>
            {count}
          </Box>
          {action}
        </Box>
      ) : (
        <SectionHeader
          id='remaining-title'
          title='Çka mbetet'
          action={count}
          className='mb-2'
        />
      )}
      {open.length === 0 ? (
        <Text
          className={cx('text-secondary', compact ? 'text-sm' : 'text-base')}
        >
          {ENGINEER_TEXT.remainingDone}
        </Text>
      ) : (
        <>
          <TaskList
            tasks={open}
            onToggle={onToggle}
            pendingId={pendingId}
            compact={compact}
          />
          <Text
            className={cx(
              'mt-2 border-t border-line text-secondary',
              compact ? 'pt-2 text-xs' : 'pt-3 text-base',
            )}
          >
            {remainingHint(project)}
          </Text>
          {project.phase === EngineerPhase.DESIGN && (
            <Button
              component={Link}
              to={engineerCalcPath(project.id)}
              size={compact ? 'sm' : 'lg'}
              fullWidth={!compact}
              mt='sm'
              leftSection={
                <IconCalculator size={compact ? 16 : 22} aria-hidden />
              }
              {...ENGINEER_BUTTON.accent}
            >
              Hap «Kalkulo»
            </Button>
          )}
        </>
      )}
    </Card>
  );
};

export default RemainingCard;
