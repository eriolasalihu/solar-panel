import { useQuery } from '@tanstack/react-query';
import {
  createSupplier,
  deleteSupplier,
  getSuppliers,
  updateSupplier,
} from '@/api/services';
import type { SupplierPayload } from '@/interfaces';
import { useApiMutation } from './useApiMutation';

// Supplier names show up on products and their stock profiles.
const AFFECTED = [['suppliers'], ['products'], ['stock']] as const;

export const useSuppliers = (enabled = true) =>
  useQuery({ queryKey: ['suppliers'], queryFn: getSuppliers, enabled });

export const useCreateSupplier = () =>
  useApiMutation({
    mutationFn: createSupplier,
    invalidate: AFFECTED,
    successMessage: 'Furnitori u krijua',
  });

export const useUpdateSupplier = () =>
  useApiMutation({
    mutationFn: ({ id, payload }: { id: number; payload: SupplierPayload }) =>
      updateSupplier(id, payload),
    invalidate: AFFECTED,
    successMessage: 'Furnitori u ndryshua',
  });

export const useDeleteSupplier = () =>
  useApiMutation({
    mutationFn: deleteSupplier,
    invalidate: AFFECTED,
    successMessage: 'Furnitori u fshi',
  });
