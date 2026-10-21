import { Box, Button, Text, Title } from '@mantine/core';
import { IconArrowLeft } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { PROJECT_ACTIONS } from '@/config';
import { useProjectActions } from '@/hooks';
import { ROUTE_PATHS } from '@/routes/paths';
import ProjectMoreMenu from './ProjectMoreMenu';
import ProjectStatusBadge from './ProjectStatusBadge';

/**
 * The top of the profile's band: "← Projektet", the title with its status
 * and the "…" menu, then "PRJ-2026-031 · Klienti · Prishtinë". The stage
 * is left to the stepper and the tiles under it.
 */
const ProjectHeader = () => {
  const { project } = useProjectActions();
  return (
    <Box component='header' className='flex flex-col gap-1'>
      <Button
        component={Link}
        to={ROUTE_PATHS.PROJECTS}
        size='xs'
        variant='subtle'
        className='-ml-2 self-start'
        leftSection={<IconArrowLeft size={14} aria-hidden />}
      >
        {PROJECT_ACTIONS.back}
      </Button>
      <Box className='flex items-start justify-between gap-3'>
        <Box className='flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1'>
          <Title
            order={1}
            className='min-w-0 text-2xl font-semibold leading-tight text-navy-fg'
          >
            {project.title}
          </Title>
          <ProjectStatusBadge status={project.status} />
        </Box>
        <ProjectMoreMenu />
      </Box>
      <Text className='text-sm text-secondary'>
        {[project.code, project.client.name, project.location]
          .filter(Boolean)
          .join(' · ')}
      </Text>
    </Box>
  );
};

export default ProjectHeader;
