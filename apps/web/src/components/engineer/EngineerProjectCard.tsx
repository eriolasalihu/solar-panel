import { Box, Button, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import { Card, StatusPill } from '@/components/common';
import { cx } from '@/components/common/cx';
import {
  ENGINEER_BUTTON,
  PROJECT_CARD_ACTIONS,
  PROJECT_CARD_DONE_ACTION,
} from '@/config';
import { EngineerProjectStatus, type IEngineerProject } from '@/interfaces';
import { engineerProjectPath } from '@/routes/paths';
import { engineerProjectLine, engineerStatusLook } from '@/utils';
import PhaseProgress from './PhaseProgress';
import ProjectNextStep from './ProjectNextStep';

// The title is the card's link; its ::after covers the card so the whole
// card opens the project, while the action button sits above it (z-10).
// A link inside a link is invalid HTML, hence not `component={Link}`.
// The focus ring is drawn on the ::after, so it frames the whole card.
const STRETCH =
  'after:absolute after:inset-0 after:rounded-2xl after:content-[""] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-primary';

/**
 * A project in "Projektet": name and size, the chip, the 7 phases, what to
 * do next and the one button that goes where that is done.
 */
const EngineerProjectCard = ({ project }: { project: IEngineerProject }) => {
  const late = project.status === EngineerProjectStatus.LATE;
  const action = project.finished
    ? PROJECT_CARD_DONE_ACTION
    : PROJECT_CARD_ACTIONS[project.phase];
  const ActionIcon = action.icon;

  return (
    <Card
      padding='none'
      className='relative flex flex-col gap-3 p-4 transition-[box-shadow,transform] duration-150 hover:shadow-raised active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100'
    >
      <Box className='flex items-start justify-between gap-3'>
        <Box className='min-w-0'>
          <Link
            to={engineerProjectPath(project.id)}
            className={cx(
              STRETCH,
              'block break-words text-lg font-semibold leading-snug text-default',
            )}
          >
            {project.name}
          </Link>
          <Text className='text-sm text-secondary'>
            {engineerProjectLine(project)}
          </Text>
        </Box>
        <Box className='shrink-0'>
          <StatusPill look={engineerStatusLook(project)} />
        </Box>
      </Box>
      <PhaseProgress project={project} late={late} quiet />
      <ProjectNextStep project={project} />
      <Button
        component={Link}
        to={action.to(project.id)}
        size='md'
        mih={44}
        fullWidth
        variant={project.finished ? 'light' : 'filled'}
        className='relative z-10'
        // Every card has one; the name tells a screen reader which project.
        aria-label={`${action.label}: ${project.name}`}
        leftSection={<ActionIcon size={20} aria-hidden />}
        {...(project.finished ? ENGINEER_BUTTON.inkText : ENGINEER_BUTTON.ink)}
      >
        {action.label}
      </Button>
    </Card>
  );
};

export default EngineerProjectCard;
