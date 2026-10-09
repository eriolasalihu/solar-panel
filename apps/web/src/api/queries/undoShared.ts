import type { QueryClient, QueryKey } from '@tanstack/react-query';
import type { IUndoResult } from '@/interfaces';

// Shared by the header list (useUndoAction) and the "Zhbëj" in a save's
// toast (useApiMutation). Kept free of hooks so useApiMutation can use it
// without importing useUndo, which itself builds on useApiMutation.

export const UNDO_KEY: QueryKey = ['undo'];

/** "U zhbë: Shtoi produktin «Panel 550 W». U rikthyen 3 regjistrime." */
export const undoDoneMessage = ({ label, restored }: IUndoResult) => {
  const done = `U zhbë: ${label}`;
  if (restored <= 0) return done;
  return restored === 1
    ? `${done}. U rikthye 1 regjistrim.`
    : `${done}. U rikthyen ${restored} regjistrime.`;
};

// An undo can put back anything (a deal, stock, an invoice…), so after it
// every query on screen refetches, the undo list included.
export const refreshAfterUndo = (queryClient: QueryClient) =>
  queryClient.invalidateQueries();

/** A refused or failed undo changed nothing; only the list may be stale. */
export const refreshUndoList = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({ queryKey: UNDO_KEY });
