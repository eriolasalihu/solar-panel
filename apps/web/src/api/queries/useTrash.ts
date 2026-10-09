import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getTrashItems, restoreTrashItem } from '@/api/services';
import { useApiMutation } from './useApiMutation';

const TRASH_KEY = ['trash'] as const;

/** "Koshi": what was deleted in the last 30 days. */
export const useTrashItems = () =>
  useQuery({ queryKey: TRASH_KEY, queryFn: getTrashItems });

/**
 * Puts a deletion back. Anything may come back with it (a project brings
 * its lists, reports, files…), so every query refreshes. A 409 shows the
 * server's reason in the usual error toast, and the list refreshes too.
 */
export function useRestoreTrashItem() {
  const queryClient = useQueryClient();
  return useApiMutation({
    mutationFn: restoreTrashItem,
    successMessage: (result) => `U rikthye: ${result.label}`,
    onSuccess: () => void queryClient.invalidateQueries(),
    onError: () => void queryClient.invalidateQueries({ queryKey: TRASH_KEY }),
  });
}
