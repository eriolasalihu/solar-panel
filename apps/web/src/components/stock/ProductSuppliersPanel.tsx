import { Box, Button, Text, UnstyledButton } from '@mantine/core';
import { IconChevronRight, IconPencil } from '@tabler/icons-react';
import { useState } from 'react';
import { useSupplierReceipts } from '@/api/queries';
import { Panel, TagPill } from '@/components/common';
import { useStockPermissions } from '@/hooks';
import type { IStockProduct, ISupplierReceipts } from '@/interfaces';
import { formatQuantity } from '@/utils';
import {
  ProductSuppliersModal,
  SupplierReceiptsModal,
} from '@/components/stock';

/**
 * "Furnitorët" on a product's page: every supplier that sells it, the main
 * one first, each with how many pieces came from it; a click lists those
 * arrivals. Under them, suppliers that delivered it but are not on its
 * list, and what came with no supplier written. The stock manager changes
 * the list.
 */
const ProductSuppliersPanel = ({ product }: { product: IStockProduct }) => {
  const { canManage } = useStockPermissions();
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState<ISupplierReceipts | null>(null);
  const { data: receipts = [] } = useSupplierReceipts(product.id);

  const bySupplier = new Map(
    receipts.flatMap((r) => (r.supplier ? [[r.supplier.id, r] as const] : [])),
  );
  const listed = new Set(product.suppliers.map((s) => s.supplier.id));
  const others = receipts.filter(
    (r) => r.supplier && !listed.has(r.supplier.id),
  );
  const unknown = receipts.find((r) => !r.supplier);

  const row = (
    key: string | number,
    name: string,
    sub: string,
    r: ISupplierReceipts | undefined,
    pill?: React.ReactNode,
  ) => (
    <Box component='li' key={key}>
      <UnstyledButton
        onClick={() => r && setOpen(r)}
        disabled={!r}
        aria-label={
          r
            ? `${name}: ${formatQuantity(r.total, product.unit)}. Shiko hyrjet.`
            : `${name}: ende asnjë copë e shënuar`
        }
        className='-mx-2 flex w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-left transition enabled:hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
      >
        <Box className='min-w-0'>
          <Text className='text-sm font-semibold text-default'>{name}</Text>
          <Text className='text-xs text-secondary'>{sub}</Text>
        </Box>
        <Box className='flex shrink-0 items-center gap-2'>
          {pill}
          <Text
            className={
              r
                ? 'text-sm font-semibold tabular-nums text-default'
                : 'text-xs text-tertiary'
            }
          >
            {r ? formatQuantity(r.total, product.unit) : '0 copë'}
          </Text>
          {r && (
            <IconChevronRight size={16} aria-hidden className='text-tertiary' />
          )}
        </Box>
      </UnstyledButton>
    </Box>
  );

  return (
    <Panel
      title={`Furnitorët (${product.suppliers.length})`}
      compact
      action={
        canManage && (
          <Button
            size='xs'
            variant='default'
            leftSection={<IconPencil size={14} aria-hidden />}
            onClick={() => setEditing(true)}
          >
            Ndrysho
          </Button>
        )
      }
    >
      <Box component='ul' className='divide-y divide-line'>
        {product.suppliers.map((s) =>
          row(
            s.supplier.id,
            s.supplier.name,
            s.supplier.country,
            bySupplier.get(s.supplier.id),
            s.main && <TagPill label='Kryesor' tone='primary' />,
          ),
        )}
        {others.map((r) =>
          row(
            `other-${r.supplier!.id}`,
            r.supplier!.name,
            'Ka dërguar këtë produkt, por nuk është në listë',
            r,
          ),
        )}
        {unknown &&
          row(
            'unknown',
            'Pa furnitor të shënuar',
            'Hyrje ku nuk u zgjodh furnitori',
            unknown,
          )}
      </Box>
      <ProductSuppliersModal
        product={editing ? product : null}
        onClose={() => setEditing(false)}
      />
      <SupplierReceiptsModal
        product={product}
        receipts={open}
        onClose={() => setOpen(null)}
      />
    </Panel>
  );
};

export default ProductSuppliersPanel;
