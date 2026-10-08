import { Accordion } from '@mantine/core';
import { Card } from '@/components/common';
import type { IEngineerProject } from '@/interfaces';
import PhaseStepper from './PhaseStepper';

/** "Të gjitha fazat": the vertical stepper, folded until asked for. */
const PhasesAccordion = ({
  project,
}: {
  project: Pick<IEngineerProject, 'phase' | 'finished'>;
}) => (
  <Card padding='none' className='mt-8 overflow-hidden'>
    <Accordion
      chevronSize={22}
      classNames={{
        item: 'border-0',
        control: 'min-h-[56px] px-4 hover:bg-surface-hover',
        label: 'text-lg font-semibold text-default',
        content: 'px-4 pb-4 pt-1',
      }}
    >
      <Accordion.Item value='phases'>
        <Accordion.Control>Të gjitha fazat</Accordion.Control>
        <Accordion.Panel>
          <PhaseStepper project={project} />
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion>
  </Card>
);

export default PhasesAccordion;
