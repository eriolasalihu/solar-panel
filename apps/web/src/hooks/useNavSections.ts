import { LOGISTICS_PATHS, VISIBLE_NAV_SECTIONS } from '@/config';
import { useRoles } from './useRoles';

/**
 * Whether the signed-in person gets the stock manager's short menu
 * (Sot, Raporti javor, Stoku, Profili): by their role, "Menaxher i
 * stokut" (useRoles). Admins always get the whole menu.
 */
export const useIsLogistics = () => useRoles().isLogistics;

/**
 * The menu for the signed-in person: the stock manager's short one (see
 * useIsLogistics), and admin-only pages ("Përdoruesit") left out for
 * everyone but admins.
 */
export function useNavSections() {
  const { isAdmin, isLogistics } = useRoles();
  const keep = (item: { path: string; adminOnly?: true }) =>
    (!item.adminOnly || isAdmin) &&
    (!isLogistics || LOGISTICS_PATHS.has(item.path));
  return VISIBLE_NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter(keep),
  })).filter((section) => section.items.length > 0);
}
