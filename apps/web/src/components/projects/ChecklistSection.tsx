import { Accordion, Button, Divider, Text } from '@mantine/core';
import { IconArrowBackUp } from '@tabler/icons-react';
import { Panel } from '@/components/common';
import { PROJECT_STAGES, STAGE_BY_KEY } from '@/config';
import {
  useProjectActions,
  useProjectStageMove,
  useProjectStageView,
} from '@/hooks';
import { ChecklistState } from '@/interfaces';
import ChecklistList from './ChecklistList';
import StageNotes from './StageNotes';

/**
 * "Lista e kontrollit" of the stage picked on the stepper (the current one
 * unless another was clicked), then what happened in it. The other
 * stages' lists stay folded under "Fazat e tjera".
 */
const ChecklistSection = () => {
  const { project } = useProjectActions();
  const move = useProjectStageMove(project);
  const view = useProjectStageView(project.stage);
  const shown = STAGE_BY_KEY[view.stage];
  const items = project.checklist[view.stage];
  const done = items.filter((i) => i.state === ChecklistState.DONE).length;
  const finished = shown.number < STAGE_BY_KEY[project.stage].number;
  const others = PROJECT_STAGES.filter((s) => s.stage !== view.stage);

  return (
    <Panel
      title={`Lista e kontrollit: ${shown.label}`}
      description={
        view.isCurrent
          ? `${move.done} nga ${move.total} të shënuara.`
          : `${finished ? 'Faza u krye' : 'Faza ende nuk ka filluar'} · ${done} nga ${items.length} të shënuara.`
      }
      action={
        !view.isCurrent && (
          <Button
            size='sm'
            variant='subtle'
            leftSection={<IconArrowBackUp size={16} aria-hidden />}
            onClick={() => view.setStage(project.stage)}
          >
            Te faza aktuale
          </Button>
        )
      }
      compact
      footer={
        view.isCurrent &&
        move.next &&
        `Projekti kalon te "${move.next.label}" vetëm kur të gjitha pikat janë të shënuara.`
      }
    >
      <ChecklistList projectId={project.id} stage={view.stage} items={items} />
      <Divider my='md' />
      <StageNotes
        projectId={project.id}
        stage={view.stage}
        notes={project.stageNotes[view.stage]}
      />
      <Accordion variant='separated' radius='md' mt='md' chevronSize={18}>
        <Accordion.Item value='others'>
          <Accordion.Control className='min-h-[40px] text-sm font-semibold'>
            Fazat e tjera
          </Accordion.Control>
          <Accordion.Panel>
            <Accordion variant='contained' radius='md' chevronSize={16}>
              {others.map((s) => {
                const stageItems = project.checklist[s.stage];
                const stageDone = stageItems.filter(
                  (i) => i.state === ChecklistState.DONE,
                ).length;
                return (
                  <Accordion.Item key={s.stage} value={s.stage}>
                    <Accordion.Control className='min-h-[40px]'>
                      <Text className='text-sm font-medium text-default'>
                        {s.number}. {s.label}
                      </Text>
                      <Text className='text-xs text-secondary'>
                        {stageDone} nga {stageItems.length}
                      </Text>
                    </Accordion.Control>
                    <Accordion.Panel>
                      <ChecklistList
                        projectId={project.id}
                        stage={s.stage}
                        items={stageItems}
                      />
                    </Accordion.Panel>
                  </Accordion.Item>
                );
              })}
            </Accordion>
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion>
    </Panel>
  );
};

export default ChecklistSection;
