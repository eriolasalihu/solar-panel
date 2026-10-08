import { Button, Text } from '@mantine/core';
import { IconCalculator } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { Card, SectionHeader } from '@/components/common';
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
}: RemainingCardProps) => {
  const total = project.tasks.length;
  return (
    <Card
      component='section'
      aria-labelledby='remaining-title'
      padding='none'
      className='border-t-4 border-t-accent p-4'
    >
      <SectionHeader
        id='remaining-title'
        title='Çka mbetet'
        action={
          <Text className='text-sm font-medium text-secondary'>
            {total - open.length} nga {total} të kryera
          </Text>
        }
        className='mb-2'
      />
      {open.length === 0 ? (
        <Text className='text-base text-secondary'>
          {ENGINEER_TEXT.remainingDone}
        </Text>
      ) : (
        <>
          <TaskList tasks={open} onToggle={onToggle} pendingId={pendingId} />
          <Text className='mt-2 border-t border-line pt-3 text-base text-secondary'>
            {remainingHint(project)}
          </Text>
          {project.phase === EngineerPhase.DESIGN && (
            <Button
              component={Link}
              to={engineerCalcPath(project.id)}
              size='lg'
              fullWidth
              mt='sm'
              leftSection={<IconCalculator size={22} aria-hidden />}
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
