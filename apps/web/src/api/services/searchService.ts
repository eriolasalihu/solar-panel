import { apiClient } from '@/api/client';
import type {
  SearchModule,
  SearchModuleResults,
  SearchPreview,
} from '@/interfaces';

export async function getSearchPreview(
  q: string,
  limit = 5,
): Promise<SearchPreview> {
  const { data } = await apiClient.get<SearchPreview>('/search', {
    params: { q, limit },
  });
  return data;
}

export async function getSearchModule(
  module: SearchModule,
  q: string,
  page: number,
  pageSize: number,
): Promise<SearchModuleResults> {
  const { data } = await apiClient.get<SearchModuleResults>(
    `/search/${module}`,
    { params: { q, page, pageSize } },
  );
  return data;
}
