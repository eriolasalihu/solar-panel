import { apiClient } from '@/api/client';
import type {
  FazatPlan,
  MyFazat,
  NeedKind,
  NeedState,
  WorkKind,
} from '@/features/terreni/shared/terreni-fazat';

// Fazat dhe përgjegjësit (blueprint v1): the plan of a project's phases.
// Every write answers with the whole plan again.

export interface FazaPatchInput {
  responsibleUserId?: number | null;
  helperUserId?: number | null;
  planStart?: string | null;
  planEnd?: string | null;
  /** A new deadline also moves the phases that wait on this one. */
  moveLater?: boolean;
  /** The owner's own name here; null: the template's. */
  title?: string | null;
  /** False: "Nuk aplikohet" in this project. */
  applicable?: boolean;
}

export interface CustomPhaseInput {
  title: string;
  section: 'para' | 'terren';
  afterCode?: string | null;
  responsibleUserId?: number | null;
  planStart?: string | null;
  planEnd?: string | null;
  result?: string | null;
}

export type NeedSourceType = 'transport' | 'customs' | 'file';

export interface NeedSources {
  transport: { id: number; number: string }[];
  customs: { id: number; number: string }[];
  files: { id: number; number: string }[];
}

export interface NeedCreateInput {
  kind: NeedKind;
  text: string;
  providerUserId?: number | null;
  dueDate?: string | null;
  sourcePhaseCode?: string | null;
}

export interface NeedPatchInput {
  state?: NeedState;
  expectedDate?: string | null;
  providerUserId?: number | null;
  dueDate?: string | null;
  text?: string;
  sourceType?: NeedSourceType | null;
  sourceId?: number | null;
}

export interface ChangeRequestInput {
  kind: 'AFAT' | 'PERSON';
  newEnd?: string | null;
  newUserId?: number | null;
  reason: string;
}

const data = <T>(p: Promise<{ data: T }>) => p.then((r) => r.data);

export const fazatApi = {
  plan: (projectId: number) =>
    data(apiClient.get<FazatPlan>(`/terreni/projects/${projectId}/fazat`)),
  mine: () => data(apiClient.get<MyFazat>('/terreni/fazat/me')),
  patch: (projectId: number, code: string, input: FazaPatchInput) =>
    data(
      apiClient.patch<FazatPlan>(
        `/terreni/projects/${projectId}/fazat/${code}`,
        input,
      ),
    ),
  seen: (projectId: number, code: string) =>
    data(
      apiClient.post<FazatPlan>(
        `/terreni/projects/${projectId}/fazat/${code}/seen`,
      ),
    ),
  addNeed: (projectId: number, code: string, input: NeedCreateInput) =>
    data(
      apiClient.post<FazatPlan>(
        `/terreni/projects/${projectId}/fazat/${code}/needs`,
        input,
      ),
    ),
  patchNeed: (id: number, input: NeedPatchInput) =>
    data(apiClient.patch<FazatPlan>(`/terreni/fazat/needs/${id}`, input)),
  deleteNeed: (id: number) =>
    data(apiClient.delete<FazatPlan>(`/terreni/fazat/needs/${id}`)),
  /** Fill the plan from the template, dated from the project's start. */
  start: (projectId: number, startDate: string) =>
    data(
      apiClient.post<FazatPlan>(`/terreni/projects/${projectId}/fazat/start`, {
        startDate,
      }),
    ),
  /** «Cakto shpejt»: one person for every phase of a kind of work. */
  quick: (projectId: number, workKind: WorkKind, userId: number) =>
    data(
      apiClient.post<FazatPlan>(`/terreni/projects/${projectId}/fazat/quick`, {
        workKind,
        userId,
      }),
    ),
  /** «Krijo projektin dhe njofto ekipin» */
  send: (projectId: number) =>
    data(
      apiClient.post<FazatPlan>(`/terreni/projects/${projectId}/fazat/send`),
    ),
  confirmDates: (projectId: number) =>
    data(
      apiClient.post<FazatPlan>(
        `/terreni/projects/${projectId}/fazat/confirm-dates`,
      ),
    ),
  seenAll: (projectId: number) =>
    data(
      apiClient.post<FazatPlan>(
        `/terreni/projects/${projectId}/fazat/seen-all`,
      ),
    ),
  startPhase: (projectId: number, code: string) =>
    data(
      apiClient.post<FazatPlan>(
        `/terreni/projects/${projectId}/fazat/${code}/start`,
      ),
    ),
  request: (projectId: number, code: string, input: ChangeRequestInput) =>
    data(
      apiClient.post<FazatPlan>(
        `/terreni/projects/${projectId}/fazat/${code}/requests`,
        input,
      ),
    ),
  decide: (id: number, approve: boolean, comment?: string | null) =>
    data(
      apiClient.post<FazatPlan>(`/terreni/fazat/requests/${id}/decide`, {
        approve,
        comment,
      }),
    ),
  withdraw: (id: number) =>
    data(apiClient.delete<FazatPlan>(`/terreni/fazat/requests/${id}`)),
  sources: (projectId: number) =>
    data(
      apiClient.get<NeedSources>(
        `/terreni/projects/${projectId}/fazat/sources`,
      ),
    ),
  addCustom: (projectId: number, input: CustomPhaseInput) =>
    data(
      apiClient.post<FazatPlan>(
        `/terreni/projects/${projectId}/fazat/custom`,
        input,
      ),
    ),
  deleteCustom: (projectId: number, code: string) =>
    data(
      apiClient.delete<FazatPlan>(
        `/terreni/projects/${projectId}/fazat/${code}`,
      ),
    ),
  order: (projectId: number, codes: string[]) =>
    data(
      apiClient.post<FazatPlan>(`/terreni/projects/${projectId}/fazat/order`, {
        codes,
      }),
    ),
  close: (projectId: number, code: string) =>
    data(
      apiClient.post<FazatPlan>(
        `/terreni/projects/${projectId}/fazat/${code}/close`,
      ),
    ),
};
