import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createUser, getMe, getUsers, updateUser } from '@/api/services';
import type { UpdateUserPayload } from '@/interfaces';
import { useAuthStore } from '@/stores';
import { useApiMutation } from './useApiMutation';

const USERS = [['users'], ['company']] as const;

/** "Përdoruesit": the office logins (admins only). */
export const useUsers = () =>
  useQuery({ queryKey: ['users'], queryFn: getUsers });

export const useCreateUser = () =>
  useApiMutation({
    mutationFn: createUser,
    invalidate: USERS,
    successMessage: (user) => `${user.fullName} u shtua`,
  });

/**
 * Role, person, name/email, or (de)activation. When the admin changes
 * their own login, the header and menu follow at once.
 */
export function useUpdateUser() {
  const queryClient = useQueryClient();
  const me = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  return useApiMutation({
    mutationFn: ({ id, ...payload }: { id: number } & UpdateUserPayload) =>
      updateUser(id, payload),
    invalidate: USERS,
    successMessage: (user, { active }) =>
      active === false
        ? `${user.fullName} u çaktivizua`
        : active === true
          ? `${user.fullName} u aktivizua`
          : `${user.fullName} u ndryshua`,
    onSuccess: (user) => {
      if (user.id !== me?.id) return;
      void getMe().then((fresh) => {
        setUser(fresh);
        queryClient.setQueryData(['auth', 'me'], fresh);
      });
    },
  });
}
