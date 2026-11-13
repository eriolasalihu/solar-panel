import { useMutation, useQuery } from '@tanstack/react-query';
import {
  createReporter,
  getReporters,
  pinLogin,
  updateReporter,
} from '@/api/services';
import type { PinLoginResponse } from '@/interfaces';
import { useAuthStore } from '@/stores';
import { useApiMutation } from './useApiMutation';

// The field reporters' logins on "Përdoruesit", and the phone + PIN login.
// A reporter is a member of one Terreni project, so Terreni refreshes too.
const REPORTERS = [['reporters'], ['terreni']] as const;

export const useReporters = () =>
  useQuery({ queryKey: ['reporters'], queryFn: getReporters });

export const useCreateReporter = () =>
  useApiMutation({
    mutationFn: createReporter,
    invalidate: REPORTERS,
    successMessage: (reporter) => `${reporter.fullName} u shtua.`,
  });

export const useUpdateReporter = () =>
  useApiMutation({
    mutationFn: updateReporter,
    invalidate: REPORTERS,
    successMessage: 'Ndryshimet u ruajtën.',
  });

/** "PIN i ri": a PATCH with only the pin (it also lifts a lockout). */
export const useResetReporterPin = () =>
  useApiMutation({
    mutationFn: ({ id, pin }: { id: number; pin: string }) =>
      updateReporter({ id, pin }),
    invalidate: REPORTERS,
    successMessage: 'PIN-i i ri u ruajt.',
  });

/**
 * Phone + PIN login: saves the session; the guards send the reporter to
 * /raportuesi. Errors keep the server's message (401 wrong PIN, 423
 * locked, 403 inactive) for the screen to show.
 */
export function usePinLogin() {
  const setSession = useAuthStore((s) => s.setSession);
  return useMutation({
    mutationFn: pinLogin,
    onSuccess: (session: PinLoginResponse) => setSession(session),
  });
}
