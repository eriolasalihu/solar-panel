import { useQuery } from '@tanstack/react-query';
import {
  createPartner,
  deletePartner,
  getPartners,
  updatePartner,
} from '@/api/services';
import type { PartnerPayload } from '@/interfaces';
import { useApiMutation } from './useApiMutation';

// Partner names and contacts show up on deals too.
const AFFECTED = [['partners'], ['contacts'], ['projects']] as const;

export const usePartners = (enabled = true) =>
  useQuery({ queryKey: ['partners'], queryFn: getPartners, enabled });

export const useCreatePartner = () =>
  useApiMutation({
    mutationFn: createPartner,
    invalidate: AFFECTED,
    successMessage: 'Partneri u krijua',
  });

export const useUpdatePartner = () =>
  useApiMutation({
    mutationFn: ({ id, payload }: { id: number; payload: PartnerPayload }) =>
      updatePartner(id, payload),
    invalidate: AFFECTED,
    successMessage: 'Partneri u ndryshua',
  });

export const useDeletePartner = () =>
  useApiMutation({
    mutationFn: deletePartner,
    invalidate: AFFECTED,
    successMessage: 'Partneri u fshi',
  });
