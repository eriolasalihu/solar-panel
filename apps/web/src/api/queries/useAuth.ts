import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { login, register } from '@/api/services';
import { ROUTE_PATHS } from '@/routes/paths';
import { useAuthStore } from '@/stores';

/** @param redirectTo where to go after logging in (the page that sent you to /login). */
export function useLogin(redirectTo: string = ROUTE_PATHS.DASHBOARD) {
  const setSession = useAuthStore((s) => s.setSession);
  const navigate = useNavigate();
  return useMutation({
    mutationFn: login,
    onSuccess: (session) => {
      setSession(session);
      void navigate(redirectTo, { replace: true });
    },
  });
}

export function useRegister() {
  const setSession = useAuthStore((s) => s.setSession);
  const navigate = useNavigate();
  return useMutation({
    mutationFn: register,
    onSuccess: (session) => {
      setSession(session);
      void navigate(ROUTE_PATHS.DASHBOARD, { replace: true });
    },
  });
}
