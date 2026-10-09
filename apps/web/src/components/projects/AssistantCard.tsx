import { Panel } from '@/components/common';
import { ASSISTANT_ALERTS_SHOWN } from '@/config';
import type { IProjectAlert } from '@/interfaces';
import AlertList from './AlertList';

/**
 * "Kujdes sot": the few things that need Edon's attention, worked out
 * from deadlines, stock and waits, as the profile's compact tinted rows;
 * each row opens its project. Hidden when all is well.
 */
const AssistantCard = ({ alerts }: { alerts: IProjectAlert[] }) => {
  if (alerts.length === 0) return null;
  return (
    <Panel title='Kujdes sot' compact>
      <AlertList
        alerts={alerts.slice(0, ASSISTANT_ALERTS_SHOWN)}
        linked
        compact
      />
    </Panel>
  );
};

export default AssistantCard;
