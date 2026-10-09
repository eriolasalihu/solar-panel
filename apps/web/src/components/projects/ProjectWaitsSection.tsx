import { Button } from '@mantine/core';
import { IconClock } from '@tabler/icons-react';
import { LoadState, Panel } from '@/components/common';
import { PROJECT_ACTIONS } from '@/config';
import { useProjectActions } from '@/hooks';
import WaitsList from './WaitsList';

/** "Çka presim nga të tjerët" for this project (KEDS, the client…). */
const ProjectWaitsSection = () => {
  const { project, open } = useProjectActions();
  return (
    <Panel
      title='Çka presim nga të tjerët'
      compact
      action={
        <Button
          size='sm'
          variant='light'
          leftSection={<IconClock size={16} aria-hidden />}
          onClick={() => open({ kind: 'wait' })}
        >
          {PROJECT_ACTIONS.addWait}
        </Button>
      }
    >
      <LoadState
        empty={
          project.waits.length === 0 &&
          'Projekti nuk po pret askënd. Kur pret KEDS-in, klientin ose dikë tjetër, shtojeni këtu.'
        }
      >
        <WaitsList waits={project.waits} />
      </LoadState>
    </Panel>
  );
};

export default ProjectWaitsSection;
