import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addChecklistItem,
  addStageNote,
  changeProjectStage,
  createProject,
  createProjectEvent,
  createProjectIssue,
  createProjectReport,
  deleteChecklistItem,
  deleteStageNote,
  downloadStagePdf,
  getStageSummary,
  deleteProject,
  deleteProjectEvent,
  deleteProjectFile,
  deleteProjectReport,
  getAllProjectIssues,
  getProject,
  getProjectFiles,
  getProjectHistory,
  getProjectReports,
  getProjects,
  getProjectsOverview,
  updateChecklistItem,
  updateProject,
  updateProjectEvent,
  updateProjectIssue,
  uploadProjectFile,
} from '@/api/services';
import { STAGE_BY_KEY } from '@/config';
import {
  IssueStatus,
  type ChecklistItemUpdate,
  type IProjectDetail,
  type ProjectEventPayload,
  type ProjectFilePayload,
  type ProjectFilters,
  type ProjectPayload,
  type ProjectReportPayload,
  type ProjectStage,
  type StageChangePayload,
} from '@/interfaces';
import { useApiMutation } from './useApiMutation';
import { useUploadProgress } from './useUploadProgress';

// Everything of the projects workspace lives under 'projects' (overview,
// lists, a profile and its reports, files, history), so one invalidation
// refreshes it all. Changes to the project itself (created, details, stage)
// also feed the 11-phase pages, the dashboard and the weekly report, so
// those refresh every operations key. A change may notify someone too.
const PROJECTS = [['projects'], ['notifications']] as const;

const detailKey = (id: number | null) => ['projects', 'detail', id] as const;

export const useProjectsOverview = () =>
  useQuery({
    queryKey: ['projects', 'overview'],
    queryFn: getProjectsOverview,
  });

/**
 * Late first, then by deadline; every project without filters. Idle while
 * `enabled` is false, e.g. a modal that isn't open yet.
 */
export const useProjects = (filters: ProjectFilters = {}, enabled = true) =>
  useQuery({
    queryKey: ['projects', 'list', filters],
    queryFn: () => getProjects(filters),
    enabled,
  });

/** One project's whole profile; idle while `id` is null. */
export const useProject = (id: number | null) =>
  useQuery({
    queryKey: detailKey(id),
    queryFn: id === null ? skipToken : () => getProject(id),
  });

export const useProjectHistory = (id: number) =>
  useQuery({
    queryKey: ['projects', 'history', id],
    queryFn: () => getProjectHistory(id),
  });

/** Everything that happened while the project was in `stage`. */
export const useStageSummary = (
  id: number,
  stage: ProjectStage,
  { enabled = true }: { enabled?: boolean } = {},
) =>
  useQuery({
    queryKey: ['projects', 'stage-summary', id, stage],
    queryFn: () => getStageSummary(id, stage),
    enabled,
  });

export const useProjectReports = (id: number) =>
  useQuery({
    queryKey: ['projects', 'reports', id],
    queryFn: () => getProjectReports(id),
  });

/** Documents and photos, report photos included. */
export const useProjectFiles = (id: number) =>
  useQuery({
    queryKey: ['projects', 'files', id],
    queryFn: () => getProjectFiles(id),
  });

/** Issues of every project, open or resolved. */
export const useAllProjectIssues = (status: IssueStatus) =>
  useQuery({
    queryKey: ['projects', 'issues', status],
    queryFn: () => getAllProjectIssues(status),
  });

export const useCreateProject = () =>
  useApiMutation({
    mutationFn: createProject,
    invalidate: 'operations',
    successMessage: (project) => `Projekti "${project.title}" u krijua`,
  });

export const useUpdateProject = () =>
  useApiMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: Partial<ProjectPayload>;
    }) => updateProject(id, payload),
    invalidate: 'operations',
    successMessage: 'Ndryshimet u ruajtën',
  });

export const useChangeProjectStage = () =>
  useApiMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: StageChangePayload;
    }) => changeProjectStage(id, payload),
    invalidate: 'operations',
    successMessage: (project) =>
      `"${project.title}" kaloi te faza "${STAGE_BY_KEY[project.stage].label}"`,
  });

/** "Ndrysho afatin": the current stage, posted again with a new deadline. */
export const useChangeStageDue = () =>
  useApiMutation({
    mutationFn: ({
      id,
      stage,
      stageDueAt,
    }: {
      id: number;
      stage: ProjectStage;
      stageDueAt: string;
    }) => changeProjectStage(id, { stage, stageDueAt }),
    invalidate: 'operations',
    successMessage: 'Afati u ndryshua',
  });

export const useDeleteProject = () =>
  useApiMutation({
    mutationFn: deleteProject,
    invalidate: 'operations',
    successMessage: 'Projekti u fshi',
  });

export const useAddChecklistItem = () =>
  useApiMutation({
    mutationFn: ({
      projectId,
      stage,
      label,
    }: {
      projectId: number;
      stage: ProjectStage;
      label: string;
    }) => addChecklistItem(projectId, { stage, label }),
    invalidate: PROJECTS,
    successMessage: (item) => `U shtua në listë: ${item.label}`,
  });

