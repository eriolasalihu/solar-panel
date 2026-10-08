import { apiClient } from '@/api/client';
import type { IContact } from '@/interfaces';

export async function getContacts(): Promise<IContact[]> {
  const { data } = await apiClient.get<IContact[]>('/contacts');
  return data;
}
