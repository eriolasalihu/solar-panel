import { Box, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import { Card, StatusPill } from '@/components/common';
import { EngineerProjectStatus, type IEngineerProject } from '@/interfaces';
import { engineerProjectPath } from '@/routes/paths';
import { engineerProjectLine, engineerStatusLook, phaseLine } from '@/utils';
import PhaseBar from './PhaseBar';

/** A project in "Projektet": name, size, chip, the 7 segments, the phase. */
const EngineerProjectCard = ({ project }: { project: IEngineerProject }) => (
  <Card
    component={Link}
    to={engineerProjectPath(project.id)}
    padding='none'
    interactive
    className='flex flex-col gap-3 p-4'
  >
    <Box className='flex flex-wrap items-start justify-between gap-2'>
      <Box className='min-w-0'>
        <Text className='text-lg font-bold leading-snug text-default'>
          {project.name}
        </Text>
        <Text className='text-base text-secondary'>
          {engineerProjectLine(project)}
        </Text>
      </Box>
      <StatusPill look={engineerStatusLook(project)} />
    </Box>
    <PhaseBar
      project={project}
      late={project.status === EngineerProjectStatus.LATE}
    />
    <Text className='text-base text-secondary'>{phaseLine(project)}</Text>
  </Card>
);

export default EngineerProjectCard;
