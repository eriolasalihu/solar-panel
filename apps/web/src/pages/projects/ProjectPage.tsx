import { Button } from '@mantine/core';
import { IconArrowLeft } from '@tabler/icons-react';
import { Link, useParams } from 'react-router-dom';
import { useOwnerKartela, useProject } from '@/api/queries';
import { LoadState, PageCrumbs } from '@/components/common';
import { ProjectActionsProvider, ProjectProfile } from '@/components/projects';
import { PROJECT_ACTIONS, PROJECT_LOAD_ERRORS } from '@/config';
import { useRoles } from '@/hooks';
import OwnerProjectPage from './OwnerProjectPage';
import { ROUTE_PATHS } from '@/routes/paths';

// One project's page at '/projects/:id': the owner's Kartela for owners
// and admins while OWNER_KARTELA is on, else the profile every role uses.
const ProjectPage = () => {
  const { id } = useParams();
  const projectId = Number(id);
  const valid = Number.isInteger(projectId) && projectId > 0;
  const {
    data: project,
    isLoading,
    isError,
  } = useProject(valid ? projectId : null);
  const { isOwner, isAdmin } = useRoles();
  // A URL never grants it: the role and the server's flag decide.
  const kartela = useOwnerKartela(isOwner || isAdmin);

  if (project && kartela.settled) {
    return (
      <ProjectActionsProvider project={project}>
        {/* In the dark top bar: «Projektet › Hotel, Deçan». */}
        <PageCrumbs
          items={[
            { label: PROJECT_ACTIONS.back, to: ROUTE_PATHS.PROJECTS },
            { label: project.title },
          ]}
        />
        {kartela.on ? (
          <OwnerProjectPage key={project.id} />
        ) : (
          <ProjectProfile />
        )}
      </ProjectActionsProvider>
    );
  }

  return (
    <>
      <Button
        component={Link}
        to={ROUTE_PATHS.PROJECTS}
        size='xs'
        variant='subtle'
        className='-ml-2 mb-3'
        leftSection={<IconArrowLeft size={14} aria-hidden />}
      >
        {PROJECT_ACTIONS.back}
      </Button>
      <LoadState
        loading={valid && (isLoading || (!!project && !kartela.settled))}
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
