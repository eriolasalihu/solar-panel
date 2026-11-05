import { useStockProductById } from '@/api/queries';
import { TagPill } from '@/components/common';
import { isEnough } from '@/config';
import { useStockPermissions } from '@/hooks';
import { StockRequestStatus, type IStockRequest } from '@/interfaces';
import { formatQuantity } from '@/utils';

/**
 * "Në depo 92 set" (or "Mungon · …" in red) on a waiting request, for the
 * stock manager: how many are free now, so it shows before approving
 * whether the warehouse has enough. Nothing for anyone else.
 */
const RequestStockPill = ({ request }: { request: IStockRequest }) => {
  const { canManage } = useStockPermissions();
  const free = useStockProductById(request.product.id)?.free;
  if (
    !canManage ||
    request.status !== StockRequestStatus.PENDING ||
    free === undefined
  ) {
    return null;
  }
  const enough = isEnough(free, request.quantity);
  return (
    <TagPill
      label={
        enough
          ? `Në depo ${formatQuantity(free, request.product.unit)}`
          : `Mungon · në depo ${formatQuantity(free, request.product.unit)}`
      }
      tone={enough ? 'success' : 'danger'}
    />
  );
};

export default RequestStockPill;
