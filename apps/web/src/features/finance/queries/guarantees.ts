import { skipToken, useQuery } from '@tanstack/react-query';
import { useApiMutation } from '@/api/queries/useApiMutation';
import { financeV2, type GuaranteeInput } from '../api/financeV2';

// Bank guarantees (spec 8.7, D-8) and "Alarmet e kontratave". Same keys
// as the rest of Financa v2, so a write refreshes every figure.
const AFFECTED = [['finance']] as const;
const k = (...parts: unknown[]) => ['finance', 'v2', ...parts] as const;

export const useGuarantees = () =>
  useQuery({ queryKey: k('guarantees'), queryFn: financeV2.guarantees });

export const useContractGuarantees = (id: number | null) =>
  useQuery({
    queryKey: k('guarantees', id),
    queryFn: id === null ? skipToken : () => financeV2.contractGuarantees(id),
  });

export const useContractAlarms = () =>
  useQuery({
    queryKey: k('contract-alarms'),
    queryFn: financeV2.contractAlarms,
  });

export const useAddGuarantee = () =>
  useApiMutation({
    mutationFn: (v: { contractId: number; input: GuaranteeInput }) =>
      financeV2.addGuarantee(v.contractId, v.input),
    invalidate: AFFECTED,
    successMessage: 'Garancia u ruajt',
  });

export const useCancelGuarantee = () =>
  useApiMutation({
    mutationFn: (v: { id: number; note: string }) =>
      financeV2.cancelGuarantee(v.id, v.note),
    invalidate: AFFECTED,
    successMessage: 'Garancia u anulua',
  });
