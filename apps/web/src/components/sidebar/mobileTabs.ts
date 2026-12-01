import { useNavSections } from '@/hooks';
import { ROUTE_PATHS } from '@/routes/paths';

/** How many pages sit in the phone's bottom bar, before "Më shumë". */
const TAB_COUNT = 4;

// The pages that may sit in the bottom bar, most used first. The bar takes
// the first four the signed-in person's menu has, so it never shows a page
// their role does not have (useNavSections decides that, not this list).
// Financa sits next to Stoku, so a Financa login (Erza) has it one tap away.
const TAB_ORDER: string[] = [
  ROUTE_PATHS.DASHBOARD,
  ROUTE_PATHS.TODAY,
  ROUTE_PATHS.PROJECTS,
  ROUTE_PATHS.STOCK,
  ROUTE_PATHS.FINANCE,
  ROUTE_PATHS.TERRENI,
];

/** Whether the page at `path` is the open one ('/' only matches itself). */
export const isActivePath = (pathname: string, path: string) =>
  path === '/'
    ? pathname === '/'
    : pathname === path || pathname.startsWith(`${path}/`);

/**
 * The phone's navigation, from the same menu as the sidebar: `tabs` go in
 * the bottom bar, `more` are the sections left for the "Më shumë" screen.
 */
export const useMobileNav = () => {
  const sections = useNavSections();
  const paths = new Set(sections.flatMap((s) => s.items.map((i) => i.path)));
  const tabPaths = TAB_ORDER.filter((path) => paths.has(path)).slice(
    0,
    TAB_COUNT,
  );
  const items = sections.flatMap((section) => section.items);
  const tabs = tabPaths.flatMap(
    (path) => items.find((item) => item.path === path) ?? [],
  );
  const more = sections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => !tabPaths.includes(item.path)),
    }))
    .filter((section) => section.items.length > 0);
  return { tabs, more };
};
