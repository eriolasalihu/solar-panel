import {
  useMutation,
  useQueryClient,
  type QueryKey,
  type UseMutationOptions,
} from '@tanstack/react-query';
import useNotification from '@/hooks/useNotification';
import { getApiErrorMessage } from '@/utils';
import { invalidateOperations } from './invalidate';

type ApiMutationOptions<TData, TVars, TContext> = Omit<
  UseMutationOptions<TData, unknown, TVars, TContext>,
  'onSuccess' | 'onError'
> & {
  /**
   * What to refetch after success: a list of query keys, or 'operations'
   * for everything deals, tasks, meetings and waiting items feed.
   */
  invalidate?: 'operations' | readonly QueryKey[];
  /** Toast shown on success; a function can use the result. */
  successMessage?: string | ((data: TData, vars: TVars) => string);
  successTitle?: string;
  onSuccess?: (data: TData, vars: TVars) => void;
  /** Runs after the error toast, e.g. to roll back an optimistic update. */
  onError?: (
    error: unknown,
    vars: TVars,
    context: TContext | undefined,
  ) => void;
};

// Every write to the API behaves the same way: refresh what it changed,
// confirm with a toast, and show the server's error message if it fails.
export function useApiMutation<TData, TVars = void, TContext = unknown>({
  invalidate,
  successMessage,
  successTitle,
  onSuccess,
  onError,
  ...options
}: ApiMutationOptions<TData, TVars, TContext>) {
  const queryClient = useQueryClient();
  const notify = useNotification();

  return useMutation<TData, unknown, TVars, TContext>({
    ...options,
    onSuccess: (data, vars) => {
      if (invalidate === 'operations') {
        void invalidateOperations(queryClient);
      } else {
        invalidate?.forEach(
          (queryKey) => void queryClient.invalidateQueries({ queryKey }),
        );
      }
      const message =
        typeof successMessage === 'function'
          ? successMessage(data, vars)
          : successMessage;
      if (message) notify.success(message, successTitle);
      onSuccess?.(data, vars);
    },
    onError: (error, vars, context) => {
      notify.error(getApiErrorMessage(error));
      onError?.(error, vars, context);
    },
  });
}
