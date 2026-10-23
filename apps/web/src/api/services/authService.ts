import { apiClient } from '@/api/client';
import type {
  AuthResponse,
  ChangePasswordPayload,
  IAuthUser,
  LoginPayload,
  RegisterPayload,
  UpdateProfilePayload,
} from '@/interfaces';

export async function login(payload: LoginPayload): Promise<AuthResponse> {
  const { data } = await apiClient.post<AuthResponse>('/auth/login', payload);
  return data;
}

/** Admins only: creates another person's login, returns that user. */
export async function register(payload: RegisterPayload): Promise<IAuthUser> {
  const { data } = await apiClient.post<IAuthUser>('/auth/register', payload);
  return data;
}

export async function getMe(): Promise<IAuthUser> {
  const { data } = await apiClient.get<IAuthUser>('/auth/me');
  return data;
}

export async function updateProfile(
  payload: UpdateProfilePayload,
): Promise<IAuthUser> {
  const { data } = await apiClient.patch<IAuthUser>('/auth/me', payload);
  return data;
}

export async function changePassword(
  payload: ChangePasswordPayload,
): Promise<void> {
  await apiClient.patch('/auth/me/password', payload);
}

/** Admins only: a new password for someone else (who forgot theirs). */
export async function resetUserPassword(
  id: number,
  newPassword: string,
): Promise<void> {
  await apiClient.patch(`/auth/users/${id}/password`, { newPassword });
}
