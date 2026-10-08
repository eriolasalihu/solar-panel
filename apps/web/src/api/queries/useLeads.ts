import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  convertLead,
  createLead,
  deleteLead,
  getLeads,
  updateLead,
} from '@/api/services';
import type { ConvertLeadPayload, LeadPayload } from '@/interfaces';
import { invalidateOperations } from './invalidate';
import { useApiMutation } from './useApiMutation';

const AFFECTED = [['leads']] as const;

export const useLeads = () =>
  useQuery({ queryKey: ['leads'], queryFn: getLeads });

export const useCreateLead = () =>
  useApiMutation({
    mutationFn: createLead,
    invalidate: AFFECTED,
    successMessage: 'Klienti u shtua',
  });

export const useUpdateLead = () =>
  useApiMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: Partial<LeadPayload>;
    }) => updateLead(id, payload),
    invalidate: AFFECTED,
    successMessage: 'Klienti u ndryshua',
  });

export const useDeleteLead = () =>
  useApiMutation({
    mutationFn: deleteLead,
    invalidate: AFFECTED,
    successMessage: 'Klienti u fshi',
  });

/** Lead -> partner (+ contact, + optional deal). Refreshes every list it touches. */
export function useConvertLead() {
  const queryClient = useQueryClient();
  return useApiMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: ConvertLeadPayload;
    }) => convertLead(id, payload),
    invalidate: [['leads'], ['partners'], ['contacts']],
    successTitle: 'Klienti u konvertua',
    successMessage: ({ partner, project }) =>
      project
        ? `"${partner.name}" tani është partner, me një projekt në tabelën e projekteve`
        : `"${partner.name}" tani është partner`,
    // A new deal also changes Overview, Process map and the report.
    onSuccess: () => void invalidateOperations(queryClient),
  });
}
