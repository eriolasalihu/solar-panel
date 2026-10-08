import axios from 'axios';
import { ENV_VARIABLES } from '@/config';

export const apiClient = axios.create({
  baseURL: ENV_VARIABLES.API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    // Auth/refresh handling belongs here once the backend has it.
    return Promise.reject(
      error instanceof Error ? error : new Error(String(error)),
    );
  },
);
