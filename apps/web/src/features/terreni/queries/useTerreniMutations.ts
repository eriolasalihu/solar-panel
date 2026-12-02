import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApiMutation } from '@/api/queries/useApiMutation';
import { createTerreniApi } from '@/features/terreni/api';
import type {
  CheckInput,
  DecideCheckInput,
  InstantiateInput,
  OpenProblemInput,
  PhasePatchInput,
  PhaseStatusInput,
  PermitStepInput,
  PlanInput,
  ProjectDetail,
  ResolveProblemInput,
  ReviewInput,
  ReviewQueue,
  SetQuantitiesInput,
  StepDoneInput,
  StepTitleInput,
  TerreniMe,
} from '@/features/terreni/shared';
import { TERRENI_KEYS } from './keys';

// The writes of the module (docs/terreni-toke/api.md), each through
// useApiMutation: a toast on success, the server's Albanian message on
// failure, and the Terreni queries refreshed. Option toggles, check and
// step ticks and review decisions change the screen at once (optimistic)
// and roll back if the server says no.

const ALL = [TERRENI_KEYS.all] as const;

type ProjectPatch = (detail: ProjectDetail) => ProjectDetail;

/** Changes the cached detail of a project and gives back the previous one. */
const patchProject = (
  queryClient: ReturnType<typeof useQueryClient>,
  projectId: number,
  patch: ProjectPatch,
) => {
  const key = TERRENI_KEYS.project(projectId);
  const previous = queryClient.getQueryData<ProjectDetail>(key);
  if (previous) queryClient.setQueryData(key, patch(previous));
  return previous;
};

const restoreProject = (
  queryClient: ReturnType<typeof useQueryClient>,
  projectId: number,
  previous: ProjectDetail | undefined,
) => {
  if (previous)
    queryClient.setQueryData(TERRENI_KEYS.project(projectId), previous);
};

/** "Fillo fazat e punës": a TOKE project gets the blueprint. */
export const useInstantiate = (projectId: number) =>
  useApiMutation({
    mutationFn: (input: InstantiateInput) =>
      createTerreniApi().instantiate(projectId, input),
    invalidate: ALL,
    successMessage: 'Fazat e punës u hapën për këtë projekt.',
  });

/** An option switch on Plani: the phases flip at once, the server confirms. */
export function useSetOption(projectId: number) {
  const queryClient = useQueryClient();
  return useApiMutation<
    ProjectDetail,
    { key: string; value: boolean },
    ProjectDetail | undefined
  >({
    mutationFn: ({ key, value }) =>
      createTerreniApi().setOption(projectId, key, value),
    onMutate: ({ key, value }) =>
      patchProject(queryClient, projectId, (detail) => ({
        ...detail,
        blueprint: detail.blueprint && {
          ...detail.blueprint,
          options: { ...detail.blueprint.options, [key]: value },
        },
        phases: detail.phases.map((phase) =>
          phase.optionKey !== key || phase.status === 'kryer'
            ? phase
            : {
                ...phase,
                status: value ? 'planifikuar' : 'nuk_aplikohet',
                progress: {
                  ...phase.progress,
                  applicable: value,
                  status: value ? 'planifikuar' : 'nuk_aplikohet',
                },
              },
        ),
      })),
    onSuccess: (detail) =>
      queryClient.setQueryData(TERRENI_KEYS.project(projectId), detail),
    onError: (_error, _vars, previous) =>
      restoreProject(queryClient, projectId, previous),
    invalidate: ALL,
    successMessage: 'Opsioni u ruajt.',
  });
}

export function useSetQuantities(projectId: number) {
  const queryClient = useQueryClient();
  return useApiMutation({
    mutationFn: (input: SetQuantitiesInput) =>
      createTerreniApi().setQuantities(projectId, input),
    onSuccess: (detail) =>
      queryClient.setQueryData(TERRENI_KEYS.project(projectId), detail),
    invalidate: ALL,
    successMessage: 'Sasitë e projektit u ruajtën.',
  });
}

