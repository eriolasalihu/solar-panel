import { Button } from '@mantine/core';
import { IconCalculator } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { Panel } from '@/components/common';
import { ProjectOffers } from '@/components/engineer';
import { engineerCalcPath } from '@/routes/paths';
import { useProjectActions, useStageFilter } from '@/hooks';

/**
 * "Ofertat" on a project's Dokumentet tab: the offers saved from Kalkulo
 * for this project, each with its PDF, and the way to make a new one.
 */
const ProjectOffersSection = () => {
  const { project } = useProjectActions();
  const stage = useStageFilter();
  return (
    <Panel
      title='Ofertat'
      compact
      action={
        <Button
          component={Link}
          to={engineerCalcPath(project.id)}
          size='sm'
          variant='light'
          leftSection={<IconCalculator size={16} aria-hidden />}
        >
          Ofertë e re
        </Button>
      }
    >
      <ProjectOffers
        projectId={project.id}
        compact
        filter={
          stage.active
            ? {
                keep: (createdAt) => stage.inStage(createdAt),
                emptyText: stage.emptyText,
              }
            : undefined
        }
      />
    </Panel>
  );
};

export default ProjectOffersSection;
