import { useQuery } from '@tanstack/react-query';
import { pingApi } from '@/api/services';

// Polled so the header's status pill notices when the backend stops or
// restarts: once a minute while it answers, every 15 s while it doesn't.
export function useApiHealth() {
  return useQuery({
    queryKey: ['api-health'],
    queryFn: pingApi,
    refetchInterval: (query) =>
      query.state.status === 'error' ? 15_000 : 60_000,
    retry: false,
  });
}
