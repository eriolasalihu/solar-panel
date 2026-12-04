import { Button } from '@mantine/core';
import {
  IconBuildingWarehouse,
  IconPlus,
  IconTruck,
} from '@tabler/icons-react';
import { useState } from 'react';
import { useTransportiMe } from '../queries';
import DepotTripModal from './DepotTripModal';
import NewRequestModal from './NewRequestModal';
import VehiclesDrawer from './VehiclesDrawer';

/** Stoku → Transporti header: «Automjetet», «Lëvizje depoje», «Kërkesë e re». */
const TransportHeaderActions = () => {
  const { me } = useTransportiMe();
  const [vehicles, setVehicles] = useState(false);
  const [asking, setAsking] = useState(false);
  const [depot, setDepot] = useState(false);
  const today = new Date().toLocaleDateString('sv-SE', {
    timeZone: 'Europe/Belgrade',
  });
  return (
    <>
      <Button
        variant='default'
        leftSection={<IconTruck size={16} />}
        onClick={() => setVehicles(true)}
      >
        Automjetet
      </Button>
      {me.can.plan && (
        <Button
          variant='default'
          leftSection={<IconBuildingWarehouse size={16} />}
          onClick={() => setDepot(true)}
        >
          Lëvizje depoje
        </Button>
      )}
      {me.can.ask && (
        <Button
          leftSection={<IconPlus size={16} />}
          onClick={() => setAsking(true)}
        >
          Kërkesë e re
        </Button>
      )}
      <VehiclesDrawer opened={vehicles} onClose={() => setVehicles(false)} />
      <NewRequestModal opened={asking} onClose={() => setAsking(false)} />
      <DepotTripModal
        opened={depot}
        today={today}
        onClose={() => setDepot(false)}
      />
    </>
  );
};

export default TransportHeaderActions;
