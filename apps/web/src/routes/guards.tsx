import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ENV_VARIABLES, isFinancePath, isLogisticsPath } from '@/config';
import { useIsLogistics, useRoles } from '@/hooks';
import { UserKind } from '@/interfaces';
import { useAuthStore } from '@/stores';
import { ROUTE_PATHS } from './paths';

/** A contractor's login (phone + PIN): he only ever sees /raportuesi. */
const useIsFieldWorker = () =>
  useAuthStore((s) => s.user?.kind === UserKind.FIELD_WORKER);

/**
 * Admin pages: send logged-out users to /login, then back where they
 * were. A field worker who lands here goes to his own app.
 */
export const RequireAuth = ({ children }: { children: ReactNode }) => {
  const token = useAuthStore((s) => s.token);
  const fieldWorker = useIsFieldWorker();
  const location = useLocation();

  if (ENV_VARIABLES.AUTH_ENABLED && !token) {
    return (
      <Navigate to={ROUTE_PATHS.LOGIN} replace state={{ from: location }} />
    );
  }
  if (token && fieldWorker) {
    return <Navigate to={ROUTE_PATHS.REPORTER} replace />;
  }
  return children;
};

/** Admin-only pages (creating logins): everyone else goes home. */
export const RequireAdmin = ({ children }: { children: ReactNode }) => {
  const { isAdmin } = useRoles();
  if (!isAdmin) return <Navigate to={ROUTE_PATHS.DASHBOARD} replace />;
  return children;
};

/** "Financa" (invoices, bills, expenses, salaries): Financa and the admins. */
export const RequireFinance = ({ children }: { children: ReactNode }) => {
  const { hasFinanceAccess } = useRoles();
  if (!hasFinanceAccess) return <Navigate to={ROUTE_PATHS.DASHBOARD} replace />;
  return children;
};

/** Login: no point showing them to someone already logged in. */
export const GuestOnly = ({ children }: { children: ReactNode }) => {
  const token = useAuthStore((s) => s.token);
  const fieldWorker = useIsFieldWorker();
  if (token) {
    return (
      <Navigate
        to={fieldWorker ? ROUTE_PATHS.REPORTER : ROUTE_PATHS.DASHBOARD}
        replace
      />
    );
  }
  return children;
};

/**
 * The reporter app (/raportuesi): logged-out → the PIN login; staff →
 * Terreni.
 */
export const RequireFieldWorker = ({ children }: { children: ReactNode }) => {
  const token = useAuthStore((s) => s.token);
  const fieldWorker = useIsFieldWorker();
  if (!token) return <Navigate to={ROUTE_PATHS.REPORTER_LOGIN} replace />;
  if (!fieldWorker) return <Navigate to={ROUTE_PATHS.TERRENI} replace />;
  return children;
};

/** The PIN login: whoever is already logged in goes to his own home. */
export const FieldGuestOnly = ({ children }: { children: ReactNode }) => {
  const token = useAuthStore((s) => s.token);
  const fieldWorker = useIsFieldWorker();
  if (token) {
    return (
      <Navigate
        to={fieldWorker ? ROUTE_PATHS.REPORTER : ROUTE_PATHS.TERRENI}
        replace
      />
    );
  }
  return children;
};

/**
 * The stock manager's pages: his menu (Sot, Raporti javor, Stoku with its
 * product pages, Profili), one project's page and the search; every other
 * address (an old link, a typed one, "/" itself) opens "Sot". One
 * allow-list (isLogisticsPath) instead of hiding pages one by one, so a
 * new page stays closed to him until it is added there. Everyone else
 * passes through.
 */
export const LogisticsGuard = ({ children }: { children: ReactNode }) => {
  const logistics = useIsLogistics();
  const { isFinanceOnly } = useRoles();
  const { pathname } = useLocation();
  if (logistics && !isLogisticsPath(pathname)) {
    return <Navigate to={ROUTE_PATHS.TODAY} replace />;
  }
  // Financa with no other role: Stoku and Profili only, the same way.
  if (isFinanceOnly && !isFinancePath(pathname)) {
    return <Navigate to={ROUTE_PATHS.STOCK} replace />;
  }
  return children;
};
