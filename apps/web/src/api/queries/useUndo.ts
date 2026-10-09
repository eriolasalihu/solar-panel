import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { getUndoActions, undoAction } from '@/api/services';
import { useAuthStore, useUndoStore } from '@/stores';
import { useApiMutation } from './useApiMutation';
import {
  refreshAfterUndo,
  refreshUndoList,
  UNDO_KEY,
  undoDoneMessage,
} from './undoShared';

/**
 * The header's "Zhbëj" list. Always fresh (whether an action can still be
 * undone depends on what others did since), refetched on tab focus. Idle
 * while logged out.
 */
export function useUndoActions() {
  const loggedIn = useAuthStore((s) => s.token !== null);
  return useQuery({
    queryKey: UNDO_KEY,
    queryFn: getUndoActions,
    enabled: loggedIn,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}

/**
 * Refetches the list whenever a response carried a new "X-Undo-Id" (the
 * axios interceptor records it), so the header dot shows up right after a
 * change. The QueryClient lives in React state, out of the interceptor's
 * reach, hence this hook; mount it once (UndoButton).
 */
export function useRefreshUndoOnChange() {
  const queryClient = useQueryClient();
  const lastUndoId = useUndoStore((s) => s.lastUndoId);
  useEffect(() => {
    if (lastUndoId !== null) void refreshUndoList(queryClient);
  }, [lastUndoId, queryClient]);
}

/**
 * Undoes one action from the list. The usual error toast carries the
 * server's reason (409: someone changed the data since).
 */
export function useUndoAction() {
  const queryClient = useQueryClient();
  return useApiMutation({
    mutationFn: undoAction,
    successMessage: undoDoneMessage,
    // An undo is not offered for undoing again.
    offerUndo: false,
    onSuccess: () => void refreshAfterUndo(queryClient),
    onError: () => void refreshUndoList(queryClient),
  });
}
