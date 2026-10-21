import {
  useMutation,
  useQueryClient,
  type MutationFunctionContext,
  type QueryKey,
  type UseMutationOptions,
} from '@tanstack/react-query';
import { undoAction } from '@/api/services';
import { captureUndoId } from '@/api/undoCapture';
import useNotification, { type ToastAction } from '@/hooks/useNotification';
import { getApiErrorMessage } from '@/utils';
import { invalidateOperations } from './invalidate';
import {
  refreshAfterUndo,
  refreshUndoList,
  undoDoneMessage,
} from './undoShared';

type ApiMutationOptions<TData, TVars, TContext> = Omit<
  UseMutationOptions<TData, unknown, TVars, TContext>,
  'onSuccess' | 'onError'
> & {
  /**
   * What to refetch after success: a list of query keys, or 'operations'
   * for everything deals, tasks, meetings and waiting items feed.
   */
  invalidate?: 'operations' | readonly QueryKey[];
  /**
   * Refresh `invalidate` after a failure too: for a write that can partly
   * succeed (several saves in a row), so the rows that did save don't stay
   * stale behind the error toast.
   */
  invalidateOnError?: boolean;
  /** Toast shown on success; a function can use the result. */
  successMessage?: string | ((data: TData, vars: TVars) => string);
  successTitle?: string;
  onSuccess?: (data: TData, vars: TVars) => void;
  /**
   * Put a one-click "Zhbëj" in the success toast when the server says the
   * change can be undone (default). Off for the undo itself.
   */
  offerUndo?: boolean;
  /** Runs after the error toast, e.g. to roll back an optimistic update. */
  onError?: (
    error: unknown,
    vars: TVars,
    context: TContext | undefined,
  ) => void;
};

// The undo id each run of a mutation produced. TanStack passes one fresh
// context object to both mutationFn and onSuccess of the same run, so it
// keys the id to that run even when the same mutation runs twice at once.
const undoIds = new WeakMap<MutationFunctionContext, () => number | null>();

// Every write to the API behaves the same way: refresh what it changed,
// confirm with a toast, and show the server's error message if it fails.
export function useApiMutation<TData, TVars = void, TContext = unknown>({
  invalidate,
  invalidateOnError = false,
  successMessage,
  successTitle,
  onSuccess,
  onError,
  offerUndo = true,
  mutationFn,
  ...options
}: ApiMutationOptions<TData, TVars, TContext>) {
  const queryClient = useQueryClient();
  const notify = useNotification();

  const refresh = () => {
    if (invalidate === 'operations') {
      void invalidateOperations(queryClient);
    } else {
      invalidate?.forEach(
        (queryKey) => void queryClient.invalidateQueries({ queryKey }),
      );
    }
  };

  // The toast's "Zhbëj": undoes exactly the action this save made (by id),
  // never "the latest". A refusal (someone changed it since) shows why.
  const undoToastAction = (id: number): ToastAction => ({
    label: 'Zhbëj',
    onClick: () => {
      undoAction(id)
        .then((result) => {
          notify.success(undoDoneMessage(result));
          void refreshAfterUndo(queryClient);
        })
        .catch((error: unknown) => {
          notify.error(getApiErrorMessage(error));
          void refreshUndoList(queryClient);
        });
    },
  });

  return useMutation<TData, unknown, TVars, TContext>({
    ...options,
    mutationFn:
      mutationFn &&
      ((vars, context) => {
        const { promise, undoId } = captureUndoId(() =>
          mutationFn(vars, context),
        );
        undoIds.set(context, undoId);
        return promise;
      }),
    onSuccess: (data, vars, _onMutateResult, context) => {
      refresh();
      const message =
        typeof successMessage === 'function'
          ? successMessage(data, vars)
          : successMessage;
      const undoId = offerUndo ? (undoIds.get(context)?.() ?? null) : null;
      if (message) {
        notify.success(
          message,
          successTitle,
          undoId === null ? undefined : undoToastAction(undoId),
        );
      }
      onSuccess?.(data, vars);
    },
    onError: (error, vars, context) => {
      if (invalidateOnError) refresh();
      notify.error(getApiErrorMessage(error));
      onError?.(error, vars, context);
    },
  });
}
