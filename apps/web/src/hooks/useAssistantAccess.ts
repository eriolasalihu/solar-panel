import { ASSISTANT_PEOPLE } from '@/config';
import { StockRole } from '@/interfaces';
import { useAuthStore } from '@/stores';
import { firstName } from '@/utils';

/**
 * Whether this login sees "Asistenti AI": Edon, Vigan and Rroni (by the
 * person their login belongs to), plus stock admins while it is built.
 */
export const useAssistantAccess = () => {
  const user = useAuthStore((s) => s.user);
  if (!user) return false;
  const person = user.employee ? firstName(user.employee.fullName) : null;
  if (person && (ASSISTANT_PEOPLE as readonly string[]).includes(person)) {
    return true;
  }
  return user.stockRole === StockRole.ADMIN;
};
