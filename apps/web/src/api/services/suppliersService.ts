import { apiClient } from '@/api/client';
import type { ISupplier, SupplierPayload } from '@/interfaces';

export async function getSuppliers(): Promise<ISupplier[]> {
  const { data } = await apiClient.get<ISupplier[]>('/suppliers');
  return data;
}

export async function createSupplier(
  payload: SupplierPayload,
): Promise<ISupplier> {
  const { data } = await apiClient.post<ISupplier>('/suppliers', payload);
  return data;
}

export async function updateSupplier(
  id: number,
  payload: Partial<SupplierPayload>,
): Promise<ISupplier> {
  const { data } = await apiClient.patch<ISupplier>(
    `/suppliers/${id}`,
    payload,
  );
  return data;
}

export async function deleteSupplier(id: number): Promise<void> {
  await apiClient.delete(`/suppliers/${id}`);
}
