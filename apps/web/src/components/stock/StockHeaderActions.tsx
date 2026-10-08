import { Box, Button } from '@mantine/core';
import {
  IconAlertOctagon,
  IconClipboardCheck,
  IconFileSpreadsheet,
  IconHandFinger,
  IconPackageImport,
  IconPlus,
  IconTruckDelivery,
} from '@tabler/icons-react';
import { STOCK_ACTIONS } from '@/config';
import { useStockActions, useStockPermissions } from '@/hooks';
import MoreActionsMenu from './MoreActionsMenu';

/**
 * The page header's buttons, by role: the everyday actions large, the
 * rarely used ones in "Më shumë veprime".
 */
const StockHeaderActions = () => {
  const { canRequest, canManage } = useStockPermissions();
  const open = useStockActions();
  if (!canRequest) return null;

  return (
    <Box className='flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center'>
      <Button
        size='lg'
        leftSection={<IconHandFinger size={22} aria-hidden />}
        onClick={() => open({ kind: 'request' })}
      >
        {STOCK_ACTIONS.request}
      </Button>
      {canManage && (
        <Button
          size='lg'
          variant='light'
          leftSection={<IconPackageImport size={22} aria-hidden />}
          onClick={() => open({ kind: 'in' })}
        >
          {STOCK_ACTIONS.stockIn}
        </Button>
      )}
      <MoreActionsMenu
        size='lg'
        items={[
          {
            label: STOCK_ACTIONS.reportDamage,
            description: 'Diçka erdhi ose u gjet e thyer. Me foto.',
            icon: IconAlertOctagon,
            onClick: () => open({ kind: 'damage' }),
          },
          ...(canManage
            ? [
                {
                  label: STOCK_ACTIONS.newShipment,
                  description: 'Një porosi që është nisur dhe po vjen në depo.',
                  icon: IconTruckDelivery,
                  onClick: () => open({ kind: 'shipment' }),
                },
                {
                  label: STOCK_ACTIONS.count,
                  description: 'Rregulloni stokun pasi numëroni me dorë.',
                  icon: IconClipboardCheck,
                  onClick: () => open({ kind: 'adjust' }),
                },
                {
                  label: STOCK_ACTIONS.newProduct,
                  description: 'Një produkt që nuk është ende në listë.',
                  icon: IconPlus,
                  onClick: () => open({ kind: 'product' }),
                },
                {
                  label: STOCK_ACTIONS.import,
                  description: 'Shumë produkte njëherësh, nga një skedar.',
                  icon: IconFileSpreadsheet,
                  onClick: () => open({ kind: 'import' }),
                },
              ]
            : []),
        ]}
      />
    </Box>
  );
};

export default StockHeaderActions;
