import { StatusPill } from '@/components/common';
import {
  ACTIVITY_KIND_LOOKS,
  DAMAGE_STATUS_LOOKS,
  STOCK_REQUEST_STATUS_LOOKS,
  STOCK_STATUS_LOOKS,
} from '@/config';
import {
  ActivityKind,
  type DamageStatus,
  type StockRequestStatus,
  type StockStatus,
} from '@/interfaces';

export const StockStatusBadge = ({ status }: { status: StockStatus }) => (
  <StatusPill look={STOCK_STATUS_LOOKS[status]} />
);

export const RequestStatusBadge = ({
  status,
}: {
  status: StockRequestStatus;
}) => <StatusPill look={STOCK_REQUEST_STATUS_LOOKS[status]} />;

/**
 * History and activity rows: Hyri në depo, U mor nga depoja… A damage
 * decision reads as the decision itself (U riparua, Kthehet te furnitori…).
 */
export const ActivityKindBadge = ({
  kind,
  damageStatus,
}: {
  kind: ActivityKind;
  damageStatus?: DamageStatus;
}) => (
  <StatusPill
    look={
      kind === ActivityKind.DAMAGE_DECIDED && damageStatus
        ? DAMAGE_STATUS_LOOKS[damageStatus]
        : ACTIVITY_KIND_LOOKS[kind]
    }
  />
);
