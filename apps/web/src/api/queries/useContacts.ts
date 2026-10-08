import { useQuery } from '@tanstack/react-query';
import { getContacts } from '@/api/services';

export function useContacts() {
  return useQuery({ queryKey: ['contacts'], queryFn: getContacts });
}
