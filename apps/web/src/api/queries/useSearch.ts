import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query';
import { getSearchModule, getSearchPreview } from '@/api/services';
import { SEARCH_MIN_CHARS } from '@/config';
import type { SearchModule } from '@/interfaces';

const SEARCH_KEY = ['search'] as const;

/** The header's grouped preview; nothing is asked under 2 characters. */
export const useSearchPreview = (q: string, enabled = true) => {
  const query = q.trim();
  return useQuery({
    queryKey: [...SEARCH_KEY, 'preview', query],
    queryFn:
      enabled && query.length >= SEARCH_MIN_CHARS
        ? () => getSearchPreview(query)
        : skipToken,
    staleTime: 30_000,
    retry: 0,
    placeholderData: keepPreviousData,
  });
};

/** One module, a page at a time (the /kerko page). */
export const useSearchModule = (
  module: SearchModule | null,
  q: string,
  page: number,
  pageSize: number,
) => {
  const query = q.trim();
  return useQuery({
    queryKey: [...SEARCH_KEY, 'module', module, query, page, pageSize],
    queryFn:
      module && query.length >= SEARCH_MIN_CHARS
        ? () => getSearchModule(module, query, page, pageSize)
        : skipToken,
    staleTime: 30_000,
    retry: 0,
    placeholderData: keepPreviousData,
  });
};
