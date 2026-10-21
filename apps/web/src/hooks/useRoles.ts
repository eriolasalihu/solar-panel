import { LOGISTICS_ROLE, OWNER_ROLE } from '@/config';
import { StockRole } from '@/interfaces';
import { useAuthStore } from '@/stores';

/**
 * The signed-in person's place in the company, in one spot so menus,
 * guards and buttons ask the same question the same way (see
 * config/roles.ts): an admin, an owner ("Pronar"), the stock manager
 * ("Menaxher i stokut", never an admin: admins get the whole app), and
 * the employee record tasks hang on.
 */
export function useRoles() {
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.stockRole === StockRole.ADMIN;
  const title = user?.employee?.role;
  const isOwner = title === OWNER_ROLE;
  return {
    isAdmin,
    isOwner,
    isLogistics: !isAdmin && title === LOGISTICS_ROLE,
    /** Owners and admins give tasks on "Sot"; the API enforces the same. */
    canAssignTasks: isAdmin || isOwner,
    employeeId: user?.employee?.id ?? null,
  };
}
