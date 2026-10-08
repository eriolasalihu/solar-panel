import { Button } from '@mantine/core';
import { IconFileSpreadsheet, IconPlus } from '@tabler/icons-react';
import { STOCK_ACTIONS } from '@/config';
import { useStockActions, useStockPermissions } from '@/hooks';
import { EmptyState } from '@/components/common';

/** No products yet: managers get the two ways to add them. */
const ProductsEmptyState = () => {
  const { canManage } = useStockPermissions();
  const open = useStockActions();

  return canManage ? (
    <EmptyState
      action={
        <>
          <Button
            size='lg'
            leftSection={<IconPlus size={22} aria-hidden />}
            onClick={() => open({ kind: 'product' })}
          >
            {STOCK_ACTIONS.newProduct}
          </Button>
          <Button
            size='lg'
            variant='default'
            leftSection={<IconFileSpreadsheet size={22} aria-hidden />}
            onClick={() => open({ kind: 'import' })}
          >
            {STOCK_ACTIONS.import}
          </Button>
        </>
      }
    >
      Ende nuk ka produkte. Shtoni të parin ose importojini nga Excel.
    </EmptyState>
  ) : (
    <EmptyState>
      Ende nuk ka produkte. Menaxheri i stokut i shton ato.
    </EmptyState>
  );
};

export default ProductsEmptyState;
