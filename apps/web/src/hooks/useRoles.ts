import { OWNER_ROLE } from '@/config';
import { StockRole } from '@/interfaces';
import { useAuthStore } from '@/stores';

/**
 * The signed-in person's place in the company, in one spot so menus,
 * guards and buttons ask the same question the same way (see
 * config/roles.ts): an admin, an owner ("Pronar"), the stock manager
 * (the "Menaxher i stokut" role), and the employee record tasks hang on.
 */
export function useRoles() {
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.stockRole === StockRole.ADMIN;
  const title = user?.employee?.role;
  const isOwner = title === OWNER_ROLE;
  return {
    isAdmin,
    isOwner,
    isLogistics: user?.stockRole === StockRole.MANAGER,
    /**
     * Financa with no other role ("Vetëm shikim" + Financa, e.g. Erza): a
     * short menu, Stoku and Profili only (FINANCE_PATHS).
     */
    /** Financa or an admin: may open "Financa" (the API checks the same). */
    hasFinanceAccess: isAdmin || user?.customsFinance === true,
    isFinanceOnly:
      user?.customsFinance === true && user.stockRole === StockRole.VIEWER,
    /** Owners and admins give tasks on "Sot"; the API enforces the same. */
    canAssignTasks: isAdmin || isOwner,
    employeeId: user?.employee?.id ?? null,
  };
}
