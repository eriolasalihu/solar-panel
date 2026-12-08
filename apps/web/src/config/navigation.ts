import {
  IconBriefcase,
  IconBuildingFactory2,
  IconCalculator,
  IconCalendarEvent,
  IconHelmet,
  IconLayoutDashboard,
  IconNotes,
  IconPackages,
  IconReceipt2,
  IconReportAnalytics,
  IconSitemap,
  IconSun,
  IconTrash,
  IconUserCircle,
  IconUserPlus,
  IconUsers,
  IconUserShield,
  type Icon,
} from '@tabler/icons-react';
import { ROUTE_PATHS } from '@/routes/paths';

interface NavItem {
  label: string;
  path: string;
  icon: Icon;
  /** Shown to admins only (the page itself is behind RequireAdmin too). */
  adminOnly?: true;
  /** Shown to Financa and the admins only (the page is behind RequireFinance). */
  financeOnly?: true;
}

/**
 * Pages that are built but not released yet: their menu item is hidden
 * and the route opens the coming-soon page instead. Remove a path from
 * here to bring its page (and its menu item) back.
 */
export const COMING_SOON_PATHS: ReadonlySet<string> = new Set([
  ROUTE_PATHS.LEADS,
  ROUTE_PATHS.PARTNERS,
  ROUTE_PATHS.SUPPLIERS,
]);

/**
 * The menu: one place per job. "Pasqyra" is the company's numbers (the
 * first page), "Sot" everyone's work of the day,
 * "Projektet" every project (one project page), "Terreni" the field work,
 * "Kalkulo" the offers, "Stoku" the material (Besi approves).
 */
export const NAV_SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Përmbledhje',
    items: [
      {
        label: 'Pasqyra',
        path: ROUTE_PATHS.DASHBOARD,
        icon: IconLayoutDashboard,
      },
      { label: 'Sot', path: ROUTE_PATHS.TODAY, icon: IconSun },
      {
        label: 'Raporti javor',
        path: ROUTE_PATHS.REPORT,
        icon: IconReportAnalytics,
      },
    ],
  },
  {
    title: 'Puna',
    items: [
      { label: 'Projektet', path: ROUTE_PATHS.PROJECTS, icon: IconBriefcase },
      { label: 'Terreni', path: ROUTE_PATHS.TERRENI, icon: IconHelmet },
      {
        label: 'Kalkulo',
        path: ROUTE_PATHS.ENGINEER_CALC,
        icon: IconCalculator,
      },
      { label: 'Stoku', path: ROUTE_PATHS.STOCK, icon: IconPackages },
      {
        label: 'Financa',
        path: ROUTE_PATHS.FINANCE,
        icon: IconReceipt2,
        financeOnly: true,
      },
      {
        label: 'Takimet',
        path: ROUTE_PATHS.MEETINGS,
        icon: IconCalendarEvent,
      },
      { label: 'Shënime', path: ROUTE_PATHS.ENGINEER_NOTES, icon: IconNotes },
    ],
  },
  {
    title: 'Shitja',
    items: [{ label: 'Klientët', path: ROUTE_PATHS.LEADS, icon: IconUserPlus }],
  },
  {
    title: 'Kompania',
    items: [
      {
        label: 'Struktura e kompanisë',
        path: ROUTE_PATHS.COMPANY,
        icon: IconSitemap,
      },
      {
        label: 'Përdoruesit',
        path: ROUTE_PATHS.USERS,
        icon: IconUserShield,
        adminOnly: true,
      },
      { label: 'Partnerët', path: ROUTE_PATHS.PARTNERS, icon: IconUsers },
      {
        label: 'Furnitorët',
        path: ROUTE_PATHS.SUPPLIERS,
        icon: IconBuildingFactory2,
      },
    ],
  },
  {
    title: 'Llogaria',
    items: [
      { label: 'Profili', path: ROUTE_PATHS.PROFILE, icon: IconUserCircle },
      { label: 'Koshi', path: ROUTE_PATHS.TRASH, icon: IconTrash },
    ],
  },
];

/** The menu as shown: unreleased pages left out, then empty sections. */
export const VISIBLE_NAV_SECTIONS = NAV_SECTIONS.map((section) => ({
  ...section,
  items: section.items.filter((item) => !COMING_SOON_PATHS.has(item.path)),
})).filter((section) => section.items.length > 0);

/** The menu item for a path, e.g. to title the coming-soon page. */
export const navItemByPath = (path: string) =>
  NAV_SECTIONS.flatMap((s) => s.items).find((item) => item.path === path);

/**
 * The pages the stock manager's (the "Menaxher i stokut" role) menu
 * keeps. Everyone else (and admins) sees the whole menu.
 */
export const LOGISTICS_PATHS: ReadonlySet<string> = new Set([
  ROUTE_PATHS.TODAY,
  ROUTE_PATHS.REPORT,
  ROUTE_PATHS.STOCK,
  // Read-only in Terreni (the "logjistika" level of the access matrix).
  ROUTE_PATHS.TERRENI,
  // Ofertat: the list without values (OFERTAT-SPEC section 9), once on.
  ROUTE_PATHS.OFERTAT,
  ROUTE_PATHS.PROFILE,
]);

/**
 * Every address the stock manager may open (LogisticsGuard): his menu
 * pages with whatever sits under them (a product's page under Stoku), one
 * project's page (Sot and the stock link to it, the projects list stays
 * closed) and the search page (products only, see SearchPage). Anything
 * else opens "Sot". An allow-list, so a page added later stays closed to
 * him until it is added here.
 */
export const isLogisticsPath = (pathname: string) =>
  [...LOGISTICS_PATHS, ROUTE_PATHS.SEARCH].some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  ) ||
  ONE_PROJECT.test(pathname) ||
  ONE_PROFILE.test(pathname);

/**
 * The pages of a login that is Financa and nothing else ("Vetëm shikim" +
 * Financa): Financa (invoices, bills, expenses, salaries), Stoku, where
 * the customs work is, and Profili.
 */
export const FINANCE_PATHS: ReadonlySet<string> = new Set([
  ROUTE_PATHS.FINANCE,
  // Ofertat: Financa reads offers and limits (OFERTAT-SPEC section 9).
  ROUTE_PATHS.OFERTAT,
  ROUTE_PATHS.STOCK,
  ROUTE_PATHS.PROFILE,
]);

/** One project's page: the stock links to it; the projects list stays closed. */
const ONE_PROJECT = /^\/projects\/\d+\/?$/;

/**
 * One person's profile (Profili i punonjësit): the own one from Profili,
 * and for Financa the contract and pay papers. Struktura itself stays
 * closed; the server decides what each profile shows.
 */
const ONE_PROFILE = /^\/company\/\d+(?:\/[a-z]+)?\/?$/;

/**
 * Every address such a login may open: those pages with what sits under
 * them, and one project's page (as for the stock manager).
 */
export const isFinancePath = (pathname: string) =>
  [...FINANCE_PATHS].some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  ) ||
  ONE_PROJECT.test(pathname) ||
  ONE_PROFILE.test(pathname);
