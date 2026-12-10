import type { ComponentType } from 'react';
import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom';
import { PageLoader } from '@/components/common';
import { COMING_SOON_PATHS } from '@/config';
import { EMPLOYEE_PROFILE_PATHS } from '@/features/employee-profile/routes';
import { FAZAT_PATHS } from '@/features/fazat/routes';
import { OFERTAT_PATHS } from '@/features/ofertat/routes';
import { TRANSPORTI_PATHS } from '@/features/transporti/routes';
import { TERRENI_PATHS } from '@/features/terreni/routes';
import AdminLayout from '@/layouts/AdminLayout';
import AuthLayout from '@/layouts/AuthLayout';
import ErrorPage from '@/pages/errors/ErrorPage';
import {
  FieldGuestOnly,
  GuestOnly,
  LogisticsGuard,
  RequireAdmin,
  RequireFinance,
  RequireAuth,
  RequireFieldWorker,
} from './guards';
import { ROUTE_PATHS } from './paths';
import ToProject from './ToProject';
import ToTerreniProject from './ToTerreniProject';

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

const employeeProfile = page(
  () => import('@/features/employee-profile/pages/EmployeeProfilePage'),
);
const ofertatList = page(
  () => import('@/features/ofertat/pages/OfertatListPage'),
);
const ofertatLimits = page(
  () => import('@/features/ofertat/pages/KufijtePage'),
);
const ofertatNew = page(() => import('@/features/ofertat/pages/NewOfferPage'));
const ofertatOffer = page(() => import('@/features/ofertat/pages/OfferPage'));
const ofertatChecks = page(
  () => import('@/features/ofertat/pages/OfferChecksPage'),
);
const ofertatDecision = page(
  () => import('@/features/ofertat/pages/DecisionPage'),
);
const ofertatReport = page(
  () => import('@/features/ofertat/pages/OfertatReportPage'),
);
const transportiLoad = page(
  () => import('@/features/transporti/pages/LoadPage'),
);
const transportiPlan = page(
  () => import('@/features/transporti/pages/PlanPage'),
);
const fazatPlan = page(() => import('@/features/fazat/pages/PlanPage'));
const transportiRequest = page(
  () => import('@/features/transporti/pages/RequestPage'),
);
const transportiReturn = page(
  () => import('@/features/transporti/pages/ReturnPage'),
);
const transportiTrip = page(
  () => import('@/features/transporti/pages/TripPage'),
);
const transportiDocument = page(
  () => import('@/features/transporti/pages/TripDocumentPage'),
);
const transportiReceive = page(
  () => import('@/features/transporti/pages/ReceivePage'),
);
const terreniList = page(
  () => import('@/features/terreni/pages/TerreniListPage'),
);
const terreniProject = page(
  () => import('@/features/terreni/pages/TerreniProjectPage'),
);

