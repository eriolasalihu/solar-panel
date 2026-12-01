import type { FinanceAction } from '../api/types';
import { useFinanceStatus } from '../queries';

/**
 * What this login may do in Financa v2, from the server (the API checks the
 * same on every route). Everything false until the status has loaded.
 */
export function useFinanceCan(): Record<FinanceAction, boolean> {
  const { data } = useFinanceStatus();
  const can = data?.enabled ? data.can : undefined;
  return new Proxy({} as Record<FinanceAction, boolean>, {
    get: (_t, action: string) => Boolean(can?.[action as FinanceAction]),
  });
}
