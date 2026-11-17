import { Button } from '@mantine/core';
import { IconClock } from '@tabler/icons-react';
import { LoadState, Panel } from '@/components/common';
import { PROJECT_ACTIONS } from '@/config';
import { useProjectActions, useStageFilter } from '@/hooks';
import { WaitsList } from '@/components/projects';

/** "Çka presim nga të tjerët" for this project (KEDS, the client…). */
const ProjectWaitsSection = () => {
  const { project, open } = useProjectActions();
  const stage = useStageFilter();
  const waits = project.waits.filter((w) => stage.inStage(w.since));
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
        loading={stage.loading}
        empty={
          waits.length === 0 &&
          (stage.active
            ? stage.emptyText
            : 'Projekti nuk po pret askënd. Kur pret KEDS-in, klientin ose dikë tjetër, shtojeni këtu.')
        }
      >
        <WaitsList waits={waits} />
      </LoadState>
    </Panel>
  );
};

export default ProjectWaitsSection;
