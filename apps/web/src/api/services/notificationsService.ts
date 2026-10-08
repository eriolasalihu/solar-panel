import { apiClient } from '@/api/client';
import type { INotification, INotificationList } from '@/interfaces';

export async function getNotifications(): Promise<INotificationList> {
  const { data } = await apiClient.get<INotificationList>('/notifications');
  return data;
}

export async function markNotificationRead(id: number): Promise<INotification> {
  const { data } = await apiClient.post<INotification>(
    `/notifications/${id}/read`,
  );
  return data;
}

export async function markAllNotificationsRead(): Promise<{
  updated: number;
}> {
  const { data } = await apiClient.post<{ updated: number }>(
    '/notifications/read-all',
  );
  return data;
}
