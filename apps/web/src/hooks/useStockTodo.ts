import { differenceInCalendarDays, parseISO } from 'date-fns';
import { useMemo } from 'react';
import {
  useDamageReports,
  useShipments,
  useStockProducts,
  useStockRequests,
} from '@/api/queries';
import { RECEIVE_SOON_DAYS, REJECTED_VISIBLE_DAYS } from '@/config';
import {
  DamageStatus,
  ShipmentStatus,
  StockRequestStatus,
  StockStatus,
  type IDamageReport,
  type IShipment,
  type IStockProduct,
  type IStockRequest,
} from '@/interfaces';
import { useStockPermissions } from './useStockPermissions';

/** One line of "Çka duhet bërë sot", with the one action that settles it. */
export type StockTodo =
  /** A manager approves or rejects; `product` tells how many are free. */
  | {
      kind: 'decide';
      key: string;
      request: IStockRequest;
      product?: IStockProduct;
    }
  /** A product out or below its minimum: add stock. */
  | { kind: 'restock'; key: string; product: IStockProduct }
  /** Damaged goods waiting for the manager's decision. */
  | { kind: 'damage'; key: string; report: IDamageReport }
  /** A shipment due soon (or late): mark it arrived. */
  | { kind: 'receive'; key: string; shipment: IShipment }
  /** A requester's own open (or just rejected) request. */
  | { kind: 'mine'; key: string; request: IStockRequest };

const OWN_OPEN = [StockRequestStatus.PENDING, StockRequestStatus.APPROVED];

const byDate =
  <T>(date: (item: T) => string) =>
  (a: T, b: T) =>
    date(a).localeCompare(date(b));

/**
 * What the logged-in user should do today, by stock role. Managers: the
 * requests waiting for an answer (oldest first), the damage reports
 * waiting for a decision, the products that ran out or run low, the
 * shipments due within a week. Requesters: their own
 * open requests and fresh rejections. Viewers: nothing.
 */
export function useStockTodo() {
  const { canManage, canRequest, userId } = useStockPermissions();
  const requests = useStockRequests();
  const products = useStockProducts();
  const shipments = useShipments();
  // Everyone may read them, but only managers have something to do.
  const damage = useDamageReports();

  const items = useMemo((): StockTodo[] => {
    const allRequests = requests.data ?? [];
    if (!canManage) {
      if (!canRequest) return [];
      return allRequests
        .filter(
          (r) =>
            r.requestedBy.id === userId &&
            (OWN_OPEN.includes(r.status) ||
              (r.status === StockRequestStatus.REJECTED &&
                r.decidedAt !== null &&
                differenceInCalendarDays(new Date(), parseISO(r.decidedAt)) <=
                  REJECTED_VISIBLE_DAYS)),
        )
        .sort(byDate((r) => r.createdAt))
        .map((request) => ({
          kind: 'mine',
          key: `mine-${request.id}`,
          request,
        }));
    }

    const productList = products.data ?? [];
    const productById = new Map(productList.map((p) => [p.id, p]));
    const today = new Date();

    const decide: StockTodo[] = allRequests
      .filter((r) => r.status === StockRequestStatus.PENDING)
      .sort(byDate((r) => r.createdAt))
      .map((request) => ({
        kind: 'decide',
        key: `decide-${request.id}`,
        request,
        product: productById.get(request.product.id),
      }));

    const damaged: StockTodo[] = (damage.data ?? [])
      .filter((r) => r.status === DamageStatus.REPORTED)
      .sort(byDate((r) => r.createdAt))
      .map((report) => ({
        kind: 'damage',
        key: `damage-${report.id}`,
        report,
      }));

    const restock: StockTodo[] = [StockStatus.OUT, StockStatus.LOW].flatMap(
      (status) =>
        productList
          .filter((p) => p.status === status)
          .map((product) => ({
            kind: 'restock' as const,
            key: `restock-${product.id}`,
            product,
          })),
    );

    const receive: StockTodo[] = (shipments.data ?? [])
      .filter(
        (s) =>
          s.status === ShipmentStatus.IN_TRANSIT &&
          differenceInCalendarDays(parseISO(s.expectedAt), today) <=
            RECEIVE_SOON_DAYS,
      )
      .sort(byDate((s) => s.expectedAt))
      .map((shipment) => ({
        kind: 'receive',
        key: `receive-${shipment.id}`,
        shipment,
      }));

    return [...decide, ...damaged, ...restock, ...receive];
  }, [
    canManage,
    canRequest,
    userId,
    requests.data,
    products.data,
    shipments.data,
    damage.data,
  ]);

  // A failing damage list (an older server) doesn't hide the other to-dos.
  const used = canManage ? [requests, products, shipments] : [requests];
  return {
    items,
    loading: used.some((q) => q.isLoading),
    failed: used.some((q) => q.isError),
  };
}
