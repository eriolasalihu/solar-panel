import { apiClient } from '@/api/client';
import type { IPartner, PartnerPayload } from '@/interfaces';

export async function getPartners(): Promise<IPartner[]> {
  const { data } = await apiClient.get<IPartner[]>('/partners');
  return data;
}

export async function createPartner(
  payload: PartnerPayload,
): Promise<IPartner> {
  const { data } = await apiClient.post<IPartner>('/partners', payload);
  return data;
}

export async function updatePartner(
  id: number,
  payload: Partial<PartnerPayload>,
): Promise<IPartner> {
  const { data } = await apiClient.patch<IPartner>(`/partners/${id}`, payload);
  return data;
}

export async function deletePartner(id: number): Promise<void> {
  await apiClient.delete(`/partners/${id}`);
}
