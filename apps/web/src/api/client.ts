import axios from 'axios';
import { ENV_VARIABLES } from '@/config';
import { useAuthStore, useUndoStore } from '@/stores';
import { currentUndoCapture, noteUnattributedUndoId } from './undoCapture';

// No default Content-Type: axios sends objects as JSON by itself, and a
// FormData body (photo and document uploads) needs the browser to set
// multipart/form-data with its boundary. A JSON default would make axios
// turn the FormData into JSON.
export const apiClient = axios.create({
  baseURL: ENV_VARIABLES.API_BASE_URL,
});

// Both request interceptors are `synchronous`: axios then runs them inside
// the apiClient.post(...) call itself, while the calling mutation's undo
// capture is still open (undoCapture.ts). One async interceptor would make
// axios run them all later, and toasts would simply lose their "Zhbëj".
apiClient.interceptors.request.use(
  (config) => {
    const { token } = useAuthStore.getState();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  null,
  { synchronous: true },
);

apiClient.interceptors.request.use(
  (config) => {
    const capture = currentUndoCapture();
    if (capture) config.undoCapture = capture;
    return config;
  },
  null,
  { synchronous: true },
);

// A change the server can undo answers with "X-Undo-Id" (axios lowercases
// header names). The store wakes the header button up; the capture hands
// the id to the mutation that made the request, for its toast.
const readUndoId = (value: unknown): number | null => {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

apiClient.interceptors.response.use(
  (response) => {
    const id = readUndoId(response.headers['x-undo-id']);
    if (id !== null) {
      useUndoStore.getState().setLastUndoId(id);
      const capture = response.config.undoCapture;
      if (capture) capture.ids.push(id);
      else noteUnattributedUndoId();
    }
    return response;
  },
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
