import { LOGISTICS_PATHS, VISIBLE_NAV_SECTIONS } from '@/config';
import { useRoles } from './useRoles';

/**
 * Whether the signed-in person gets the stock manager's short menu
 * (Sot, Raporti javor, Stoku, Profili): by their title in Company
 * structure (useRoles). Admins always get the whole menu.
 */
export const useIsLogistics = () => useRoles().isLogistics;

/** The menu for the signed-in person (see useIsLogistics). */
export function useNavSections() {
  const logistics = useIsLogistics();
  if (!logistics) return VISIBLE_NAV_SECTIONS;
  return VISIBLE_NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => LOGISTICS_PATHS.has(item.path)),
  })).filter((section) => section.items.length > 0);
}
