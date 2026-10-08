import { apiClient } from '@/api/client';
import type {
  ConvertLeadPayload,
  ConvertLeadResult,
  ILead,
  LeadPayload,
} from '@/interfaces';

export async function getLeads(): Promise<ILead[]> {
  const { data } = await apiClient.get<ILead[]>('/leads');
  return data;
}

export async function createLead(payload: LeadPayload): Promise<ILead> {
  const { data } = await apiClient.post<ILead>('/leads', payload);
  return data;
}

export async function updateLead(
  id: number,
  payload: Partial<LeadPayload>,
): Promise<ILead> {
  const { data } = await apiClient.patch<ILead>(`/leads/${id}`, payload);
  return data;
}

export async function deleteLead(id: number): Promise<void> {
  await apiClient.delete(`/leads/${id}`);
}

export async function convertLead(
  id: number,
  payload: ConvertLeadPayload,
): Promise<ConvertLeadResult> {
  const { data } = await apiClient.post<ConvertLeadResult>(
    `/leads/${id}/convert`,
    payload,
  );
  return data;
}
