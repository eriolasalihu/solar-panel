import { createContext, useContext } from 'react';
import type { StockDialog } from '@/interfaces';

/** Opens one of the stock workspace's dialogs (see StockActionsProvider). */
export const StockActionsContext = createContext<
  ((dialog: StockDialog) => void) | null
>(null);

export function useStockActions() {
  const open = useContext(StockActionsContext);
  if (!open) {
    throw new Error('useStockActions must be used inside StockActionsProvider');
  }
  return open;
}
