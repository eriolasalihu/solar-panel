import { Box, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import { Card } from '@/components/common';
import { PROJECT_STATUS_LOOKS } from '@/config';
import type { IProjectListItem } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import { formatDate, projectSubtitle, stageShort } from '@/utils';
import ProjectStatusBadge from './ProjectStatusBadge';

/**
 * A project as a card (the board, and the list on a phone): status, title,
 * size, the next step, the stage and the deadline. The left edge takes the
 * status color; the whole card opens the profile.
 */
const ProjectCard = ({ project }: { project: IProjectListItem }) => (
  <Card
    component={Link}
    to={projectPath(project.id)}
    interactive
    padding='none'
    tone={PROJECT_STATUS_LOOKS[project.status].tone}
    className='flex flex-col items-start gap-2 p-4'
  >
    <ProjectStatusBadge status={project.status} />
    <Box className='min-w-0 self-stretch'>
      <Text className='text-lg font-bold leading-snug text-default'>
        {project.title}
      </Text>
      <Text className='text-base text-secondary'>
        {projectSubtitle(project)}
      </Text>
    </Box>
    {project.nextStep && (
      <Text className='text-base text-default'>
        <span className='text-secondary'>Hapi i radhës: </span>
        {project.nextStep}
      </Text>
    )}
    <Box className='mt-1 flex flex-wrap justify-between gap-x-4 gap-y-1 self-stretch border-t border-line pt-2 text-sm text-secondary'>
      <span>Faza {stageShort(project)}</span>
      {project.stageDueAt && (
        <span
          className={
            project.daysLate > 0 ? 'font-semibold text-danger-fg' : undefined
          }
        >
          Afati {formatDate(project.stageDueAt, 'dd.MM')}
        </span>
      )}
    </Box>
  </Card>
);

export default ProjectCard;
