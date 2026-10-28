import type { ComponentType } from 'react';
import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom';
import { PageLoader } from '@/components/common';
import { COMING_SOON_PATHS } from '@/config';
import AdminLayout from '@/layouts/AdminLayout';
import AuthLayout from '@/layouts/AuthLayout';
import ErrorPage from '@/pages/errors/ErrorPage';
import {
  FieldGuestOnly,
  GuestOnly,
  LogisticsGuard,
  RequireAdmin,
  RequireAuth,
  RequireFieldWorker,
} from './guards';
import { ROUTE_PATHS } from './paths';
import ToProject from './ToProject';

// Each page is its own chunk, downloaded the first time it is opened, so
// the initial load only carries the layout and the page you land on.
const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({
  Component: (await load()).default,
});

const comingSoon = page(() => import('@/pages/coming-soon/ComingSoonPage'));

/** A page that may be held back (see COMING_SOON_PATHS). */
const released = (
  path: string,
  load: () => Promise<{ default: ComponentType }>,
) => ({ path, lazy: COMING_SOON_PATHS.has(path) ? comingSoon : page(load) });

export const router = createBrowserRouter([
  // The contractor's app (/terren): its own PIN login and its own shell,
  // never the admin one. Staff who open it go to Terreni.
  {
    path: ROUTE_PATHS.TERREN_LOGIN,
    errorElement: <ErrorPage />,
    HydrateFallback: PageLoader,
    element: (
      <FieldGuestOnly>
        <Outlet />
      </FieldGuestOnly>
    ),
    children: [
      {
        index: true,
        lazy: page(() => import('@/pages/field-worker/FieldLoginPage')),
      },
    ],
  },
  {
    path: ROUTE_PATHS.TERREN,
    errorElement: <ErrorPage />,
    HydrateFallback: PageLoader,
    element: (
      <RequireFieldWorker>
        <Outlet />
      </RequireFieldWorker>
    ),
    children: [
      {
        lazy: page(() => import('@/layouts/FieldWorkerLayout')),
        children: [
          {
            index: true,
            lazy: page(() => import('@/pages/field-worker/FieldHomePage')),
          },
          {
            path: ROUTE_PATHS.TERREN_REPORT,
            lazy: page(() => import('@/pages/field-worker/FieldReportPage')),
          },
          {
            path: ROUTE_PATHS.TERREN_REPORTS,
            lazy: page(() => import('@/pages/field-worker/FieldReportsPage')),
          },
          {
            path: '*',
            element: <Navigate to={ROUTE_PATHS.TERREN} replace />,
          },
        ],
      },
    ],
  },
  {
    errorElement: <ErrorPage />,
    HydrateFallback: PageLoader,
    element: (
      <GuestOnly>
        <AuthLayout />
      </GuestOnly>
    ),
    children: [
      {
        path: ROUTE_PATHS.LOGIN,
        lazy: page(() => import('@/pages/auth/LoginPage')),
      },
    ],
  },
  {
    path: ROUTE_PATHS.DASHBOARD,
    errorElement: <ErrorPage />,
    HydrateFallback: PageLoader,
    element: (
      // The stock manager only opens his own pages (LogisticsGuard).
      <RequireAuth>
        <LogisticsGuard>
          <AdminLayout />
        </LogisticsGuard>
      </RequireAuth>
    ),
    children: [
      // "Pasqyra", the first page: the company's numbers.
      {
        index: true,
        lazy: page(() => import('@/pages/statistics/StatisticsPage')),
      },
      {
        path: ROUTE_PATHS.TODAY,
        lazy: page(() => import('@/pages/today/TodayPage')),
      },
      {
        path: '/statistics',
        element: <Navigate to={ROUTE_PATHS.DASHBOARD} replace />,
      },
      {
        path: ROUTE_PATHS.PROJECTS,
        lazy: page(() => import('@/pages/projects/ProjectsPage')),
      },
      {
        path: ROUTE_PATHS.PROJECT,
        lazy: page(() => import('@/pages/projects/ProjectPage')),
      },
      {
        // Kalkulo, Terreni and Shënime, the engineer's own tools, keep
        // their addresses. Inxhinieri's copies of Today, Projects and
        // Stock are gone: their old links open the shared pages.
        path: ROUTE_PATHS.ENGINEER,
        lazy: page(() => import('@/layouts/EngineerLayout')),
        children: [
          {
            index: true,
            element: <Navigate to={ROUTE_PATHS.DASHBOARD} replace />,
          },
          {
            path: ROUTE_PATHS.ENGINEER_PROJECTS,
            element: <Navigate to={ROUTE_PATHS.PROJECTS} replace />,
          },
          { path: ROUTE_PATHS.ENGINEER_PROJECT, element: <ToProject /> },
          {
            path: ROUTE_PATHS.ENGINEER_CALC,
            lazy: page(() => import('@/pages/engineer/EngineerCalcPage')),
          },
          {
            path: ROUTE_PATHS.ENGINEER_STOCK,
            element: <Navigate to={ROUTE_PATHS.STOCK} replace />,
          },
          {
            path: ROUTE_PATHS.ENGINEER_FIELD,
            lazy: page(() => import('@/pages/engineer/EngineerFieldHubPage')),
          },
          {
            path: ROUTE_PATHS.ENGINEER_FIELD_QUICK,
            lazy: page(() => import('@/pages/engineer/EngineerFieldPage')),
          },
          {
            path: ROUTE_PATHS.ENGINEER_FIELD_WORKERS,
            lazy: page(
              () => import('@/pages/engineer/EngineerFieldWorkersPage'),
            ),
          },
          {
            path: ROUTE_PATHS.ENGINEER_FIELD_PROJECT,
            lazy: page(
              () => import('@/pages/engineer/EngineerFieldProjectPage'),
            ),
          },
          {
            path: ROUTE_PATHS.ENGINEER_NOTES,
            lazy: page(() => import('@/pages/engineer/EngineerNotesPage')),
          },
        ],
      },
      released(
        ROUTE_PATHS.FINANCE,
        () => import('@/pages/finance/FinancePage'),
      ),
      {
        // "Fazat e Projektit" became "Terreni".
        path: ROUTE_PATHS.PROCESS,
        element: <Navigate to={ROUTE_PATHS.ENGINEER_FIELD} replace />,
      },
      released(
        ROUTE_PATHS.MEETINGS,
        () => import('@/pages/meetings/MeetingsPage'),
      ),
      released(
        ROUTE_PATHS.REPORT,
        () => import('@/pages/weekly-report/WeeklyReportPage'),
      ),
      {
        path: ROUTE_PATHS.COMPANY,
        lazy: page(() => import('@/pages/company/CompanyStructurePage')),
      },
      released(ROUTE_PATHS.LEADS, () => import('@/pages/leads/LeadsPage')),
      {
        path: ROUTE_PATHS.STOCK,
        lazy: page(() => import('@/pages/stock/StockPage')),
      },
      {
        path: ROUTE_PATHS.STOCK_PRODUCT,
        lazy: page(() => import('@/pages/stock/StockProductPage')),
      },
      released(
        ROUTE_PATHS.PARTNERS,
        () => import('@/pages/partners/PartnersPage'),
      ),
      released(
        ROUTE_PATHS.SUPPLIERS,
        () => import('@/pages/suppliers/SuppliersPage'),
      ),
      {
        path: ROUTE_PATHS.PROFILE,
        lazy: page(() => import('@/pages/profile/ProfilePage')),
      },
      {
        // "Përdoruesit": admins add the team's logins and give their
        // roles; there is no public sign-up.
        path: ROUTE_PATHS.USERS,
        element: (
          <RequireAdmin>
            <Outlet />
          </RequireAdmin>
        ),
        children: [
          {
            index: true,
            lazy: page(() => import('@/pages/users/UsersPage')),
          },
        ],
      },
      {
        // The old "Shto një llogari" address.
        path: ROUTE_PATHS.REGISTER,
        element: <Navigate to={ROUTE_PATHS.USERS} replace />,
      },
      {
        path: ROUTE_PATHS.SEARCH,
        lazy: page(() => import('@/pages/search/SearchPage')),
      },
      {
        path: ROUTE_PATHS.TRASH,
        lazy: page(() => import('@/pages/trash/TrashPage')),
      },
      // Old addresses: the deals board (now the projects workspace), and
      // the products list that became the stock workspace.
      {
        path: '/deals',
        element: <Navigate to={ROUTE_PATHS.PROJECTS} replace />,
      },
      {
        path: '/pipeline',
        element: <Navigate to={ROUTE_PATHS.PROJECTS} replace />,
      },
      {
        path: '/products',
        element: <Navigate to={ROUTE_PATHS.STOCK} replace />,
      },
      { path: '*', lazy: page(() => import('@/pages/errors/NotFoundPage')) },
    ],
  },
]);
