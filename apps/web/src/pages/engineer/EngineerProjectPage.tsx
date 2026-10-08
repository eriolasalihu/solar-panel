import { Box, Button } from '@mantine/core';
import { IconArrowLeft, IconPlus } from '@tabler/icons-react';
import { Link, useParams } from 'react-router-dom';
import { useEngineerProject } from '@/api/queries';
import { DpPageHeader, LoadState, StatusPill } from '@/components/common';
import {
  EngineerSection,
  NextPhaseSection,
  PhaseProgress,
  PhasesAccordion,
  ProjectFacts,
  ProjectOffers,
  ProjectTasks,
  ReportHistory,
} from '@/components/engineer';
import { ENGINEER_BUTTON, ENGINEER_LOAD_ERRORS } from '@/config';
import { EngineerProjectStatus } from '@/interfaces';
import { ROUTE_PATHS, engineerFieldPath } from '@/routes/paths';
import { engineerProjectLine, engineerStatusLook } from '@/utils';

// One project at '/engineer/projects/:id': where it stands, what is left
// of the current phase, the field report and the next phase; the 7
// phases folded below, then the client and the reports.
const EngineerProjectPage = () => {
  const { id } = useParams();
  const projectId = Number(id);
  const valid = Number.isInteger(projectId) && projectId > 0;
  const {
    data: project,
    isLoading,
    isError,
  } = useEngineerProject(valid ? projectId : null);

  return (
    <>
      <Button
        component={Link}
        to={ROUTE_PATHS.ENGINEER_PROJECTS}
        size='md'
        mih={44}
        variant='subtle'
        className='-ml-3 mb-2'
        leftSection={<IconArrowLeft size={20} aria-hidden />}
        {...ENGINEER_BUTTON.inkText}
      >
        Projektet
      </Button>
      <LoadState
        loading={valid && isLoading}
        rows={5}
        error={
          !valid
            ? 'Ky projekt nuk ekziston. Kthehu te projektet dhe zgjidh një tjetër.'
            : isError
              ? ENGINEER_LOAD_ERRORS.project
              : null
        }
        empty={null}
      >
        {project && (
          <>
            <DpPageHeader
              title={project.name}
              description={`${engineerProjectLine(project)} · ${project.client}`}
              aside={<StatusPill look={engineerStatusLook(project)} />}
              className='mb-6'
            />

            <Box className='flex flex-col gap-4'>
              <PhaseProgress
                project={project}
                late={project.status === EngineerProjectStatus.LATE}
              />
              {!project.finished && (
                <ProjectTasks project={project} variant='remaining' />
              )}
              <NextPhaseSection project={project} />
              {!project.finished && (
                <Button
                  component={Link}
                  to={engineerFieldPath(project.id)}
                  size='lg'
                  fullWidth
                  leftSection={<IconPlus size={22} aria-hidden />}
                  {...ENGINEER_BUTTON.ink}
                >
                  Raport nga terreni
                </Button>
              )}
            </Box>

            <PhasesAccordion project={project} />

            <EngineerSection title='Klienti dhe sistemi'>
              <ProjectFacts project={project} />
            </EngineerSection>

            <EngineerSection title='Ofertat'>
              <ProjectOffers projectId={project.id} />
            </EngineerSection>

            <EngineerSection title='Raportet nga terreni'>
              <ReportHistory projectId={project.id} reports={project.reports} />
            </EngineerSection>
          </>
        )}
      </LoadState>
    </>
  );
};

export default EngineerProjectPage;
