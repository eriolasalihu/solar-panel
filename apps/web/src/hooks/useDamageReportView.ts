import { DAMAGE_STATUS_LOOKS, DAMAGE_STOCK_IMPACT } from '@/config';
import { DamageStatus, type IDamageReport } from '@/interfaces';
import { damageCover } from '@/utils';
import { useStockActions } from './useStockActions';
import { useStockPermissions } from './useStockPermissions';

/**
 * What a damage report shows and what the logged-in user may do with it:
 * its status, picture, what it does to the stock, "Vendos" for managers
 * while it waits, and deleting for its reporter (or an admin).
 */
export function useDamageReportView(report: IDamageReport) {
  const { canManage, canDeleteDamage } = useStockPermissions();
  const open = useStockActions();
  const waiting = report.status === DamageStatus.REPORTED;

  return {
    look: DAMAGE_STATUS_LOOKS[report.status],
    waiting,
    cover: damageCover(report),
    impact: waiting
      ? DAMAGE_STOCK_IMPACT[report.affectsStock ? 'out' : 'none']
      : null,
    canDecide: waiting && canManage,
    canDelete: canDeleteDamage(report),
    /** The detail drawer, where the decision is made too. */
    openDetails: () => open({ kind: 'damageDetails', report }),
    remove: () => open({ kind: 'deleteDamage', report }),
  };
}
