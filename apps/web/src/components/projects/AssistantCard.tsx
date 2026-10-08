import { IconSparkles } from '@tabler/icons-react';
import { Callout } from '@/components/common';
import { ASSISTANT_ALERTS_SHOWN } from '@/config';
import type { IProjectAlert } from '@/interfaces';
import AlertList from './AlertList';

/**
 * "Kujdes sot": the few things that need Edon's attention, worked out
 * from deadlines, stock and waits. Hidden when all is well.
 */
const AssistantCard = ({ alerts }: { alerts: IProjectAlert[] }) => {
  if (alerts.length === 0) return null;
  return (
    <section aria-labelledby='assistant-title'>
      <Callout
        tone='warning'
        icon={IconSparkles}
        title='Kujdes sot'
        titleComponent='h3'
        id='assistant-title'
        className='sm:p-6'
      >
        <AlertList alerts={alerts.slice(0, ASSISTANT_ALERTS_SHOWN)} linked />
      </Callout>
    </section>
  );
};

export default AssistantCard;