/** One step of "Leja dhe kyçja" (roof projects). */
export function useSetPermitStep(projectId: number) {
  const queryClient = useQueryClient();
  return useApiMutation({
    mutationFn: ({ code, ...input }: PermitStepInput & { code: string }) =>
      createTerreniApi().setPermitStep(projectId, code, input),
    onSuccess: (detail) =>
      queryClient.setQueryData(TERRENI_KEYS.project(projectId), detail),
    invalidate: ALL,
    successMessage: 'Hapi i lejes u ruajt.',
  });
}

export function useSetPlan(projectId: number) {
  const queryClient = useQueryClient();
  return useApiMutation({
    mutationFn: (input: PlanInput) =>
      createTerreniApi().setPlan(projectId, input),
    onSuccess: (detail) =>
      queryClient.setQueryData(TERRENI_KEYS.project(projectId), detail),
    invalidate: ALL,
    successMessage: 'Afatet u ruajtën.',
  });
}

/** "Shëno fazën të kryer" and reopening; a closing with blockers needs a reason. */
export const useSetPhaseStatus = (projectId: number) =>
  useApiMutation({
    mutationFn: ({ code, ...input }: PhaseStatusInput & { code: string }) =>
      createTerreniApi().setPhaseStatus(projectId, code, input),
    invalidate: ALL,
    successMessage: (phase) =>
      phase.status === 'kryer'
        ? `Faza ${phase.nr} u shënua e kryer.`
        : `Faza ${phase.nr} u rihap.`,
  });

/** The responsible person or the notes of a phase. */
export const usePatchPhase = (projectId: number) =>
  useApiMutation({
    mutationFn: ({ code, ...input }: PhasePatchInput & { code: string }) =>
      createTerreniApi().patchPhase(projectId, code, input),
    invalidate: ALL,
    successMessage: 'Faza u ruajt.',
  });

/** A check step (✓) of a phase, ticked at once. */
export function useSetStepDone(projectId: number) {
  const queryClient = useQueryClient();
  return useApiMutation<
    unknown,
    StepDoneInput & { code: string },
    ProjectDetail | undefined
  >({
    mutationFn: ({ code, ...input }) =>
      createTerreniApi().setStepDone(projectId, code, input),
    onMutate: ({ code, isDone }) =>
      patchProject(queryClient, projectId, (detail) => ({
        ...detail,
        phases: detail.phases.map((phase) => ({
          ...phase,
          steps: phase.steps.map((step) =>
            step.code === code ? { ...step, isDone } : step,
          ),
        })),
      })),
    onError: (_error, _vars, previous) =>
      restoreProject(queryClient, projectId, previous),
    invalidate: ALL,
    offerUndo: false,
  });
}

/** The name of an "Etj." slot for this project. */
export const useSetStepTitle = (projectId: number) =>
  useApiMutation({
    mutationFn: ({ code, ...input }: StepTitleInput & { code: string }) =>
      createTerreniApi().setStepTitle(projectId, code, input),
    invalidate: ALL,
    successMessage: 'Nënfaza u riemërua.',
  });

/** An engineer check of a phase, ticked at once. */
export function useSetCheck(projectId: number) {
  const queryClient = useQueryClient();
  return useApiMutation<
    unknown,
    CheckInput & { checkId: number },
    ProjectDetail | undefined
  >({
    mutationFn: ({ checkId, ...input }) =>
      createTerreniApi().setCheck(checkId, input),
    onMutate: ({ checkId, isDone }) =>
      patchProject(queryClient, projectId, (detail) => ({
        ...detail,
        phases: detail.phases.map((phase) => ({
          ...phase,
          checks: phase.checks.map((check) =>
            check.id === checkId ? { ...check, isDone } : check,
          ),
        })),
      })),
    onError: (_error, _vars, previous) =>
      restoreProject(queryClient, projectId, previous),
    invalidate: ALL,
    offerUndo: false,
  });
}

