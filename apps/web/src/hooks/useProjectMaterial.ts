import { useMemo } from 'react';
import { useStockProducts, useStockRequests } from '@/api/queries';
import { MATERIAL_LOOKS, type StatusLook } from '@/config';
import {
  StockRequestStatus,
  StockStatus,
  type IStockProduct,
  type IStockRequest,
} from '@/interfaces';
import { formatDate } from '@/utils';

const LOOK_BY_STATUS: Record<
  Exclude<StockRequestStatus, StockRequestStatus.ISSUED>,
  StatusLook
> = {
  [StockRequestStatus.PENDING]: MATERIAL_LOOKS.pending,
  [StockRequestStatus.APPROVED]: MATERIAL_LOOKS.reserved,
  [StockRequestStatus.REJECTED]: MATERIAL_LOOKS.rejected,
  [StockRequestStatus.CANCELLED]: MATERIAL_LOOKS.cancelled,
};

/**
 * A request the warehouse can't fill. A pending one needs that many free;
 * an approved one is already counted in "reserved", so it only lacks
 * stock when the warehouse physically holds fewer.
 */
const isMissing = (request: IStockRequest, product?: IStockProduct) => {
  if (!product) return false;
  if (request.status === StockRequestStatus.PENDING) {
    return (
      product.status === StockStatus.OUT || product.free < request.quantity
    );
  }
  return (
    request.status === StockRequestStatus.APPROVED &&
    product.inStock < request.quantity
  );
};

/**
 * "Materiali nga stoku" on a project's profile: its stock requests (not
 * the cancelled ones), each with its chip, flagged when the stock is
 * missing.
 */
export function useProjectMaterial(projectId: number) {
  const requests = useStockRequests(projectId);
  const products = useStockProducts();

  const rows = useMemo(() => {
    const byId = new Map((products.data ?? []).map((p) => [p.id, p]));
    return (requests.data ?? [])
      .filter((r) => r.status !== StockRequestStatus.CANCELLED)
      .map((request) => ({
        request,
        look:
          request.status === StockRequestStatus.ISSUED
            ? {
                ...MATERIAL_LOOKS.issued,
                label: request.issuedAt
                  ? `${MATERIAL_LOOKS.issued.label} ${formatDate(request.issuedAt, 'dd.MM')}`
                  : MATERIAL_LOOKS.issued.label,
              }
            : LOOK_BY_STATUS[request.status],
        missing: isMissing(request, byId.get(request.product.id)),
      }));
  }, [requests.data, products.data]);

  return {
    rows,
    missing: rows.filter((r) => r.missing),
    loading: requests.isLoading,
    failed: requests.isError,
  };
}
