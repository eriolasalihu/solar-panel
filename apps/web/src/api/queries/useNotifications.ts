import { useQuery } from '@tanstack/react-query';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/api/services';
import { NOTIFICATIONS_POLL_MS } from '@/config';
import { useAuthStore } from '@/stores';
import { useApiMutation } from './useApiMutation';

const AFFECTED = [['notifications']] as const;

/**
 * The header bell: polled, and refreshed when the tab gets focus again.
 * Idle while logged out (possible with VITE_AUTH_ENABLED off).
 */
export function useNotifications() {
  const loggedIn = useAuthStore((s) => s.token !== null);
  return useQuery({
    queryKey: ['notifications'],
    queryFn: getNotifications,
    enabled: loggedIn,
    refetchInterval: NOTIFICATIONS_POLL_MS,
    refetchOnWindowFocus: true,
  });
}

// Reading needs no toast; a failure still shows one.
export const useMarkNotificationRead = () =>
  useApiMutation({ mutationFn: markNotificationRead, invalidate: AFFECTED });

export const useMarkAllNotificationsRead = () =>
  useApiMutation({
    mutationFn: markAllNotificationsRead,
    invalidate: AFFECTED,
  });
