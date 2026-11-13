import { apiClient } from '@/api/client';
import type {
  CreateUserPayload,
  IAppUser,
  UpdateUserPayload,
} from '@/interfaces';

// "Përdoruesit" (admins only). Passwords: resetUserPassword (authService);
// field reporters: reportersService.

export async function getUsers(): Promise<IAppUser[]> {
  const { data } = await apiClient.get<IAppUser[]>('/users');
  return data;
}

export async function createUser(
  payload: CreateUserPayload,
): Promise<IAppUser> {
  const { data } = await apiClient.post<IAppUser>('/users', payload);
  return data;
}

export async function updateUser(
  id: number,
  payload: UpdateUserPayload,
): Promise<IAppUser> {
  const { data } = await apiClient.patch<IAppUser>(`/users/${id}`, payload);
  return data;
}
