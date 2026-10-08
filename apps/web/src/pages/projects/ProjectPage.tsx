import { Button } from '@mantine/core';
import { IconArrowLeft } from '@tabler/icons-react';
import { Link, useParams } from 'react-router-dom';
import { useProject } from '@/api/queries';
import { LoadState } from '@/components/common';
import { ProjectActionsProvider, ProjectProfile } from '@/components/projects';
import { PROJECT_ACTIONS, PROJECT_LOAD_ERRORS } from '@/config';
import { ROUTE_PATHS } from '@/routes/paths';

// One project's profile at '/projects/:id'.
const ProjectPage = () => {
  const { id } = useParams();
  const projectId = Number(id);
  const valid = Number.isInteger(projectId) && projectId > 0;
  const {
    data: project,
    isLoading,
    isError,
  } = useProject(valid ? projectId : null);

  if (project) {
    return (
      <ProjectActionsProvider project={project}>
        <ProjectProfile />
      </ProjectActionsProvider>
    );
  }

  return (
    <>
      <Button
        component={Link}
        to={ROUTE_PATHS.PROJECTS}
        size='md'
        variant='subtle'
        className='-ml-3 mb-4'
        leftSection={<IconArrowLeft size={20} aria-hidden />}
      >
        {PROJECT_ACTIONS.back}
      </Button>
      <LoadState
        loading={valid && isLoading}
        rows={5}
        error={
          !valid
            ? 'Ky projekt nuk ekziston. Kthehuni te projektet dhe zgjidhni një tjetër.'
            : isError
              ? PROJECT_LOAD_ERRORS.project
              : null
        }
        empty={null}
      >
        {null}
      </LoadState>
    </>
  );
};

export default ProjectPage;
