import {
  LOGISTICS_PATHS,
  LOGISTICS_ROLE,
  VISIBLE_NAV_SECTIONS,
} from '@/config';
import { StockRole } from '@/interfaces';
import { useAuthStore } from '@/stores';

/**
 * Whether the signed-in person gets the stock manager's short menu
 * (Sot, Raporti javor, Stoku, Profili): by
 * their title in Company structure. Admins always get the whole menu.
 */
export const useIsLogistics = () => {
  const user = useAuthStore((s) => s.user);
  return (
    user?.stockRole !== StockRole.ADMIN &&
    user?.employee?.role === LOGISTICS_ROLE
  );
};

/** The menu for the signed-in person (see useIsLogistics). */
export function useNavSections() {
  const logistics = useIsLogistics();
  if (!logistics) return VISIBLE_NAV_SECTIONS;
  return VISIBLE_NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => LOGISTICS_PATHS.has(item.path)),
  })).filter((section) => section.items.length > 0);
}
