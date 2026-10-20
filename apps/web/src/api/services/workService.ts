import { apiClient } from '@/api/client';
import type {
  DependencyPayload,
  IDependency,
  IFollowUpDraft,
  IMeeting,
  IMeetingDraft,
  ITask,
  ITaskAssignee,
  MeetingPayload,
  TaskPayload,
} from '@/interfaces';

// ---------- Tasks ----------

export async function getTasks(params?: {
  open?: boolean;
  assigneeId?: number;
  projectId?: number;
}): Promise<ITask[]> {
  const { data } = await apiClient.get<ITask[]>('/tasks', { params });
  return data;
}

/** "Detyrat e mia": given to the signed-in person (open, done today). */
export async function getMyTasks(): Promise<ITask[]> {
  const { data } = await apiClient.get<ITask[]>('/tasks/mine');
  return data;
}

/** "Detyrat që keni dhënë": what the signed-in owner gave to others. */
export async function getGivenTasks(): Promise<ITask[]> {
  const { data } = await apiClient.get<ITask[]>('/tasks/given');
  return data;
}

export async function getTaskAssignees(): Promise<ITaskAssignee[]> {
  const { data } = await apiClient.get<ITaskAssignee[]>('/tasks/assignees');
  return data;
}

export async function createTask(payload: TaskPayload) {
  const { data } = await apiClient.post<ITask>('/tasks', payload);
  return data;
}

export async function updateTask(id: number, payload: Partial<TaskPayload>) {
  const { data } = await apiClient.patch<ITask>(`/tasks/${id}`, payload);
  return data;
}

export async function deleteTask(id: number): Promise<void> {
  await apiClient.delete(`/tasks/${id}`);
}

// ---------- Waiting on ----------

export async function getDependencies(open?: boolean): Promise<IDependency[]> {
  const { data } = await apiClient.get<IDependency[]>('/dependencies', {
    params: open === undefined ? undefined : { open },
  });
  return data;
}

export async function createDependency(payload: DependencyPayload) {
  const { data } = await apiClient.post<IDependency>('/dependencies', payload);
  return data;
}

export async function updateDependency(
  id: number,
  payload: Partial<DependencyPayload>,
) {
  const { data } = await apiClient.patch<IDependency>(
    `/dependencies/${id}`,
    payload,
  );
  return data;
}

export async function deleteDependency(id: number): Promise<void> {
  await apiClient.delete(`/dependencies/${id}`);
}

export async function getFollowUpDraft(id: number): Promise<IFollowUpDraft> {
  const { data } = await apiClient.get<IFollowUpDraft>(
    `/dependencies/${id}/follow-up-draft`,
  );
  return data;
}

export async function logFollowUp(id: number, message?: string) {
  const { data } = await apiClient.post<IDependency>(
    `/dependencies/${id}/follow-ups`,
    { message },
  );
  return data;
}

// ---------- Meetings ----------

export async function getMeetings(): Promise<IMeeting[]> {
  const { data } = await apiClient.get<IMeeting[]>('/meetings');
  return data;
}

export async function draftMeeting(notes: string): Promise<IMeetingDraft> {
  const { data } = await apiClient.post<IMeetingDraft>('/meetings/draft', {
    notes,
  });
  return data;
}

export async function createMeeting(
  payload: MeetingPayload,
): Promise<IMeeting> {
  const { data } = await apiClient.post<IMeeting>('/meetings', payload);
  return data;
}

export async function deleteMeeting(id: number): Promise<void> {
  await apiClient.delete(`/meetings/${id}`);
}
