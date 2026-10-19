import { apiClient } from '@/api/client';
import type {
  ChecklistItemUpdate,
  IChecklistItem,
  IProjectDetail,
  IProjectEvent,
  IProjectFile,
  IProjectHistoryEntry,
  IProjectIssue,
  IProjectIssueWithProject,
  IProjectListItem,
  IProjectReport,
  IProjectsOverview,
  IStageNote,
  IStageSummary,
  IssueStatus,
  ProjectEventPayload,
  ProjectFilePayload,
  ProjectFilters,
  ProjectIssuePayload,
  ProjectPayload,
  ProjectReportPayload,
  ProjectStage,
  StageChangePayload,
  UploadProgress,
} from '@/interfaces';
import { getFile, toPercent } from './transfer';

// ---------- Projects ----------

export async function getProjectsOverview(): Promise<IProjectsOverview> {
  const { data } = await apiClient.get<IProjectsOverview>('/projects/overview');
  return data;
}

export async function getProjects(
  filters: ProjectFilters = {},
): Promise<IProjectListItem[]> {
  const { data } = await apiClient.get<IProjectListItem[]>('/projects', {
    params: filters,
  });
  return data;
}

export async function getProject(id: number): Promise<IProjectDetail> {
  const { data } = await apiClient.get<IProjectDetail>(`/projects/${id}`);
  return data;
}

export async function createProject(
  payload: ProjectPayload,
): Promise<IProjectDetail> {
  const { data } = await apiClient.post<IProjectDetail>('/projects', payload);
  return data;
}

export async function updateProject(
  id: number,
  payload: Partial<ProjectPayload>,
): Promise<IProjectDetail> {
  const { data } = await apiClient.patch<IProjectDetail>(
    `/projects/${id}`,
    payload,
  );
  return data;
}

export async function changeProjectStage(
  id: number,
  payload: StageChangePayload,
): Promise<IProjectDetail> {
  const { data } = await apiClient.post<IProjectDetail>(
    `/projects/${id}/stage`,
    payload,
  );
  return data;
}

/** Called only from the ConfirmModal: the server wants `?confirm=true`. */
export async function deleteProject(id: number): Promise<void> {
  await apiClient.delete(`/projects/${id}`, { params: { confirm: true } });
}

export async function getProjectHistory(
  id: number,
): Promise<IProjectHistoryEntry[]> {
  const { data } = await apiClient.get<IProjectHistoryEntry[]>(
    `/projects/${id}/history`,
  );
  return data;
}

// ---------- Checklist ----------

export async function addChecklistItem(
  projectId: number,
  payload: { stage: ProjectStage; label: string },
): Promise<IChecklistItem> {
  const { data } = await apiClient.post<IChecklistItem>(
    `/projects/${projectId}/checklist`,
    payload,
  );
  return data;
}

export async function updateChecklistItem(
  itemId: number,
  payload: ChecklistItemUpdate,
): Promise<IChecklistItem> {
  const { data } = await apiClient.patch<IChecklistItem>(
    `/projects/checklist/${itemId}`,
    payload,
  );
  return data;
}

export async function deleteChecklistItem(itemId: number): Promise<void> {
  await apiClient.delete(`/projects/checklist/${itemId}`);
}

export async function getStageSummary(
  projectId: number,
  stage: ProjectStage,
): Promise<IStageSummary> {
  const { data } = await apiClient.get<IStageSummary>(
    `/projects/${projectId}/stage-summary`,
    { params: { stage } },
  );
  return data;
}

/** Downloads one stage's PDF report and hands it to the browser. */
export async function downloadStagePdf(projectId: number, stage: ProjectStage) {
  const { blob, fileName } = await getFile(
    `/projects/${projectId}/stage-summary/pdf`,
    'faza.pdf',
    { stage },
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
  return fileName;
}

// ---------- Stage notes ----------

export async function addStageNote(
  projectId: number,
  payload: { stage: ProjectStage; text: string },
): Promise<IStageNote> {
  const { data } = await apiClient.post<IStageNote>(
    `/projects/${projectId}/stage-notes`,
    payload,
  );
  return data;
}

export async function deleteStageNote(noteId: number): Promise<void> {
  await apiClient.delete(`/projects/stage-notes/${noteId}`);
}

// ---------- Plan (events) ----------

export async function createProjectEvent(
  projectId: number,
  payload: ProjectEventPayload,
): Promise<IProjectEvent> {
  const { data } = await apiClient.post<IProjectEvent>(
    `/projects/${projectId}/events`,
    payload,
  );
  return data;
}

export async function updateProjectEvent(
  eventId: number,
  payload: Partial<ProjectEventPayload>,
): Promise<IProjectEvent> {
  const { data } = await apiClient.patch<IProjectEvent>(
    `/projects/events/${eventId}`,
    payload,
  );
  return data;
}

export async function deleteProjectEvent(eventId: number): Promise<void> {
  await apiClient.delete(`/projects/events/${eventId}`);
}

// ---------- Field reports ----------

export async function getProjectReports(
  projectId: number,
): Promise<IProjectReport[]> {
  const { data } = await apiClient.get<IProjectReport[]>(
    `/projects/${projectId}/reports`,
  );
  return data;
}

/** Multipart: the text and up to 10 photos (already resized). */
export async function createProjectReport(
  projectId: number,
  { text, photos }: ProjectReportPayload,
  onProgress?: UploadProgress,
): Promise<IProjectReport> {
  const body = new FormData();
  body.append('text', text);
  photos.forEach((photo) => body.append('photos', photo, photo.name));
  const { data } = await apiClient.post<IProjectReport>(
    `/projects/${projectId}/reports`,
    body,
    { onUploadProgress: toPercent(onProgress) },
  );
  return data;
}

export async function deleteProjectReport(reportId: number): Promise<void> {
  await apiClient.delete(`/projects/reports/${reportId}`);
}

// ---------- Files ----------

/** Documents first by category, then photos, newest first. */
export async function getProjectFiles(
  projectId: number,
): Promise<IProjectFile[]> {
  const { data } = await apiClient.get<IProjectFile[]>(
    `/projects/${projectId}/files`,
  );
  return data;
}

/** Multipart: one file with its kind and category. */
export async function uploadProjectFile(
  projectId: number,
  { file, kind, category }: ProjectFilePayload,
  onProgress?: UploadProgress,
): Promise<IProjectFile> {
  const body = new FormData();
  body.append('file', file, file.name);
  body.append('kind', kind);
  if (category) body.append('category', category);
  const { data } = await apiClient.post<IProjectFile>(
    `/projects/${projectId}/files`,
    body,
    { onUploadProgress: toPercent(onProgress) },
  );
  return data;
}

export async function deleteProjectFile(fileId: number): Promise<void> {
  await apiClient.delete(`/projects/files/${fileId}`);
}

// ---------- Issues ----------

export async function getAllProjectIssues(
  status: IssueStatus,
): Promise<IProjectIssueWithProject[]> {
  const { data } = await apiClient.get<IProjectIssueWithProject[]>(
    '/projects/issues',
    { params: { status } },
  );
  return data;
}

export async function createProjectIssue(
  projectId: number,
  payload: { title: string; detail?: string | null },
): Promise<IProjectIssue> {
  const { data } = await apiClient.post<IProjectIssue>(
    `/projects/${projectId}/issues`,
    payload,
  );
  return data;
}

export async function updateProjectIssue(
  issueId: number,
  payload: ProjectIssuePayload,
): Promise<IProjectIssue> {
  const { data } = await apiClient.patch<IProjectIssue>(
    `/projects/issues/${issueId}`,
    payload,
  );
  return data;
}
