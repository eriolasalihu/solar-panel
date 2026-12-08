import { useApiMutation } from '@/api/queries/useApiMutation';

// Everything of the profile lives under ['employee-profile', ...]; a write
// refreshes it all, and Struktura's lists (names, roles, the panel).
export const k = (...parts: unknown[]) =>
  ['employee-profile', ...parts] as const;

export const AFFECTED = [['employee-profile'], ['company']] as const;

// Profile writes are logged in the profile's own history, and the private
// tables are left out of "Zhbëj" (discovery, agreed 8 Dec), so no undo in
// the toasts.
export const useWrite = <V>(fn: (v: V) => Promise<unknown>, message: string) =>
  useApiMutation({
    mutationFn: fn,
    invalidate: AFFECTED,
    successMessage: message,
    offerUndo: false,
  });