/** "Mirato" / "Fshi" on a Propozim: template-wide (every project). */
export const useDecideCheck = () =>
  useApiMutation({
    mutationFn: ({
      checkId,
      ...input
    }: DecideCheckInput & { checkId: number }) =>
      createTerreniApi().decideCheck(checkId, input),
    invalidate: ALL,
    successMessage: (_check, { status }) =>
      status === 'MIRATUAR'
        ? 'Kontrolli u miratua si pjesë e blueprint-it.'
        : 'Kontrolli u hoq nga blueprint-i.',
  });

/**
 * A review decision: the report leaves the queue at once; a refusal from
 * the server (already reviewed, a cap without override) puts it back and
 * shows why.
 */
export function useReviewReport() {
  const queryClient = useQueryClient();
  return useApiMutation<
    unknown,
    ReviewInput & { reportId: string },
    ReviewQueue | undefined
  >({
    mutationFn: ({ reportId, ...input }) =>
      createTerreniApi().review(reportId, input),
    onMutate: ({ reportId }) => {
      const previous = queryClient.getQueryData<ReviewQueue>(
        TERRENI_KEYS.reviewQueue,
      );
      if (previous) {
        queryClient.setQueryData(TERRENI_KEYS.reviewQueue, {
          ...previous,
          items: previous.items.filter((item) => item.report.id !== reportId),
        });
      }
      return previous;
    },
    onError: (_error, _vars, previous) => {
      if (previous)
        queryClient.setQueryData(TERRENI_KEYS.reviewQueue, previous);
    },
    invalidate: [TERRENI_KEYS.all, ['notifications'], ['projects']],
    successMessage: (_result, { decision }) =>
      decision === 'APPROVED'
        ? 'Raporti u miratua: sasitë e fazës u përditësuan.'
        : queryClient.getQueryData<TerreniMe>(TERRENI_KEYS.me)?.raportiV2
          ? 'Raporti u kthye për korrigjim; raportuesi u njoftua.'
          : 'Raporti u refuzua; raportuesi u njoftua.',
  });
}

/**
 * "Hapur për shqyrtim": the first reviewer to open a waiting report is
 * written on it. Quiet: no toast, and a failure changes nothing on screen.
 */
export function useOpenReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reportId: string) => createTerreniApi().openReport(reportId),
    onSuccess: (_result, reportId) => {
      void queryClient.invalidateQueries({
        queryKey: TERRENI_KEYS.sheet(reportId),
      });
      void queryClient.invalidateQueries({
        queryKey: TERRENI_KEYS.reviewQueue,
      });
    },
  });
}

export const useResolveProblem = () =>
  useApiMutation({
    mutationFn: ({
      problemId,
      ...input
    }: ResolveProblemInput & { problemId: number }) =>
      createTerreniApi().resolveProblem(problemId, input),
    invalidate: ALL,
    successMessage: 'Problemi u shënua i zgjidhur.',
  });

export const useOpenProblem = (projectId: number) =>
  useApiMutation({
    mutationFn: (input: OpenProblemInput) =>
      createTerreniApi().openProblem(projectId, input),
    invalidate: ALL,
    successMessage: 'Problemi u hap.',
  });

/** Raporti v2: "PDF" on the report sheet. */
export const useDownloadReportPdf = () =>
  useApiMutation({
    mutationFn: (reportId: string) =>
      createTerreniApi().downloadReportPdf(reportId),
    successMessage: (filename) => `U ruajt ${filename}`,
    offerUndo: false,
  });

/** Raporti v2: "Shkarko ditën (PDF)" in the archive. */
export const useDownloadArchiveDayPdf = () =>
  useApiMutation({
    mutationFn: (date: string) =>
      createTerreniApi().downloadArchiveDayPdf(date),
    successMessage: (filename) => `U ruajt ${filename}`,
    offerUndo: false,
  });
