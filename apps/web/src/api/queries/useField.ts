import {
  skipToken,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  approveFieldReport,
  createFieldContractor,
  createFieldWorker,
  createStaffFieldReport,
  getFieldContractors,
  getFieldOverview,
  getFieldProcess,
  getFieldProject,
  getFieldWeather,
  getFieldReportById,
  getFieldReports,
  getProjectFieldReports,
  getFieldWorkers,
  getMyFieldProcess,
  getMyFieldProducts,
  getMyFieldProjects,
  getMyFieldReports,
  pinLogin,
  reopenFieldReport,
  resetFieldWorkerPin,
  returnFieldReport,
  saveFieldPlan,
  startFieldPlan,
  submitMyFieldReport,
  updateFieldCheck,
  updateFieldPhase,
  updateFieldSubphase,
  updateFieldWorker,
  updateMyFieldReport,
} from '@/api/services';
import { FIELD_PHASE_SHORT } from '@/config';
import type {
  FieldReportFilters,
  FieldReportPageQuery,
  FieldReportSubmission,
  PinLoginResponse,
} from '@/interfaces';
import { useAuthStore } from '@/stores';
import { useApiMutation } from './useApiMutation';
import { useUploadProgress } from './useUploadProgress';

// Everything of "Puna në terren" lives under 'field', so one invalidation
// (a mutation here, or a live event from useFieldEvents) refreshes every
// field screen. A phase moving forward can change the project's stage, an
// approval can create stock requests, a report notifies someone: those
// refresh with it.

/** Query keys (useFieldEvents refreshes everything under 'field'). */
const FIELD_KEYS = {
  all: ['field'] as const,
  process: ['field', 'process'] as const,
  overview: ['field', 'overview'] as const,
  project: (projectId: number | null) =>
    ['field', 'project', projectId] as const,
  reports: (filters: FieldReportFilters) =>
    ['field', 'reports', filters] as const,
  report: (id: number | null) => ['field', 'report', id] as const,
  projectReports: (projectId: number, query: FieldReportPageQuery) =>
    ['field', 'project-reports', projectId, query] as const,
  workers: ['field', 'workers'] as const,
  contractors: ['field', 'contractors'] as const,
  myProjects: ['field', 'my', 'projects'] as const,
  weather: (projectId: number | null, mine: boolean) =>
    ['field', 'weather', projectId, mine] as const,
  myReports: (projectId?: number) =>
    ['field', 'my', 'reports', projectId ?? 'all'] as const,
};

// A report's problems land on the project's "Problemet", so every field
// change refreshes the projects too.
const FIELD = [['field'], ['notifications'], ['projects']] as const;
const FIELD_AND_PROJECTS = [...FIELD, ['engineer']] as const;
const FIELD_AND_STOCK = [...FIELD_AND_PROJECTS, ['stock']] as const;

// ---------- Staff reads ----------

/** The template rarely changes: cached for the session. */
export const useFieldProcess = () =>
  useQuery({
    queryKey: FIELD_KEYS.process,
    queryFn: getFieldProcess,
    staleTime: Infinity,
  });

export const useFieldOverview = () =>
  useQuery({ queryKey: FIELD_KEYS.overview, queryFn: getFieldOverview });

/** One project's field view; idle while `projectId` is null. */
export const useFieldProjectDetail = (projectId: number | null) =>
  useQuery({
    queryKey: FIELD_KEYS.project(projectId),
    queryFn: projectId === null ? skipToken : () => getFieldProject(projectId),
  });

/**
 * The site's weather for the next 3 days (the server keeps it 3 hours);
 * refetched with the rest of the field data, so a phase change updates
 * the warnings. Idle while `projectId` is null.
 */
export const useFieldWeather = (projectId: number | null, mine = false) =>
  useQuery({
    queryKey: FIELD_KEYS.weather(projectId, mine),
    queryFn:
      projectId === null ? skipToken : () => getFieldWeather(projectId, mine),
    staleTime: 30 * 60 * 1000,
  });

export const useFieldReports = (filters: FieldReportFilters = {}) =>
  useQuery({
    queryKey: FIELD_KEYS.reports(filters),
    queryFn: () => getFieldReports(filters),
  });

/**
 * A project's reports for infinite scroll: 20 at a time, newest first,
 * with the state and search in the key (a new search starts again).
 */
export const useProjectFieldReports = (
  projectId: number,
  query: FieldReportPageQuery,
) =>
  useInfiniteQuery({
    queryKey: FIELD_KEYS.projectReports(projectId, query),
    queryFn: ({ pageParam }) =>
      getProjectFieldReports(projectId, query, pageParam),
    initialPageParam: null as number | null,
    getNextPageParam: (last) => last.nextCursor,
    placeholderData: (previous) => previous,
  });

export const useFieldReportById = (id: number | null) =>
  useQuery({
    queryKey: FIELD_KEYS.report(id),
    queryFn: id === null ? skipToken : () => getFieldReportById(id),
  });

export const useFieldWorkers = () =>
  useQuery({ queryKey: FIELD_KEYS.workers, queryFn: getFieldWorkers });

export const useFieldContractors = () =>
  useQuery({ queryKey: FIELD_KEYS.contractors, queryFn: getFieldContractors });

// ---------- Staff writes ----------

export const useStartFieldPlan = () =>
  useApiMutation({
    mutationFn: startFieldPlan,
    invalidate: FIELD,
    successMessage: (_, { closeDone }) =>
      closeDone
        ? 'Fazat që kanë kaluar u shënuan të kryera.'
        : 'Puna në terren ndiqet nga faza 1.',
  });

export const useSaveFieldPlan = () =>
  useApiMutation({
    mutationFn: saveFieldPlan,
    invalidate: FIELD,
    successMessage: 'Plani u ruajt.',
  });

