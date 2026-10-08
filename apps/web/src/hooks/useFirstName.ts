import { useAuthStore } from '@/stores';
import { firstName } from '@/utils';

/**
 * The logged-in person's first name for a greeting ("Rroni"): the linked
 * employee's name before the login's; null when nobody is logged in.
 */
export function useFirstName() {
  const user = useAuthStore((s) => s.user);
  const name = user?.employee?.fullName ?? user?.fullName;
  return name ? firstName(name) : null;
}
