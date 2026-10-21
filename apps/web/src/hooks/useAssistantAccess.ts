import { ASSISTANT_PEOPLE } from '@/config';
import { useAuthStore } from '@/stores';
import { firstName } from '@/utils';
import { useRoles } from './useRoles';

/**
 * Whether this login sees "Asistenti AI": Edon, Vigan and Rroni (by the
 * person their login belongs to), plus admins while it is built.
 */
export const useAssistantAccess = () => {
  const user = useAuthStore((s) => s.user);
  const { isAdmin } = useRoles();
  if (!user) return false;
  const person = user.employee ? firstName(user.employee.fullName) : null;
  if (person && (ASSISTANT_PEOPLE as readonly string[]).includes(person)) {
    return true;
  }
  return isAdmin;
};
