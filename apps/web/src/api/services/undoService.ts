import { apiClient } from '@/api/client';
import type { IUndoAction, IUndoResult } from '@/interfaces';

/** The current user's latest actions, newest first (undone ones included). */
export async function getUndoActions(): Promise<IUndoAction[]> {
  const { data } = await apiClient.get<IUndoAction[]>('/undo');
  return data;
}

/** Undoes one action, all or nothing; 409 with the reason when it can't. */
export async function undoAction(id: number): Promise<IUndoResult> {
  const { data } = await apiClient.post<IUndoResult>(`/undo/${id}`);
  return data;
}
