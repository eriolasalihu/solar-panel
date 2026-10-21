import { Box, Button } from '@mantine/core';
import { IconBan, IconPencil, IconTruckDelivery } from '@tabler/icons-react';
import { STOCK_ACTIONS } from '@/config';
import { useStockActions, useStockPermissions } from '@/hooks';
import { ShipmentStatus, type IShipment } from '@/interfaces';
import MoreActionsMenu from './MoreActionsMenu';

/**
 * Managers mark a shipment still on its way as arrived (the main button);
 * editing or cancelling it waits in "Më shumë veprime".
 */
const ShipmentActions = ({ shipment }: { shipment: IShipment }) => {
  // Shipments are the admins' (the owners'); the stock manager is told.
  const { isAdmin } = useStockPermissions();
  const open = useStockActions();
  if (!isAdmin || shipment.status !== ShipmentStatus.IN_TRANSIT) return null;

  return (
    <Box className='flex flex-wrap gap-2'>
      <Button
        size='sm'
        color='success'
        leftSection={<IconTruckDelivery size={16} aria-hidden />}
        aria-label={`${STOCK_ACTIONS.receive}: ${shipment.name}`}
        onClick={() => open({ kind: 'receive', shipment })}
      >
        {STOCK_ACTIONS.receive}
      </Button>
      <MoreActionsMenu
        size='sm'
        items={[
          {
            label: STOCK_ACTIONS.editShipment,
            description: 'Ndryshoni datën, produktet ose sasitë.',
            icon: IconPencil,
            onClick: () => open({ kind: 'shipment', shipment }),
          },
          {
            label: STOCK_ACTIONS.cancelShipment,
            description:
              'Porosia nuk do të vijë më. Do t’ju pyesim para se ta anulojmë.',
            icon: IconBan,
            color: 'danger',
            onClick: () => open({ kind: 'cancelShipment', shipment }),
          },
        ]}
      />
    </Box>
  );
};

export default ShipmentActions;
