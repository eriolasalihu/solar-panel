import type { ReactNode } from 'react';

export interface TableHeader<T> {
  key: keyof T | string;
  label: string;
  render?: (row: T) => ReactNode;
  className?: string;
}

/** Nest's default error body (ValidationPipe sends `message` as a list). */
export interface ApiErrorResponse {
  statusCode: number;
  message: string | string[];
  error?: string;
}

export interface PersonRef {
  id: number;
  fullName: string;
}

/** A form modal: open empty to add, or with the item to edit. */
export interface FormModalState {
  opened: boolean;
}

/** A FilterPills value: 'ALL' or one category of the list. */
export type ListFilter<C extends string> = 'ALL' | C;

/** A file fetched with the login header (a PDF…), named by the server. */
export interface IDownloadedFile {
  blob: Blob;
  /** From Content-Disposition, e.g. "oferta-klienti-c-12.pdf". */
  fileName: string;
}

/** One page of a list shown client-side (usePagination → DpPagination). */
export interface PaginationState<T> {
  page: number;
  pages: number;
  pageSize: number;
  total: number;
  /** 1-based position of the first and last item shown. */
  from: number;
  to: number;
  pageItems: T[];
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
}
