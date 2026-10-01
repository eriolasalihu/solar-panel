import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createPartner,
  deletePartner,
  getPartners,
  updatePartner,
} from '@/api/services';
import { useNotification } from '@/hooks';
import type { PartnerPayload } from '@/interfaces';
import { getApiErrorMessage } from '@/utils';

const PARTNERS_KEY = ['partners'];

export function usePartners() {
  return useQuery({ queryKey: PARTNERS_KEY, queryFn: getPartners });
}

export function useCreatePartner() {
  const queryClient = useQueryClient();
  const notify = useNotification();
  return useMutation({
    mutationFn: createPartner,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PARTNERS_KEY });
      notify.success('Partner created');
    },
    onError: (error) => notify.error(getApiErrorMessage(error)),
  });
}

export function useUpdatePartner() {
  const queryClient = useQueryClient();
  const notify = useNotification();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: PartnerPayload }) =>
      updatePartner(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PARTNERS_KEY });
      notify.success('Partner updated');
    },
    onError: (error) => notify.error(getApiErrorMessage(error)),
  });
}

export function useDeletePartner() {
  const queryClient = useQueryClient();
  const notify = useNotification();
  return useMutation({
    mutationFn: deletePartner,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PARTNERS_KEY });
      notify.success('Partner deleted');
    },
    onError: (error) => notify.error(getApiErrorMessage(error)),
  });
}
