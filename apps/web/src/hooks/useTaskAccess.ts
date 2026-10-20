import { StockRole } from '@/interfaces';
import { useAuthStore } from '@/stores';

/** Company structure's title for the owners (the API's OWNER_ROLE). */
export const OWNER_ROLE = 'Pronar';

/**
 * Tasks on "Sot" for the signed-in person: the owners (Edon, Vigan, by
 * their title "Pronar") and admins give tasks to the team; everyone with
 * an employee record has their own. The API enforces the same rule.
 */
export function useTaskAccess() {
  const user = useAuthStore((s) => s.user);
  const canAssign =
    user?.stockRole === StockRole.ADMIN || user?.employee?.role === OWNER_ROLE;
  return {
    canAssign,
    employeeId: user?.employee?.id ?? null,
  };
}
