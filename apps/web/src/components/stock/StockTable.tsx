import { Box } from '@mantine/core';
import type { ComponentProps, ReactNode } from 'react';
import { DpTable } from '@/components/common';

type StockTableProps<T> = ComponentProps<typeof DpTable<T>> & {
  /** Shown instead of the table when it has no rows, e.g. an EmptyState. */
  empty?: ReactNode;
};

/**
 * The shared DpTable with larger text (16px cells, also in the phone
 * cards), so the stock lists read like the rest of the workspace.
 */
function StockTable<T>({ empty, ...props }: StockTableProps<T>) {
  if (empty && !props.loading && props.data.length === 0) {
    return <Box mt='md'>{empty}</Box>;
  }
  return (
    <Box className='[&_dd]:text-base [&_dt]:text-base [&_dt]:text-secondary [&_td]:text-base [&_th]:text-base'>
      <DpTable {...props} />
    </Box>
  );
}

export default StockTable;