/**
 * Ticks, half-ticks or renames a checklist item. The row changes at once
 * and rolls back if the server says no, so tapping never feels slow.
 */
export function useUpdateChecklistItem(projectId: number) {
  const queryClient = useQueryClient();
  const key = detailKey(projectId);
  return useApiMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: ChecklistItemUpdate;
    }) => updateChecklistItem(id, payload),
    onMutate: async ({ id, payload }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<IProjectDetail>(key);
      queryClient.setQueryData<IProjectDetail>(key, (project) =>
        project
          ? {
              ...project,
              checklist: Object.fromEntries(
                Object.entries(project.checklist).map(([stage, items]) => [
                  stage,
                  items.map((item) =>
                    item.id === id ? { ...item, ...payload } : item,
                  ),
                ]),
              ) as IProjectDetail['checklist'],
            }
          : project,
      );
      return { previous };
    },
    onError: (_error, _vars, context) =>
      queryClient.setQueryData(key, context?.previous),
    invalidate: PROJECTS,
  });
}

export const useDeleteChecklistItem = () =>
  useApiMutation({
    mutationFn: deleteChecklistItem,
    invalidate: PROJECTS,
    successMessage: 'Pika u hoq nga lista',
  });

/** "Shkarko PDF": one stage's report as a file. */
export const useDownloadStagePdf = () =>
  useApiMutation({
    mutationFn: ({
      projectId,
      stage,
    }: {
      projectId: number;
      stage: ProjectStage;
    }) => downloadStagePdf(projectId, stage),
    successMessage: (fileName) => `U ruajt ${fileName}`,
  });

export const useAddStageNote = () =>
  useApiMutation({
    mutationFn: ({
      projectId,
      stage,
      text,
    }: {
      projectId: number;
      stage: ProjectStage;
      text: string;
    }) => addStageNote(projectId, { stage, text }),
    invalidate: PROJECTS,
    successMessage: 'Shënimi u ruajt',
  });

export const useDeleteStageNote = () =>
  useApiMutation({
    mutationFn: deleteStageNote,
    invalidate: PROJECTS,
    successMessage: 'Shënimi u fshi',
  });

export const useSaveProjectEvent = () =>
  useApiMutation({
    mutationFn: ({
      projectId,
      id,
      payload,
    }: {
      projectId: number;
      /** Set when editing. */
      id?: number;
      payload: ProjectEventPayload;
    }) =>
      id === undefined
        ? createProjectEvent(projectId, payload)
        : updateProjectEvent(id, payload),
    invalidate: PROJECTS,
    successMessage: (_, { id }) =>
      id === undefined ? 'U shtua në plan' : 'Plani u ndryshua',
  });

export const useDeleteProjectEvent = () =>
  useApiMutation({
    mutationFn: deleteProjectEvent,
    invalidate: PROJECTS,
    successMessage: 'U hoq nga plani',
  });

export function useCreateProjectReport(projectId: number) {
  const { progress, setProgress, reset } = useUploadProgress();
  const mutation = useApiMutation({
    mutationFn: (payload: ProjectReportPayload) =>
      createProjectReport(projectId, payload, setProgress),
    onSettled: reset,
    invalidate: PROJECTS,
    successMessage: 'Raporti u ruajt',
  });
  return { ...mutation, progress };
}

export const useDeleteProjectReport = () =>
  useApiMutation({
    mutationFn: deleteProjectReport,
    invalidate: PROJECTS,
    successMessage: 'Raporti u fshi',
  });

export function useUploadProjectFile(projectId: number) {
  const { progress, setProgress, reset } = useUploadProgress();
  const mutation = useApiMutation({
    mutationFn: (payload: ProjectFilePayload) =>
      uploadProjectFile(projectId, payload, setProgress),
    onSettled: reset,
    invalidate: PROJECTS,
    successMessage: (file) => `"${file.name}" u ngarkua`,
  });
  return { ...mutation, progress };
}

export const useDeleteProjectFile = () =>
  useApiMutation({
    mutationFn: deleteProjectFile,
    invalidate: PROJECTS,
    successMessage: 'Dokumenti u fshi',
  });

export const useCreateProjectIssue = () =>
  useApiMutation({
    mutationFn: ({
      projectId,
      title,
      detail,
    }: {
      projectId: number;
      title: string;
      detail: string | null;
    }) => createProjectIssue(projectId, { title, detail }),
    invalidate: PROJECTS,
    successMessage: 'Problemi u shënua',
  });

export const useResolveProjectIssue = () =>
  useApiMutation({
    mutationFn: ({ id, resolution }: { id: number; resolution: string }) =>
      updateProjectIssue(id, { status: IssueStatus.RESOLVED, resolution }),
    invalidate: PROJECTS,
    successMessage: 'Problemi u shënua si i zgjidhur',
  });
