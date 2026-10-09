import { useMemo, useState } from 'react';
import type { PaginationState } from '@/interfaces';

/**
 * Splits a (filtered) list into pages for DpPagination. The page is
 * clamped, so narrowing the list never leaves an empty page.
 */
export function usePagination<T>(
  items: T[],
  initialSize = 10,
): PaginationState<T> {
  const [page, setPage] = useState(1);
  const [pageSize, setSize] = useState(initialSize);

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
