import axios from 'axios';
import { ENV_VARIABLES } from '@/config';
import { useAuthStore } from '@/stores';

// No default Content-Type: axios sends objects as JSON by itself, and a
// FormData body (photo and document uploads) needs the browser to set
// multipart/form-data with its boundary. A JSON default would make axios
// turn the FormData into JSON.
export const apiClient = axios.create({
  baseURL: ENV_VARIABLES.API_BASE_URL,
});

apiClient.interceptors.request.use((config) => {
  const { token } = useAuthStore.getState();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    // An expired or revoked token: drop the session so the guard sends the
    // user back to /login. A 401 from login/register/pin-login is just wrong
    // credentials and must not clear anything.
    const url = axios.isAxiosError(error) ? error.config?.url : undefined;
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      url !== '/auth/login' &&
      url !== '/auth/pin-login' &&
      url !== '/auth/register'
    ) {
      useAuthStore.getState().clearSession();
    }
    return Promise.reject(
      error instanceof Error ? error : new Error(String(error)),
    );
  },
);
