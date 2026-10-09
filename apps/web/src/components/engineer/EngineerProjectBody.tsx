import { Box, Button } from '@mantine/core';
import {
  IconChecklist,
  IconClipboardText,
  IconFileTypePdf,
  IconListNumbers,
  IconPlus,
  IconUser,
} from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { CardTabs } from '@/components/common';
import { ENGINEER_BUTTON } from '@/config';
import { EngineerProjectStatus, type IEngineerProject } from '@/interfaces';
import { engineerFieldPath } from '@/routes/paths';
import EngineerSection from './EngineerSection';
import NextPhaseSection from './NextPhaseSection';
import PhaseProgress from './PhaseProgress';
import PhasesAccordion from './PhasesAccordion';
import PhaseStepper from './PhaseStepper';
import ProjectFacts from './ProjectFacts';
import ProjectOffers from './ProjectOffers';
import ProjectTasks from './ProjectTasks';
import ReportHistory from './ReportHistory';

type EngineerProjectBodyProps = {
  project: IEngineerProject;
  /**
   * In the wide split view: admin sizes and the content in tabs (Puna,
   * Fazat, Klienti, Ofertat, Raportet) instead of one long phone scroll.
   */
  compact?: boolean;
};

/** The phone page: everything in one column, big enough for a thumb. */
const PhoneBody = ({ project }: { project: IEngineerProject }) => (
  <>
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
);

/**
 * The split view on a computer, styled like the admin's panels: the work
 * of today first, the rest one tab away. Only the open tab mounts, so the
 * offers load when "Ofertat" is opened. The reports' count is shown
 * because the project already carries them; the offers' isn't, as it
 * would mean fetching them before they are asked for.
 */
const CompactBody = ({ project }: { project: IEngineerProject }) => {
  const report = (
    <Button
      component={Link}
      to={engineerFieldPath(project.id)}
      size='sm'
      leftSection={<IconPlus size={16} aria-hidden />}
      {...ENGINEER_BUTTON.ink}
    >
      Raport nga terreni
    </Button>
  );
  const reports = project.reports.length;

  return (
    <CardTabs
      tabs={[
        {
          value: 'work',
          label: 'Puna',
          icon: IconChecklist,
          content: (
            <Box className='flex flex-col gap-4'>
              <PhaseProgress
                project={project}
                late={project.status === EngineerProjectStatus.LATE}
                compact
              />
              {!project.finished && (
                <ProjectTasks
                  project={project}
                  variant='remaining'
                  compact
                  action={report}
                />
              )}
              <NextPhaseSection project={project} compact />
            </Box>
          ),
        },
        {
          value: 'phases',
          label: 'Fazat',
          icon: IconListNumbers,
          // The tab already folds it away: no accordion inside.
          content: <PhaseStepper project={project} compact />,
        },
        {
          value: 'client',
          label: 'Klienti',
          icon: IconUser,
          content: <ProjectFacts project={project} compact />,
        },
        {
          value: 'offers',
          label: 'Ofertat',
          icon: IconFileTypePdf,
          content: <ProjectOffers projectId={project.id} compact />,
        },
        {
          value: 'reports',
          label:
            reports > 0 ? (
              <>
                Raportet <span className='text-tertiary'>({reports})</span>
              </>
            ) : (
              'Raportet'
            ),
          icon: IconClipboardText,
          content: (
            <ReportHistory
              projectId={project.id}
              reports={project.reports}
              compact
            />
          ),
        },
      ]}
    />
  );
};

/**
 * A project's content under its header: the phase bar, what is left of
 * the current phase, the next phase and the field report; the 7 phases,
 * then the client, the offers and the reports. Used by the project page
 * (phones, one column) and by the split view of "Projektet" (computers,
 * in tabs).
 */
const EngineerProjectBody = ({
  project,
  compact = false,
}: EngineerProjectBodyProps) =>
  compact ? <CompactBody project={project} /> : <PhoneBody project={project} />;

export default EngineerProjectBody;
