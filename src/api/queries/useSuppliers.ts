import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createSupplier,
  deleteSupplier,
  getSuppliers,
  updateSupplier,
} from '@/api/services';
import { useNotification } from '@/hooks';
import type { SupplierPayload } from '@/interfaces';
import { getApiErrorMessage } from '@/utils';

const SUPPLIERS_KEY = ['suppliers'];

export function useSuppliers() {
  return useQuery({ queryKey: SUPPLIERS_KEY, queryFn: getSuppliers });
}

export function useCreateSupplier() {
  const queryClient = useQueryClient();
  const notify = useNotification();
  return useMutation({
    mutationFn: createSupplier,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SUPPLIERS_KEY });
      notify.success('Supplier created');
    },
    onError: (error) => notify.error(getApiErrorMessage(error)),
  });
}

export function useUpdateSupplier() {
  const queryClient = useQueryClient();
  const notify = useNotification();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: SupplierPayload }) =>
      updateSupplier(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SUPPLIERS_KEY });
      notify.success('Supplier updated');
    },
    onError: (error) => notify.error(getApiErrorMessage(error)),
  });
}

export function useDeleteSupplier() {
  const queryClient = useQueryClient();
  const notify = useNotification();
  return useMutation({
    mutationFn: deleteSupplier,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SUPPLIERS_KEY });
      notify.success('Supplier deleted');
    },
    onError: (error) => notify.error(getApiErrorMessage(error)),
  });
}
