import { useStockRequests } from '@/api/queries';
import { REQUEST_AGE } from '@/config';
import { StockRequestStatus, type IStockRequest } from '@/interfaces';
import { daysSince } from '@/utils';

const byCreated = (a: IStockRequest, b: IStockRequest) =>
  a.createdAt.localeCompare(b.createdAt);
const byDecided = (a: IStockRequest, b: IStockRequest) =>
  (a.decidedAt ?? '').localeCompare(b.decidedAt ?? '');

/**
 * The stock manager's two lists, oldest first: what waits for his answer
 * (`pending`) and what he approved that is still in the warehouse
 * (`approved`). `oldPending` are the pending ones waiting
 * REQUEST_AGE.lateDays or more — the same rule that turns a row's age red,
 * so Sot's tile and the list never disagree.
 */
export function useRequestQueues() {
  const { data: requests = [], isLoading, isError } = useStockRequests();
  const pending = requests
    .filter((r) => r.status === StockRequestStatus.PENDING)
    .sort(byCreated);
  const approved = requests
    .filter((r) => r.status === StockRequestStatus.APPROVED)
    .sort(byDecided);
  const oldPending = pending.filter(
    (r) => daysSince(r.createdAt) >= REQUEST_AGE.lateDays,
  );
  return { pending, approved, oldPending, isLoading, isError };
}
