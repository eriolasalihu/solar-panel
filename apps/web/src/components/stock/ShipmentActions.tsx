import { Box, Button } from '@mantine/core';
import {
  IconBan,
  IconMapPinCheck,
  IconPencil,
  IconTruckDelivery,
} from '@tabler/icons-react';
import { STOCK_ACTIONS } from '@/config';
import { useStockActions, useStockPermissions } from '@/hooks';
import { ShipmentStatus, type IShipment } from '@/interfaces';
import { MoreActionsMenu } from '@/components/stock';

/**
 * A shipment still on its way: the main button marks it as arrived ("Malli
 * arriti" into the depot, "Arriti në terren" on a project's site), shown
 * to whoever the server says may do it (admins; for a site, also its
 * project manager). Editing or cancelling it waits in "Më shumë veprime",
 * for the admins.
 */
const ShipmentActions = ({ shipment }: { shipment: IShipment }) => {
  // Shipments are the admins' (the owners'); the stock manager is told.
  const { isAdmin } = useStockPermissions();
  const open = useStockActions();
  if (shipment.status !== ShipmentStatus.IN_TRANSIT) return null;
  if (!isAdmin && !shipment.canReceive) return null;

  const label = shipment.project
    ? STOCK_ACTIONS.deliver
    : STOCK_ACTIONS.receive;
  const ArrivedIcon = shipment.project ? IconMapPinCheck : IconTruckDelivery;

  return (
    <Box className='flex flex-wrap gap-2'>
      {shipment.canReceive && (
        <Button
          size='sm'
          color='success'
          leftSection={<ArrivedIcon size={16} aria-hidden />}
          aria-label={`${label}: ${shipment.name}`}
          onClick={() => open({ kind: 'receive', shipment })}
        >
          {label}
        </Button>
      )}
      {isAdmin && (
        <MoreActionsMenu
          size='sm'
          items={[
            {
              label: STOCK_ACTIONS.editShipment,
              description: 'Ndryshoni datën, ku shkon, produktet ose sasitë.',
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
      )}
    </Box>
  );
};

export default ShipmentActions;
