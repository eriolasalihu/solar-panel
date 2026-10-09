import { Accordion, Text } from '@mantine/core';
import { Panel } from '@/components/common';
import { PROJECT_STAGES, STAGE_BY_KEY } from '@/config';
import { useProjectActions, useProjectStageMove } from '@/hooks';
import { ChecklistState } from '@/interfaces';
import ChecklistList from './ChecklistList';

/**
 * "Lista e kontrollit": the current stage's items first; the other
 * stages' lists stay folded under "Fazat e tjera".
 */
const ChecklistSection = () => {
  const { project } = useProjectActions();
  const move = useProjectStageMove(project);
  const others = PROJECT_STAGES.filter((s) => s.stage !== project.stage);

  return (
    <Panel
      title={`Lista e kontrollit: ${STAGE_BY_KEY[project.stage].label}`}
      description={`${move.done} nga ${move.total} të shënuara.`}
      compact
      footer={
        move.next &&
        `Projekti kalon te "${move.next.label}" vetëm kur të gjitha pikat janë të shënuara.`
      }
    >
      <ChecklistList
        projectId={project.id}
        stage={project.stage}
        items={project.checklist[project.stage]}
      />
      <Accordion variant='separated' radius='md' mt='md' chevronSize={18}>
        <Accordion.Item value='others'>
          <Accordion.Control className='min-h-[40px] text-sm font-semibold'>
            Fazat e tjera
          </Accordion.Control>
          <Accordion.Panel>
            <Accordion variant='contained' radius='md' chevronSize={16}>
              {others.map((s) => {
                const items = project.checklist[s.stage];
                const done = items.filter(
                  (i) => i.state === ChecklistState.DONE,
                ).length;
                return (
                  <Accordion.Item key={s.stage} value={s.stage}>
                    <Accordion.Control className='min-h-[40px]'>
                      <Text className='text-sm font-medium text-default'>
                        {s.number}. {s.label}
                      </Text>
                      <Text className='text-xs text-secondary'>
                        {done} nga {items.length}
                      </Text>
                    </Accordion.Control>
                    <Accordion.Panel>
                      <ChecklistList
                        projectId={project.id}
                        stage={s.stage}
                        items={items}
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
