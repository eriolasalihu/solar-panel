import { useQuery } from '@tanstack/react-query';
import { useTerreniMe } from '@/features/terreni/queries';
import { fazatReadsApi } from './api';

// Under ['fazat', 'reads', ...]: every Fazat write refreshes ['fazat'].
const k = (...parts: unknown[]) => ['fazat', 'reads', ...parts] as const;

/** Whether this login reads the plans (the office, not field reporters). */
export const useFazatReadable = () => {
  const t = useTerreniMe();
  return t.capabilities.read && t.access !== 'RAPORTUES';
};

export const useFazatReport = () => {
  const enabled = useFazatReadable();
  return useQuery({
    queryKey: k('report'),
    queryFn: fazatReadsApi.report,
    enabled,
    retry: 1,
  });
};

export const useFazatLoad = () => {
  const enabled = useFazatReadable();
  return useQuery({
    queryKey: k('load'),
    queryFn: fazatReadsApi.load,
    enabled,
    retry: 1,
  });
};

export const useFazatBars = (from: string, to: string) => {
  const enabled = useFazatReadable();
  return useQuery({
    queryKey: k('bars', from, to),
    queryFn: () => fazatReadsApi.bars(from, to),
    enabled: enabled && !!from && !!to,
    retry: 1,
  });
};
