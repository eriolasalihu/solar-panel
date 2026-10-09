import { Box } from '@mantine/core';
import type { ComponentProps, ReactNode } from 'react';
import { DpTable } from '@/components/common';

type StockTableProps<T> = ComponentProps<typeof DpTable<T>> & {
  /** Shown instead of the table when it has no rows, e.g. an EmptyState. */
  empty?: ReactNode;
};

/** The shared DpTable, with an EmptyState in place of an empty table. */
function StockTable<T>({ empty, ...props }: StockTableProps<T>) {
  if (empty && !props.loading && props.data.length === 0) {
    return <Box className='mt-4'>{empty}</Box>;
  }
  return <DpTable {...props} />;
}

export default StockTable;
