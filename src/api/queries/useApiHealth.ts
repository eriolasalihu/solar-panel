import { useQuery } from '@tanstack/react-query';
import { pingApi } from '@/api/services';

// Polled so the header's status pill notices when the backend stops or restarts.
export function useApiHealth() {
  return useQuery({
    queryKey: ['api-health'],
    queryFn: pingApi,
    refetchInterval: 15_000,
    retry: false,
  });
}
