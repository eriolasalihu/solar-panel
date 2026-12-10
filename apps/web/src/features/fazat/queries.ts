import { useQuery } from '@tanstack/react-query';
import { useApiMutation } from '@/api/queries/useApiMutation';
import {
  fazatApi,
  type FazaPatchInput,
  type NeedCreateInput,
  type NeedPatchInput,
  type ChangeRequestInput,
  type CustomPhaseInput,
} from './api';
import { useTerreniMe } from '@/features/terreni/queries';
import type { WorkKind } from '@/features/terreni/shared/terreni-fazat';

// Under ['fazat', ...]; a write refreshes the plans, "my phases" and the
// Terreni pages (same phase rows).
const k = (...parts: unknown[]) => ['fazat', ...parts] as const;
const AFFECTED = [['fazat'], ['terreni']] as const;

export const useFazatPlan = (projectId: number, enabled = true) =>
  useQuery({
    queryKey: k('plan', projectId),
    queryFn: () => fazatApi.plan(projectId),
    enabled,
    retry: 1,
  });

export const useMyFazat = (enabled = true) =>
  useQuery({
    queryKey: k('me'),
    queryFn: fazatApi.mine,
    enabled,
    retry: 1,
    refetchInterval: 5 * 60_000,
  });

export const usePatchFaza = (projectId: number) =>
  useApiMutation({
    mutationFn: ({ code, input }: { code: string; input: FazaPatchInput }) =>
      fazatApi.patch(projectId, code, input),
    invalidate: AFFECTED,
    successMessage: 'Plani u ruajt',
  });

export const useSeenFaza = (projectId: number) =>
  useApiMutation({
    mutationFn: (code: string) => fazatApi.seen(projectId, code),
    invalidate: AFFECTED,
    successMessage: 'U shënua «E pashë»',
  });

export const useAddNeed = (projectId: number) =>
  useApiMutation({
    mutationFn: ({ code, input }: { code: string; input: NeedCreateInput }) =>
      fazatApi.addNeed(projectId, code, input),
    invalidate: AFFECTED,
    successMessage: 'Nevoja u shtua',
  });

export const usePatchNeed = () =>
  useApiMutation({
    mutationFn: ({ id, input }: { id: number; input: NeedPatchInput }) =>
      fazatApi.patchNeed(id, input),
    invalidate: AFFECTED,
    successMessage: 'Nevoja u ruajt',
  });

export const useDeleteNeed = () =>
  useApiMutation({
    mutationFn: (id: number) => fazatApi.deleteNeed(id),
    invalidate: AFFECTED,
    successMessage: 'Nevoja u hoq',
  });

export const useStartPlan = (projectId: number) =>
  useApiMutation({
    mutationFn: (startDate: string) => fazatApi.start(projectId, startDate),
    invalidate: AFFECTED,
    successMessage: 'Plani u mbush nga shablloni',
  });

export const useQuickAssign = (projectId: number) =>
  useApiMutation({
    mutationFn: ({
      workKind,
      userId,
    }: {
      workKind: WorkKind;
      userId: number;
    }) => fazatApi.quick(projectId, workKind, userId),
    invalidate: AFFECTED,
    successMessage: 'Fazat u caktuan',
  });

export const useSendPlan = (projectId: number) =>
  useApiMutation({
    mutationFn: () => fazatApi.send(projectId),
    invalidate: AFFECTED,
    successMessage: 'Ekipi u njoftua',
  });

export const useConfirmDates = (projectId: number) =>
  useApiMutation({
    mutationFn: () => fazatApi.confirmDates(projectId),
    invalidate: AFFECTED,
    successMessage: 'Datat u konfirmuan',
  });

export const useSeenAll = (projectId: number) =>
  useApiMutation({
    mutationFn: () => fazatApi.seenAll(projectId),
    invalidate: AFFECTED,
    successMessage: 'U shënua «E pashë»',
  });

export const useStartFaza = (projectId: number) =>
  useApiMutation({
    mutationFn: (code: string) => fazatApi.startPhase(projectId, code),
    invalidate: AFFECTED,
    successMessage: 'Faza nisi',
  });

export const useRequestChange = (projectId: number) =>
  useApiMutation({
    mutationFn: ({
      code,
      input,
    }: {
      code: string;
      input: ChangeRequestInput;
    }) => fazatApi.request(projectId, code, input),
    invalidate: AFFECTED,
    successMessage: 'Kërkesa u dërgua te pronari',
  });

export const useDecideRequest = () =>
  useApiMutation({
    mutationFn: ({
      id,
      approve,
      comment,
    }: {
      id: number;
      approve: boolean;
      comment?: string | null;
    }) => fazatApi.decide(id, approve, comment),
    invalidate: AFFECTED,
    successMessage: 'Vendimi u ruajt',
  });

export const useWithdrawRequest = () =>
  useApiMutation({
    mutationFn: (id: number) => fazatApi.withdraw(id),
    invalidate: AFFECTED,
    successMessage: 'Kërkesa u tërhoq',
  });

/** «Shiko dhe konfirmo» on Sot: every new phase of a project, seen. */
export const useSeenProject = () =>
  useApiMutation({
    mutationFn: (projectId: number) => fazatApi.seenAll(projectId),
    invalidate: AFFECTED,
    successMessage: 'U shënua «E pashë»',
  });

/** «Nis fazën» on Sot. */
export const useStartAnyFaza = () =>
  useApiMutation({
    mutationFn: ({ projectId, code }: { projectId: number; code: string }) =>
      fazatApi.startPhase(projectId, code),
    invalidate: AFFECTED,
    successMessage: 'Faza nisi',
  });

export const useNeedSources = (projectId: number, enabled = true) =>
  useQuery({
    queryKey: k('sources', projectId),
    queryFn: () => fazatApi.sources(projectId),
    enabled,
  });

export const useAddCustomFaza = (projectId: number) =>
  useApiMutation({
    mutationFn: (input: CustomPhaseInput) =>
      fazatApi.addCustom(projectId, input),
    invalidate: AFFECTED,
    successMessage: 'Faza u shtua',
  });

export const useDeleteCustomFaza = (projectId: number) =>
  useApiMutation({
    mutationFn: (code: string) => fazatApi.deleteCustom(projectId, code),
    invalidate: AFFECTED,
    successMessage: 'Faza u hoq',
  });

export const useOrderFazat = (projectId: number) =>
  useApiMutation({
    mutationFn: (codes: string[]) => fazatApi.order(projectId, codes),
    invalidate: AFFECTED,
    successMessage: 'Radha u ruajt',
  });

export const useCloseFaza = (projectId: number) =>
  useApiMutation({
    mutationFn: (code: string) => fazatApi.close(projectId, code),
    invalidate: AFFECTED,
    successMessage: 'Faza u mbyll',
  });

/**
 * Who sees Fazat: every Terreni login but the field reporters, and also
 * staff with no Terreni role, for their own phases and supplies (Sot) and
 * the projects they are named in (the strip and the tab).
 */
export const useFazatAccess = (projectId?: number) => {
  const terreni = useTerreniMe();
  const known = terreni.access !== undefined;
  const mineOn = known && terreni.access !== 'RAPORTUES';
  const reader = terreni.capabilities.read && terreni.access !== 'RAPORTUES';
  const mine = useMyFazat(mineOn);
  const named =
    projectId !== undefined &&
    !!mine.data &&
    (mine.data.phases.some((p) => p.projectId === projectId) ||
      mine.data.supplies.some((s) => s.projectId === projectId));
  return { mine: mineOn, project: reader || named };
};
