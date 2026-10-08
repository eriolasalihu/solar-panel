import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ENV_VARIABLES } from '@/config';
import { UserKind } from '@/interfaces';
import { useAuthStore } from '@/stores';
import { ROUTE_PATHS } from './paths';

/** A contractor's login (phone + PIN): he only ever sees /terren. */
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
    return <Navigate to={ROUTE_PATHS.TERREN} replace />;
  }
  return children;
};

/** Login/register: no point showing them to someone already logged in. */
export const GuestOnly = ({ children }: { children: ReactNode }) => {
  const token = useAuthStore((s) => s.token);
  const fieldWorker = useIsFieldWorker();
  if (token) {
    return (
      <Navigate
        to={fieldWorker ? ROUTE_PATHS.TERREN : ROUTE_PATHS.DASHBOARD}
        replace
      />
    );
  }
  return children;
};

/**
 * The field worker app (/terren): logged-out → the PIN login; staff →
 * their own field hub in Inxhinieri.
 */
export const RequireFieldWorker = ({ children }: { children: ReactNode }) => {
  const token = useAuthStore((s) => s.token);
  const fieldWorker = useIsFieldWorker();
  if (!token) return <Navigate to={ROUTE_PATHS.TERREN_LOGIN} replace />;
  if (!fieldWorker) return <Navigate to={ROUTE_PATHS.ENGINEER_FIELD} replace />;
  return children;
};

/** The PIN login: whoever is already logged in goes to his own home. */
export const FieldGuestOnly = ({ children }: { children: ReactNode }) => {
  const token = useAuthStore((s) => s.token);
  const fieldWorker = useIsFieldWorker();
  if (token) {
    return (
      <Navigate
        to={fieldWorker ? ROUTE_PATHS.TERREN : ROUTE_PATHS.ENGINEER_FIELD}
        replace
      />
    );
  }
  return children;
};
