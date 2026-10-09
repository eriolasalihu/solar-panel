import { Box, Button } from '@mantine/core';
import {
  IconAlertOctagon,
  IconClipboardCheck,
  IconHandFinger,
  IconPackageImport,
  IconPencil,
  IconTag,
} from '@tabler/icons-react';
import { STOCK_ACTIONS } from '@/config';
import { useStockActions, useStockPermissions } from '@/hooks';
import type { IStockProduct } from '@/interfaces';
import MoreActionsMenu from './MoreActionsMenu';

/**
 * The buttons under a product, by role: the two everyday actions large,
 * the occasional ones smaller below, every one labeled in plain words.
 */
const ProductActions = ({
  product,
  compact = false,
}: {
  product: IStockProduct;
  /** One row of small buttons, for the admin's product panel. */
  compact?: boolean;
}) => {
  const { canRequest, canManage } = useStockPermissions();
  const open = useStockActions();
  if (!canRequest && !canManage) return null;
  const main = compact ? 'sm' : 'lg';
  const other = compact ? 'sm' : 'md';
  const icon = compact ? 16 : 22;

  return (
    <Box
      className={
        compact
          ? 'flex flex-wrap gap-2 [&>div]:contents'
          : 'flex flex-col gap-3'
      }
    >
      <Box className='flex flex-col gap-3 sm:flex-row'>
        {canRequest && (
          <Button
            size={main}
            leftSection={<IconHandFinger size={icon} aria-hidden />}
            onClick={() => open({ kind: 'request', productId: product.id })}
          >
            {STOCK_ACTIONS.request}
          </Button>
        )}
        {canManage && (
          <Button
            size={main}
            variant='light'
            leftSection={<IconPackageImport size={icon} aria-hidden />}
            onClick={() => open({ kind: 'in', productId: product.id })}
          >
            {STOCK_ACTIONS.stockIn}
          </Button>
        )}
      </Box>

      <Box className='flex flex-col gap-2 sm:flex-row sm:flex-wrap'>
        {canRequest && (
          <Button
            size={other}
            variant='default'
            leftSection={<IconAlertOctagon size={icon} aria-hidden />}
            onClick={() => open({ kind: 'damage', productId: product.id })}
          >
            {STOCK_ACTIONS.reportDamage}
          </Button>
        )}
        {canManage && (
          <Button
            size={other}
            variant='default'
            leftSection={<IconClipboardCheck size={icon} aria-hidden />}
            onClick={() => open({ kind: 'adjust', productId: product.id })}
          >
            {STOCK_ACTIONS.count}
          </Button>
        )}
        {canManage && (
          <MoreActionsMenu
            label='Ndrysho produktin'
            icon={IconPencil}
            size={other}
            items={[
              {
                label: 'Emri, kategoria dhe çmimi',
                description:
                  'Si quhet produkti, çfarë lloji është, sa kushton.',
                icon: IconTag,
                onClick: () => open({ kind: 'product', product }),
              },
              {
                label: 'Minimumi, depoja dhe të dhënat teknike',
                description:
                  'Kur duhet porositur, ku qëndron dhe çfarë fuqie ka.',
                icon: IconPencil,
                onClick: () => open({ kind: 'profile', product }),
              },
            ]}
          />
        )}
      </Box>
    </Box>
  );
};

export default ProductActions;