export const useUpdateFieldPhase = () =>
  useApiMutation({
    mutationFn: updateFieldPhase,
    invalidate: FIELD_AND_PROJECTS,
    successMessage: (_data, { phase, done, status }) =>
      done
        ? `Faza ${FIELD_PHASE_SHORT[phase]} u shënua e kryer.`
        : status
          ? `Faza ${FIELD_PHASE_SHORT[phase]} filloi.`
          : 'Faza u ruajt.',
  });

/** Several phases' dates and targets at once (the plan's schedule). */
export const useSaveFieldSchedule = () =>
  useApiMutation({
    mutationFn: (patches: Parameters<typeof updateFieldPhase>[0][]) =>
      Promise.all(patches.map((patch) => updateFieldPhase(patch))),
    invalidate: FIELD_AND_PROJECTS,
    successMessage: 'Afatet u ruajtën.',
  });

export const useUpdateFieldSubphase = () =>
  useApiMutation({ mutationFn: updateFieldSubphase, invalidate: FIELD });

export const useUpdateFieldCheck = () =>
  useApiMutation({ mutationFn: updateFieldCheck, invalidate: FIELD });

export const useApproveFieldReport = () =>
  useApiMutation({
    mutationFn: approveFieldReport,
    invalidate: FIELD_AND_STOCK,
    successMessage: (_report, { createStockRequests }) =>
      createStockRequests
        ? 'Raporti u pranua. Kërkesat për material shkuan te Besi.'
        : 'Raporti u pranua.',
  });

export const useReturnFieldReport = () =>
  useApiMutation({
    mutationFn: returnFieldReport,
    invalidate: FIELD,
    successMessage: 'Raporti u kthye te ekipi me shënimin.',
  });

/** Staff only: an approved report back to its author, with the reason. */
export const useReopenFieldReport = () =>
  useApiMutation({
    mutationFn: reopenFieldReport,
    invalidate: FIELD,
    successMessage: 'Raporti u rihap. Raportuesi mund ta rregullojë.',
  });

/** Rroni reporting himself, with the upload's progress (0–100, null when idle). */
export function useCreateStaffFieldReport() {
  const { progress, setProgress, reset } = useUploadProgress();
  const mutation = useApiMutation({
    mutationFn: (report: FieldReportSubmission) =>
      createStaffFieldReport(report, setProgress),
    onSettled: reset,
    invalidate: FIELD_AND_PROJECTS,
    successMessage: 'Raporti u ruajt.',
  });
  return { ...mutation, progress };
}

export const useCreateFieldWorker = () =>
  useApiMutation({
    mutationFn: createFieldWorker,
    invalidate: FIELD,
    successMessage: (worker) => `${worker.fullName} u shtua.`,
  });

export const useUpdateFieldWorker = () =>
  useApiMutation({
    mutationFn: updateFieldWorker,
    invalidate: FIELD,
    successMessage: 'Ndryshimet u ruajtën.',
  });

export const useResetFieldWorkerPin = () =>
  useApiMutation({
    mutationFn: resetFieldWorkerPin,
    invalidate: FIELD,
    successMessage: 'PIN-i i ri u ruajt.',
  });

export const useCreateFieldContractor = () =>
  useApiMutation({
    mutationFn: createFieldContractor,
    invalidate: FIELD,
    successMessage: (contractor) => `${contractor.name} u shtua.`,
  });

// ---------- Field worker (/field/my/*) ----------

export const useMyFieldProjects = () =>
  useQuery({ queryKey: FIELD_KEYS.myProjects, queryFn: getMyFieldProjects });

/** The process template as the worker may read it; cached for the session. */
export const useMyFieldProcess = () =>
  useQuery({
    queryKey: ['field-my-process'],
    queryFn: getMyFieldProcess,
    staleTime: Infinity,
  });

/** Products for the report's material lines; cached for the session. */
export const useMyFieldProducts = () =>
  useQuery({
    queryKey: ['field-products'],
    queryFn: getMyFieldProducts,
    staleTime: Infinity,
  });

export const useMyFieldReports = (projectId?: number) =>
  useQuery({
    queryKey: FIELD_KEYS.myReports(projectId),
    queryFn: () => getMyFieldReports(projectId),
  });

/**
 * Sends the worker's report, with the upload's progress. No error toast
 * here: the report screen keeps the draft and shows "Nuk u dërgua —
 * provo përsëri" itself (pass onError to mutate).
 */
export function useSubmitMyFieldReport() {
  const queryClient = useQueryClient();
  const { progress, setProgress, reset } = useUploadProgress();
  const mutation = useMutation({
    mutationFn: (report: FieldReportSubmission) =>
      submitMyFieldReport(report, setProgress),
    onSettled: reset,
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: FIELD_KEYS.all }),
  });
  return { ...mutation, progress };
}

/** A SUBMITTED or RETURNED report fixed and sent again. */
export function useUpdateMyFieldReport() {
  const queryClient = useQueryClient();
  const { progress, setProgress, reset } = useUploadProgress();
  const mutation = useMutation({
    mutationFn: (report: FieldReportSubmission & { id: number }) =>
      updateMyFieldReport(report, setProgress),
    onSettled: reset,
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: FIELD_KEYS.all }),
  });
  return { ...mutation, progress };
}

/**
 * Phone + PIN login: saves the session; the caller navigates (onSuccess).
 * Errors keep the server's message (401 wrong PIN, 423 locked, 403
 * inactive) for the screen to show.
 */
export function usePinLogin() {
  const setSession = useAuthStore((s) => s.setSession);
  return useMutation({
    mutationFn: pinLogin,
    onSuccess: (session: PinLoginResponse) => setSession(session),
  });
}
