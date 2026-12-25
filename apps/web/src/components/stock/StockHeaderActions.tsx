import { Box, Button } from '@mantine/core';
import {
  IconAlertOctagon,
  IconClipboardCheck,
  IconFileSpreadsheet,
  IconHandFinger,
  IconPackageImport,
  IconPlus,
  IconTruckDelivery,
  IconTruckLoading,
  IconUsers,
} from '@tabler/icons-react';
import { useMediaQuery } from '@mantine/hooks';
import { useNavigate } from 'react-router-dom';
import { STOCK_ACTIONS } from '@/config';
import { useStockActions, useStockPermissions } from '@/hooks';
import { customsRequestPath, ROUTE_PATHS } from '@/routes/paths';
import { MoreActionsMenu } from '@/components/stock';

/**
 * The page header's buttons, by role — the only place each stock action
 * lives: the everyday ones large, the rarely used ones in "Më shumë
 * veprime" (with, for admins, a way to "Përdoruesit", where roles are set).
 * On a phone one row: the main button across, everything else behind a
 * round "…" (the second button first in it).
 */
const StockHeaderActions = ({
  customs = false,
}: {
  /**
   * On "Stoku doganor": the main button releases goods from customs
   * ("Zhdogano dhe dërgo"), adding stock registers a customs arrival, and
   * asking for depot material moves into the menu.
   */
  customs?: boolean;
}) => {
  const navigate = useNavigate();
  const { canRequest, canManage, isAdmin } = useStockPermissions();
  // The stock manager answers requests, he doesn't make them; admins
  // (the owners) still ask for material for their projects.
  const asks = !canManage || isAdmin;
  const open = useStockActions();
  const phone = !useMediaQuery('(min-width: 40em)', undefined, {
    getInitialValueInEffect: false,
  });
  if (!canRequest) return null;
  // The manager's second button ("Kërko material") goes in the menu there.
  const requestInMenu = asks && (customs || (phone && canManage));
  // On a phone the customs page keeps one button; adding stock is in "…".
  const stockInInMenu = customs && phone && canManage;

  return (
    <Box className='flex gap-2 max-sm:flex-1 max-sm:[&>button:first-child]:flex-1 sm:flex-wrap sm:items-center'>
      {/* The manager's everyday action is adding stock; asking for
          material is the requesters'. So each sees their own main button
          first and filled. */}
      {customs && (
        <Button
          size='sm'
          leftSection={<IconTruckLoading size={16} aria-hidden />}
          onClick={() => void navigate(customsRequestPath())}
        >
          Zhdogano dhe dërgo
        </Button>
      )}
      {canManage && !stockInInMenu && (
        <Button
          size='sm'
          variant={customs ? 'light' : 'filled'}
          leftSection={<IconPackageImport size={16} aria-hidden />}
          onClick={() => open({ kind: 'in', customs })}
        >
          {customs ? 'Shto dërgesë doganore' : STOCK_ACTIONS.stockIn}
        </Button>
      )}
      {asks && !requestInMenu && (
        <Button
          size='sm'
          variant={canManage ? 'light' : 'filled'}
          leftSection={<IconHandFinger size={16} aria-hidden />}
          onClick={() => open({ kind: 'request' })}
        >
          {STOCK_ACTIONS.request}
        </Button>
      )}
      <MoreActionsMenu
        size='sm'
        // The reference's square «…»; its name is read out and shown on hover.
        iconOnly
        items={[
          ...(stockInInMenu
            ? [
                {
                  label: 'Shto dërgesë doganore',
                  description: 'Mall i ri që mbërriti në doganë.',
                  icon: IconPackageImport,
                  tone: 'primary' as const,
                  group: 'Depoja',
                  onClick: () => open({ kind: 'in', customs }),
                },
              ]
            : []),
          ...(requestInMenu
            ? [
                {
                  label: STOCK_ACTIONS.request,
                  description: 'Material nga depoja për një projekt.',
                  icon: IconHandFinger,
                  tone: 'primary' as const,
                  group: 'Depoja',
                  onClick: () => open({ kind: 'request' }),
                },
              ]
            : []),
          {
            label: STOCK_ACTIONS.reportDamage,
            description: 'Diçka erdhi ose u gjet e thyer. Me foto.',
            icon: IconAlertOctagon,
            tone: 'danger',
            group: 'Depoja',
            onClick: () => open({ kind: 'damage' }),
          },
          ...(canManage
            ? [
                {
                  label: STOCK_ACTIONS.count,
                  description: 'Rregulloni stokun pasi numëroni me dorë.',
                  icon: IconClipboardCheck,
                  tone: 'primary' as const,
                  group: 'Depoja',
                  onClick: () => open({ kind: 'adjust' }),
                },
              ]
            : []),
          // Shipments are the admins' (the owners order from abroad).
          ...(isAdmin
            ? [
                {
                  label: STOCK_ACTIONS.newShipment,
                  description:
                    'Një porosi që është nisur për në depon doganore.',
                  icon: IconTruckDelivery,
                  tone: 'warning' as const,
                  group: 'Depoja',
                  onClick: () => open({ kind: 'shipment' }),
                },
              ]
            : []),
          ...(canManage
            ? [
                {
                  label: STOCK_ACTIONS.newProduct,
                  description: 'Një produkt që nuk është ende në listë.',
                  icon: IconPlus,
                  group: 'Produktet',
                  onClick: () => open({ kind: 'product' }),
                },
                {
                  label: STOCK_ACTIONS.import,
                  description: 'Shumë produkte njëherësh, nga një skedar.',
                  icon: IconFileSpreadsheet,
                  tone: 'success' as const,
                  group: 'Produktet',
                  onClick: () => open({ kind: 'import' }),
                },
              ]
            : []),
          ...(isAdmin
            ? [
                {
                  label: 'Kush çka mund të bëjë',
                  description: 'Rolet caktohen te Përdoruesit.',
                  icon: IconUsers,
                  tone: 'info' as const,
                  group: 'Rregullat',
                  onClick: () => void navigate(ROUTE_PATHS.USERS),
                },
              ]
            : []),
        ]}
      />
    </Box>
  );
};

export default StockHeaderActions;
