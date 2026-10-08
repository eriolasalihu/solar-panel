import { apiClient } from '@/api/client';

/** nestjs-api's root route; any 2xx means the backend is up. */
export async function pingApi(): Promise<true> {
  await apiClient.get('/');
  return true;
}
