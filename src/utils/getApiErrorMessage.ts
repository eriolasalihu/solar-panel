import { isAxiosError } from 'axios';
import type { ApiErrorResponse } from '@/interfaces';

// Turns a failed request into something readable for a toast.
export const getApiErrorMessage = (error: unknown): string => {
  if (isAxiosError<ApiErrorResponse>(error)) {
    const message = error.response?.data?.message;
    if (Array.isArray(message)) return message.join(', ');
    if (message) return message;
  }
  return error instanceof Error ? error.message : 'Something went wrong';
};