export const router = createBrowserRouter([
  // The reporter's app (/raportuesi): its own PIN login and its own shell,
  // never the admin one. Staff who open it go to Terreni.
  {
    path: ROUTE_PATHS.REPORTER_LOGIN,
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
        lazy: page(() => import('@/features/terreni/pages/ReporterLoginPage')),
      },
    ],
  },
  {
    path: ROUTE_PATHS.REPORTER,
    errorElement: <ErrorPage />,
    HydrateFallback: PageLoader,
    element: (
      <RequireFieldWorker>
        <Outlet />
      </RequireFieldWorker>
    ),
    children: [
      {
        lazy: page(() => import('@/features/terreni/pages/ReporterLayout')),
        children: [
          {
            index: true,
            lazy: page(
              () => import('@/features/terreni/pages/ReporterHomePage'),
            ),
          },
          // Transporti: the field reporter receives for the own site.
          {
            path: TRANSPORTI_PATHS.FIELD_RECEIVE,
            lazy: transportiReceive,
          },
          {
            path: TRANSPORTI_PATHS.FIELD_RETURN,
            lazy: page(() => import('@/features/transporti/pages/ReturnPage')),
          },
          {
            path: TERRENI_PATHS.REPORTER_REPORT,
            lazy: page(
              () => import('@/features/terreni/pages/ReporterReportPage'),
            ),
          },
          {
            path: '*',
            element: <Navigate to={ROUTE_PATHS.REPORTER} replace />,
          },
        ],
      },
    ],
  },
  // The old contractor app's addresses.
  {
    path: '/terren/hyr',
    element: <Navigate to={ROUTE_PATHS.REPORTER_LOGIN} replace />,
  },
  {
    path: '/terren/*',
    element: <Navigate to={ROUTE_PATHS.REPORTER} replace />,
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
      // Terreni: the list (with the review panel over it), one project
      // (with the phase, the report sheet over it). SPEC §7.1 URLs.
      { path: TERRENI_PATHS.LIST, lazy: terreniList },
      { path: TERRENI_PATHS.REVIEW, lazy: terreniList },
      { path: TERRENI_PATHS.ARCHIVE_REPORT, lazy: terreniList },
      { path: TERRENI_PATHS.PROJECT, lazy: terreniProject },
      { path: TERRENI_PATHS.PHASE, lazy: terreniProject },
      { path: TERRENI_PATHS.REPORT, lazy: terreniProject },
      // Transporti (behind TRANSPORTI_V1): the two phone screens.
      { path: TRANSPORTI_PATHS.LOAD, lazy: transportiLoad },
      { path: TRANSPORTI_PATHS.RECEIVE, lazy: transportiReceive },
      { path: TRANSPORTI_PATHS.TRIP, lazy: transportiTrip },
      { path: TRANSPORTI_PATHS.DOCUMENT, lazy: transportiDocument },
      { path: TRANSPORTI_PATHS.PLAN, lazy: transportiPlan },
      { path: TRANSPORTI_PATHS.REQUEST, lazy: transportiRequest },
      // Fazat dhe përgjegjësit: «Projekt i ri», step 2 (and «Ndrysho planin»).
      { path: FAZAT_PATHS.PLAN, lazy: fazatPlan },
      { path: TRANSPORTI_PATHS.RETURN, lazy: transportiReturn },
      // Ofertat (behind OFERTAT_V1; off, every page goes back to Kalkulo).
      { path: OFERTAT_PATHS.LIST, lazy: ofertatList },
      { path: OFERTAT_PATHS.LIMITS, lazy: ofertatLimits },
      { path: OFERTAT_PATHS.LIMITS_TECHNICAL, lazy: ofertatLimits },
      { path: OFERTAT_PATHS.RECIPES, lazy: ofertatLimits },
      { path: OFERTAT_PATHS.CATALOG, lazy: ofertatLimits },
      { path: OFERTAT_PATHS.REPORT, lazy: ofertatReport },
      { path: OFERTAT_PATHS.NEW, lazy: ofertatNew },
      { path: OFERTAT_PATHS.OFFER, lazy: ofertatOffer },
      { path: OFERTAT_PATHS.CHECKS, lazy: ofertatChecks },
      { path: OFERTAT_PATHS.DECISION, lazy: ofertatDecision },
      {
        path: OFERTAT_PATHS.KALKULO,
        element: <Navigate to={ROUTE_PATHS.ENGINEER_CALC} replace />,
      },
      {
        // Kalkulo and Shënime, the engineer's own tools, keep their
        // addresses. Inxhinieri's copies of Today, Projects and Stock are
        // gone, and so is its old Terreni: their old links open the
        // shared pages.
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
            // Kalkulo; Ofertat instead while OFERTAT_V1 is on.
            path: ROUTE_PATHS.ENGINEER_CALC,
            lazy: page(() => import('@/features/ofertat/pages/KalkuloGate')),
          },
          {
            path: ROUTE_PATHS.ENGINEER_STOCK,
            element: <Navigate to={ROUTE_PATHS.STOCK} replace />,
          },
          {
            path: '/engineer/field',
            element: <Navigate to={ROUTE_PATHS.TERRENI} replace />,
          },
          {
            path: '/engineer/field/workers',
            element: <Navigate to={ROUTE_PATHS.USERS} replace />,
          },
          {
            path: '/engineer/field/raport',
            element: <Navigate to={ROUTE_PATHS.TERRENI} replace />,
          },
          { path: '/engineer/field/:projectId', element: <ToTerreniProject /> },
          {
            path: ROUTE_PATHS.ENGINEER_NOTES,
            lazy: page(() => import('@/pages/engineer/EngineerNotesPage')),
          },
        ],
      },
      {
        // "Financa": Financa and the admins only (the API checks the same).
        path: ROUTE_PATHS.FINANCE,
        element: (
          <RequireFinance>
            <Outlet />
          </RequireFinance>
        ),
        children: [
          {
            index: true,
            lazy: page(() => import('@/features/finance/pages/FinanceV2Page')),
          },
          {
            // Financa v2 detail pages: the Financa title and tab bars stay
            // on top (FinanceDetailLayout).
            lazy: page(
              () => import('@/features/finance/pages/FinanceDetailLayout'),
            ),
            children: [
              {
                // Financa v2: one contract (sends back to /finance while the
                // flag is off).
                path: 'kontratat/:id',
                lazy: page(
                  () => import('@/features/finance/pages/ContractDetailPage'),
                ),
              },
              {
                path: 'faturat-e-marra/:id',
                lazy: page(
                  () => import('@/features/finance/pages/BillDetailPage'),
                ),
              },
              {
                path: 'kredia/:id',
                lazy: page(() => import('@/features/finance/pages/LoanPage')),
              },
              {
                path: 'furnitoret/:id',
                lazy: page(
                  () => import('@/features/finance/pages/SupplierCardPage'),
                ),
              },
            ],
          },
        ],
      },
      {
        // "Fazat e Projektit" became "Terreni".
        path: ROUTE_PATHS.PROCESS,
        element: <Navigate to={ROUTE_PATHS.TERRENI} replace />,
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
      // Profili i punonjësit; sends back to Struktura while the flag is off.
      { path: EMPLOYEE_PROFILE_PATHS.PROFILE, lazy: employeeProfile },
      { path: EMPLOYEE_PROFILE_PATHS.TAB, lazy: employeeProfile },
      released(ROUTE_PATHS.LEADS, () => import('@/pages/leads/LeadsPage')),
      {
        path: ROUTE_PATHS.STOCK,
        lazy: page(() => import('@/pages/stock/StockPage')),
      },
      {
        path: ROUTE_PATHS.STOCK_PRODUCT,
        lazy: page(() => import('@/pages/stock/StockProductPage')),
      },
      {
        path: ROUTE_PATHS.STOCK_CUSTOMS_REQUEST,
        lazy: page(() => import('@/pages/stock/CustomsRequestPage')),
      },
      {
        path: ROUTE_PATHS.STOCK_CUSTOMS_RELEASE,
        lazy: page(() => import('@/pages/stock/CustomsReleasePage')),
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
