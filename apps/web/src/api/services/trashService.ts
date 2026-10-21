import { apiClient } from '@/api/client';
import type { ITrashItem, ITrashRestoreResult } from '@/interfaces';

/** Deletions of the last 30 days, newest first (restored ones included). */
export async function getTrashItems(): Promise<ITrashItem[]> {
  const { data } = await apiClient.get<ITrashItem[]>('/trash');
  return data;
}

/** Puts one deletion back, all or nothing; 409 with the reason when it can't. */
export async function restoreTrashItem(
  id: number,
): Promise<ITrashRestoreResult> {
  const { data } = await apiClient.post<ITrashRestoreResult>(
    `/trash/${id}/restore`,
  );
  return data;
}
