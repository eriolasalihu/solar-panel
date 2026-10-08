import { Box, Button } from '@mantine/core';
import { IconArrowLeft } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { DpPageHeader } from '@/components/common';
import { PROJECT_ACTIONS } from '@/config';
import { useProjectActions } from '@/hooks';
import { ROUTE_PATHS } from '@/routes/paths';
import { stageSentence } from '@/utils';
import ProjectMoreMenu from './ProjectMoreMenu';
import ProjectStatusBadge from './ProjectStatusBadge';

/** "← Projektet", the title, "PRJ-2026-031 · Faza 7 nga 9: Instalimi". */
const ProjectHeader = () => {
  const { project } = useProjectActions();
  return (
    <Box className='flex flex-col gap-3'>
      <Box className='flex items-center justify-between gap-2'>
        <Button
          component={Link}
          to={ROUTE_PATHS.PROJECTS}
          size='md'
          variant='subtle'
          className='-ml-3'
          leftSection={<IconArrowLeft size={20} aria-hidden />}
        >
          {PROJECT_ACTIONS.back}
        </Button>
        <ProjectMoreMenu />
      </Box>
      <DpPageHeader
        title={project.title}
        aside={<ProjectStatusBadge status={project.status} />}
        description={
          <>
            {project.code} · {stageSentence(project)}
            <br />
            {project.client.name}
          </>
        }
      />
    </Box>
  );
};

export default ProjectHeader;
