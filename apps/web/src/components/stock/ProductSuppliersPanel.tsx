import { Box, Button, Text } from '@mantine/core';
import { IconPencil } from '@tabler/icons-react';
import { useState } from 'react';
import { Panel, TagPill } from '@/components/common';
import { useStockPermissions } from '@/hooks';
import type { IStockProduct } from '@/interfaces';
import ProductSuppliersModal from './ProductSuppliersModal';

/**
 * "Furnitorët" on a product's page: every supplier that sells it, the main
 * one first. The stock manager changes the list.
 */
const ProductSuppliersPanel = ({ product }: { product: IStockProduct }) => {
  const { canManage } = useStockPermissions();
  const [editing, setEditing] = useState(false);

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
        {product.suppliers.map((s) => (
          <Box
            component='li'
            key={s.supplier.id}
            className='flex items-center justify-between gap-3 py-2.5'
          >
            <Box className='min-w-0'>
              <Text className='text-sm font-semibold text-default'>
                {s.supplier.name}
              </Text>
              <Text className='text-xs text-secondary'>
                {s.supplier.country}
              </Text>
            </Box>
            {s.main && <TagPill label='Kryesor' tone='primary' />}
          </Box>
        ))}
      </Box>
      <ProductSuppliersModal
        product={editing ? product : null}
        onClose={() => setEditing(false)}
      />
    </Panel>
  );
};

export default ProductSuppliersPanel;
