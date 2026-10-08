import { useEffect } from 'react';
import { useMe } from '@/api/queries';
import {
  DamageStatus,
  StockRequestStatus,
  StockRole,
  type IDamageReport,
  type IStockRequest,
} from '@/interfaces';
import { useAuthStore } from '@/stores';

const CAN_REQUEST = [StockRole.REQUESTER, StockRole.MANAGER, StockRole.ADMIN];
const CAN_MANAGE = [StockRole.MANAGER, StockRole.ADMIN];

/**
 * What the logged-in user may do in the stock workspace, from their
 * stockRole. The UI hides what isn't allowed; the API enforces it anyway.
 * A session saved before stock roles existed has no stockRole, so it is
 * fetched once from /auth/me and stored; until then the user is a viewer.
 */
export function useStockPermissions() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const stale = user !== null && user.stockRole === undefined;
  const { data: me } = useMe({ enabled: stale });

  useEffect(() => {
    if (stale && me) setUser(me);
  }, [stale, me, setUser]);

  const role = user?.stockRole ?? me?.stockRole ?? StockRole.VIEWER;
  const canManage = CAN_MANAGE.includes(role);

  return {
    role,
    /** The logged-in user's id, to find their own requests. */
    userId: user?.id ?? me?.id,
    canRequest: CAN_REQUEST.includes(role),
    canManage,
    isAdmin: role === StockRole.ADMIN,
    /** Managers cancel pending or approved ones; requesters their own pending. */
    canCancel: (request: IStockRequest) =>
      request.status === StockRequestStatus.PENDING
        ? canManage || request.requestedBy.id === user?.id
        : request.status === StockRequestStatus.APPROVED && canManage,
    /** A damage report waiting for a decision: its reporter or an admin. */
    canDeleteDamage: (report: IDamageReport) =>
      report.status === DamageStatus.REPORTED &&
      (role === StockRole.ADMIN || report.reportedBy.id === user?.id),
  };
}
