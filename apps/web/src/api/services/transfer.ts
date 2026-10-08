import type { AxiosProgressEvent } from 'axios';
import { apiClient } from '@/api/client';
import type { IDownloadedFile, UploadProgress } from '@/interfaces';

// Uploads with progress and downloads with the login header, shared by
// every service that sends or fetches files.

/** Axios' upload events as a 0–100 percentage. */
export const toPercent =
  (onProgress?: UploadProgress) => (event: AxiosProgressEvent) => {
    if (onProgress && event.total) {
      onProgress(Math.round((event.loaded / event.total) * 100));
    }
  };

/** Fetches a file as a blob, named as the server's Content-Disposition says. */
export async function getFile(
  path: string,
  fallbackName: string,
  params?: Record<string, string>,
): Promise<IDownloadedFile> {
  const response = await apiClient.get<Blob>(path, {
    params,
    responseType: 'blob',
  });
  const disposition = String(response.headers['content-disposition'] ?? '');
  return {
    blob: response.data,
    fileName: /filename="([^"]+)"/.exec(disposition)?.[1] ?? fallbackName,
  };
}
