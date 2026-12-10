import { apiClient } from '@/api/client';
import type { FazatBarsRead, FazatLoadRead, FazatReportRead } from './types';

const data = <T>(p: Promise<{ data: T }>) => p.then((r) => r.data);

export const fazatReadsApi = {
  report: () =>
    data(apiClient.get<FazatReportRead>('/terreni/fazat-reads/report')),
  load: () => data(apiClient.get<FazatLoadRead>('/terreni/fazat-reads/load')),
  bars: (from: string, to: string) =>
    data(
      apiClient.get<FazatBarsRead>('/terreni/fazat-reads/bars', {
        params: { from, to },
      }),
    ),
};
