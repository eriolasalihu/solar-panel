import { Anchor, Box } from '@mantine/core';
import { Link } from 'react-router-dom';
import { useProjectTransport, useTransportiMe } from '../queries';
import { projectTransportPath } from '../routes';
import { TransportCostPanel } from './ProjectTransportTab';

/**
 * L4 Financa: "The cost shows in the project's Paratë". The same panel as
 * the Transporti tab, for who sees prices, while Transporti is on.
 */
const ProjectTransportMoney = ({ projectId }: { projectId: number }) => {
  const { on, me } = useTransportiMe();
  const query = useProjectTransport(projectId, on && me.can.seeCost);
  const tab = query.data;
  if (!on || !me.can.seeCost || !tab?.cost) return null;
  return (
    <Box className='flex flex-col gap-2'>
      <TransportCostPanel tab={tab} />
      <Anchor
        component={Link}
        to={projectTransportPath(projectId)}
        className='text-sm'
      >
        Transportet e projektit →
      </Anchor>
    </Box>
  );
};

export default ProjectTransportMoney;
