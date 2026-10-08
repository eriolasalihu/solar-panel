import { Box, Button } from '@mantine/core';
import { IconBan, IconPencil, IconTruckDelivery } from '@tabler/icons-react';
import { STOCK_ACTIONS } from '@/config';
import { useStockActions, useStockPermissions } from '@/hooks';
import { ShipmentStatus, type IShipment } from '@/interfaces';
import MoreActionsMenu from './MoreActionsMenu';

/**
 * Managers mark a shipment still on its way as arrived (the big button);
 * editing or cancelling it waits in "Më shumë veprime".
 */
const ShipmentActions = ({ shipment }: { shipment: IShipment }) => {
  const { canManage } = useStockPermissions();
  const open = useStockActions();
  if (!canManage || shipment.status !== ShipmentStatus.IN_TRANSIT) return null;

  return (
    <Box className='flex flex-col gap-2 sm:flex-row'>
      <Button
        size='lg'
        color='success'
        leftSection={<IconTruckDelivery size={22} aria-hidden />}
        aria-label={`${STOCK_ACTIONS.receive}: ${shipment.name}`}
        onClick={() => open({ kind: 'receive', shipment })}
      >
        {STOCK_ACTIONS.receive}
      </Button>
      <MoreActionsMenu
        size='lg'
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
