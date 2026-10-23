import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  changePassword,
  getMe,
  resetUserPassword,
  updateProfile,
} from '@/api/services';
import { useAuthStore } from '@/stores';
import { useApiMutation } from './useApiMutation';

const ME_KEY = ['auth', 'me'];

/** The logged-in user, fresh from the API (the stored copy may be stale). */
export const useMe = ({ enabled = true } = {}) =>
  useQuery({ queryKey: ME_KEY, queryFn: getMe, enabled });

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);
  return useApiMutation({
    mutationFn: updateProfile,
    successMessage: 'Profili u ndryshua',
    onSuccess: (user) => {
      // Keep the header's name/initials in step with the edit.
      setUser(user);
      queryClient.setQueryData(ME_KEY, user);
    },
  });
}

export const useChangePassword = () =>
  useApiMutation({
    mutationFn: changePassword,
    successMessage: 'Fjalëkalimi u ndryshua',
  });

/** Admins only: sets someone else's password (Stoku → Kush çka mund të bëjë). */
export const useResetUserPassword = () =>
  useApiMutation({
    mutationFn: ({
      id,
      newPassword,
    }: {
      id: number;
      newPassword: string;
      fullName: string;
    }) => resetUserPassword(id, newPassword),
    successMessage: (_, { fullName }) => `Fjalëkalimi i ${fullName} u ndryshua`,
  });
