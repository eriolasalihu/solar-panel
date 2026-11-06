import { useMemo, useState } from 'react';
import type { PaginationState } from '@/interfaces';

/**
 * Splits a (filtered) list into pages for DpPagination. The page is
 * clamped, so narrowing the list never leaves an empty page. A new
 * `resetKey` (the filters, the search) goes back to page 1; a refresh of
 * the same list keeps the page.
 */
export function usePagination<T>(
  items: T[],
  initialSize = 10,
  resetKey?: string,
): PaginationState<T> {
  const [page, setPage] = useState(1);
  const [pageSize, setSize] = useState(initialSize);
  const [seenKey, setSeenKey] = useState(resetKey);
  if (resetKey !== seenKey) {
    setSeenKey(resetKey);
    setPage(1);
  }

  const total = items.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pages);
  const start = (current - 1) * pageSize;
  const pageItems = useMemo(
    () => items.slice(start, start + pageSize),
    [items, start, pageSize],
  );

  return {
    page: current,
    pages,
    pageSize,
    total,
    from: total === 0 ? 0 : start + 1,
    to: Math.min(start + pageSize, total),
    pageItems,
    setPage,
    setPageSize: (size) => {
      setSize(size);
      setPage(1);
    },
  };
}
