import {
  IconBriefcase,
  IconBuildingFactory2,
  IconCalendarEvent,
  IconClock,
  IconHelmet,
  IconLayoutDashboard,
  IconPackages,
  IconReceipt2,
  IconReportAnalytics,
  IconRoute,
  IconSitemap,
  IconUserCircle,
  IconUserPlus,
  IconUsers,
  type Icon,
} from '@tabler/icons-react';
import { ROUTE_PATHS } from '@/routes/paths';

interface NavItem {
  label: string;
  path: string;
  icon: Icon;
}

/**
 * Pages that are built but not released yet: their menu item shows
 * "Së shpejti" and the route opens the coming-soon page instead. Remove a
 * path from here to bring its page back.
 */
export const COMING_SOON_PATHS: ReadonlySet<string> = new Set([
  ROUTE_PATHS.FINANCE,
  ROUTE_PATHS.MEETINGS,
  ROUTE_PATHS.WAITING,
  ROUTE_PATHS.REPORT,
  ROUTE_PATHS.LEADS,
  ROUTE_PATHS.PARTNERS,
  ROUTE_PATHS.SUPPLIERS,
]);

export const NAV_SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Përmbledhje',
    items: [
      {
        label: 'Pasqyra',
        path: ROUTE_PATHS.DASHBOARD,
        icon: IconLayoutDashboard,
      },
    ],
  },
  {
    title: 'Operacionet',
    items: [
      { label: 'Projektet', path: ROUTE_PATHS.PROJECTS, icon: IconBriefcase },
      { label: 'Inxhinieri', path: ROUTE_PATHS.ENGINEER, icon: IconHelmet },
      { label: 'Financa', path: ROUTE_PATHS.FINANCE, icon: IconReceipt2 },
      {
        label: 'Fazat e Projektit',
        path: ROUTE_PATHS.PROCESS,
        icon: IconRoute,
      },
      { label: 'Stoku', path: ROUTE_PATHS.STOCK, icon: IconPackages },
      {
        label: 'Takimet',
        path: ROUTE_PATHS.MEETINGS,
        icon: IconCalendarEvent,
      },
      { label: 'Në pritje', path: ROUTE_PATHS.WAITING, icon: IconClock },
      {
        label: 'Raporti javor',
        path: ROUTE_PATHS.REPORT,
        icon: IconReportAnalytics,
      },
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
    ],
  },
];

/** The menu item for a path, e.g. to title the coming-soon page. */
export const navItemByPath = (path: string) =>
  NAV_SECTIONS.flatMap((s) => s.items).find((item) => item.path === path);
