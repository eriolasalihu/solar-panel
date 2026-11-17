import { FINANCE_PATHS, LOGISTICS_PATHS, VISIBLE_NAV_SECTIONS } from '@/config';
import { useTerreniMe } from '@/features/terreni/queries';
import { ROUTE_PATHS } from '@/routes/paths';
import { useAuthStore } from '@/stores';
import { useRoles } from './useRoles';

/**
 * Whether the signed-in person gets the stock manager's short menu
 * (Sot, Raporti javor, Stoku, Terreni, Profili): by their role, "Menaxher
 * i stokut" (useRoles). Admins always get the whole menu.
 */
export const useIsLogistics = () => useRoles().isLogistics;

/**
 * The menu for the signed-in person: the stock manager's short one (see
 * useIsLogistics), admin-only pages ("Përdoruesit") left out for everyone
 * but admins, and "Terreni" left out for logins the module is closed to
 * (finance, sales: level NONE of docs/terreni-toke/access-matrix.md).
 */
export function useNavSections() {
  const { isAdmin, isLogistics, isFinanceOnly, hasFinanceAccess } = useRoles();
  const loggedIn = useAuthStore((s) => s.token !== null);
  const terreni = useTerreniMe(loggedIn);
  const keep = (item: { path: string; adminOnly?: true; financeOnly?: true }) =>
    (!item.adminOnly || isAdmin) &&
    (!item.financeOnly || hasFinanceAccess) &&
    (!isLogistics || LOGISTICS_PATHS.has(item.path)) &&
    (!isFinanceOnly || FINANCE_PATHS.has(item.path)) &&
    (item.path !== ROUTE_PATHS.TERRENI || !terreni.closed);
  return VISIBLE_NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter(keep),
  })).filter((section) => section.items.length > 0);
}
