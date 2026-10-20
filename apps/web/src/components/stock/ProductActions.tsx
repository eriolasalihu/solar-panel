import { Box, Button } from '@mantine/core';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useArchiveProduct, useDeleteProduct } from '@/api/queries';
import { ConfirmModal } from '@/components/common';
import { ROUTE_PATHS } from '@/routes/paths';
import {
  IconAlertOctagon,
  IconArchive,
  IconArchiveOff,
  IconClipboardCheck,
  IconHandFinger,
  IconPackageImport,
  IconPencil,
  IconTag,
  IconTrash,
} from '@tabler/icons-react';
import { STOCK_ACTIONS } from '@/config';
import { useStockActions, useStockPermissions } from '@/hooks';
import type { IStockProduct } from '@/interfaces';
import MoreActionsMenu from './MoreActionsMenu';

/**
 * The buttons under a product, by role: the main one full width (the
 * manager adds stock, a requester asks for material), the others as an
 * even grid of two below (Kërko, Raporto dëm, Numëro, Ndrysho).
 */
const ProductActions = ({
  product,
  compact = false,
}: {
  product: IStockProduct;
  /** One row of small buttons, for the admin's product panel. */
  compact?: boolean;
}) => {
  const { canRequest, canManage, isAdmin } = useStockPermissions();
  // The stock manager answers requests, he doesn't make them; admins
  // (the owners) still ask for material for their projects.
  const asks = canRequest && (!canManage || isAdmin);
  const open = useStockActions();
  const icon = compact ? 16 : 20;
  const size = compact ? 'sm' : 'md';
  const navigate = useNavigate();
  const archive = useArchiveProduct();
  const remove = useDeleteProduct();
  const [confirm, setConfirm] = useState<
    'archive' | 'restore' | 'delete' | null
  >(null);
  const archived = Boolean(product.archivedAt);
  if (!canRequest && !canManage) return null;

  // Archive / delete, each after a confirmation.
  const confirmDialog = (
    <ConfirmModal
      opened={confirm !== null}
      title={
        confirm === 'delete'
          ? 'Fshi produktin'
          : confirm === 'restore'
            ? 'Rikthe produktin'
            : 'Arkivo produktin'
      }
      message={
        confirm === 'delete'
          ? `Të fshihet «${product.name}» përgjithmonë? Lejohet vetëm kur produkti nuk ka asnjë histori (lëvizje, kërkesa, dërgesa).`
          : confirm === 'restore'
            ? `«${product.name}» kthehet në lista dhe mund të kërkohet përsëri.`
            : `Të arkivohet «${product.name}»? Largohet nga listat dhe nuk mund të kërkohet më; historia mbetet dhe mund ta riktheni kur të doni.`
      }
      confirmLabel={
        confirm === 'delete'
          ? 'Po, fshije'
          : confirm === 'restore'
            ? 'Po, riktheje'
            : 'Po, arkivoje'
      }
      tone={
        confirm === 'delete'
          ? 'danger'
          : confirm === 'restore'
            ? 'primary'
            : 'warning'
      }
      loading={archive.isPending || remove.isPending}
      onClose={() => setConfirm(null)}
      onConfirm={() =>
        confirm === 'delete'
          ? remove.mutate(product.id, {
              onSuccess: () =>
                void navigate(`${ROUTE_PATHS.STOCK}?tab=products`),
              onSettled: () => setConfirm(null),
            })
          : archive.mutate(
              { id: product.id, archived: confirm === 'archive' },
              { onSettled: () => setConfirm(null) },
            )
      }
    />
  );

  // An archived product: only bring it back, or delete it for good.
  if (archived) {
    if (!canManage) return null;
    return (
      <Box className='flex flex-col gap-2'>
        <Button
          fullWidth
          size={compact ? 'md' : 'lg'}
          radius='xl'
          leftSection={<IconArchiveOff size={icon + 2} aria-hidden />}
          loading={archive.isPending}
          onClick={() => setConfirm('restore')}
        >
          Rikthe produktin
        </Button>
        <Button
          fullWidth
          size={size}
          radius='xl'
          variant='subtle'
          color='danger'
          leftSection={<IconTrash size={icon} aria-hidden />}
          onClick={() => setConfirm('delete')}
        >
          Fshi produktin
        </Button>
        {confirmDialog}
      </Box>
    );
  }

  // The main action by role: the manager adds stock, a requester asks.
  const mainAction = canManage ? (
    <Button
      fullWidth
      size={compact ? 'md' : 'lg'}
      radius='xl'
      leftSection={<IconPackageImport size={icon + 2} aria-hidden />}
      onClick={() => open({ kind: 'in', productId: product.id })}
    >
      {STOCK_ACTIONS.stockIn}
    </Button>
  ) : (
    <Button
      fullWidth
      size={compact ? 'md' : 'lg'}
      radius='xl'
      leftSection={<IconHandFinger size={icon + 2} aria-hidden />}
      onClick={() => open({ kind: 'request', productId: product.id })}
    >
      {STOCK_ACTIONS.request}
    </Button>
  );

  const secondary = (
    label: string,
    ActionIcon: typeof IconTag,
    onClick: () => void,
  ) => (
    <Button
      key={label}
      fullWidth
      size={size}
      radius='xl'
      variant='default'
      leftSection={<ActionIcon size={icon} aria-hidden />}
      onClick={onClick}
      classNames={{ label: 'truncate' }}
    >
      {label}
    </Button>
  );

  return (
    <Box className='flex flex-col gap-2'>
      {mainAction}
      <Box className='grid grid-cols-2 gap-2'>
        {canManage &&
          asks &&
          secondary('Kërko', IconHandFinger, () =>
            open({ kind: 'request', productId: product.id }),
          )}
        {secondary('Raporto dëm', IconAlertOctagon, () =>
          open({ kind: 'damage', productId: product.id }),
        )}
        {canManage &&
          secondary('Numëro', IconClipboardCheck, () =>
            open({ kind: 'adjust', productId: product.id }),
          )}
        {canManage && (
          <Box className={asks ? undefined : 'col-span-2'}>
            <MoreActionsMenu
              label='Ndrysho'
              icon={IconPencil}
              size={size}
              fullWidth
              radius='xl'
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
                {
                  label: 'Arkivo produktin',
                  description:
                    'Nuk e shitni më: largohet nga listat, historia mbetet.',
                  icon: IconArchive,
                  onClick: () => setConfirm('archive'),
                },
                {
                  label: 'Fshi produktin',
                  description:
                    'Vetëm një produkt pa asnjë histori (p.sh. i shtuar gabim).',
                  icon: IconTrash,
                  color: 'danger',
                  onClick: () => setConfirm('delete'),
                },
              ]}
            />
          </Box>
        )}
      </Box>
      {confirmDialog}
    </Box>
  );
};

export default ProductActions;
