import { skipToken, useQuery } from '@tanstack/react-query';
import {
  createDependency,
  createMeeting,
  createTask,
  deleteDependency,
  deleteMeeting,
  deleteTask,
  draftMeeting,
  getDependencies,
  getFollowUpDraft,
  getMeetings,
  getGivenTasks,
  getMyTasks,
  getTaskAssignees,
  getTasks,
  logFollowUp,
  updateDependency,
  updateTask,
} from '@/api/services';
import type {
  DependencyPayload,
  MeetingPayload,
  TaskPayload,
} from '@/interfaces';
import { useApiMutation } from './useApiMutation';

// ---------- Tasks ----------

export const useTasks = (params?: { open?: boolean; projectId?: number }) =>
  useQuery({
    queryKey: ['tasks', params ?? {}],
    queryFn: () => getTasks(params),
  });

export const useMyTasks = (enabled = true) =>
  useQuery({ queryKey: ['tasks', 'mine'], queryFn: getMyTasks, enabled });

export const useGivenTasks = (enabled = true) =>
  useQuery({ queryKey: ['tasks', 'given'], queryFn: getGivenTasks, enabled });

export const useTaskAssignees = (enabled = true) =>
  useQuery({
    queryKey: ['tasks', 'assignees'],
    queryFn: getTaskAssignees,
    enabled,
  });

export const useCreateTask = () =>
  useApiMutation({
    mutationFn: (payload: TaskPayload) => createTask(payload),
    invalidate: 'operations',
    successMessage: 'Detyra u shtua',
  });

/** Silent on success: ticking a box shouldn't pop a toast. */
export const useUpdateTask = () =>
  useApiMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: Partial<TaskPayload>;
    }) => updateTask(id, payload),
    invalidate: 'operations',
  });

export const useDeleteTask = () =>
  useApiMutation({
    mutationFn: deleteTask,
    invalidate: 'operations',
    successMessage: 'Detyra u fshi',
  });

// ---------- Waiting on ----------

export const useDependencies = (open?: boolean) =>
  useQuery({
    queryKey: ['dependencies', open ?? 'all'],
    queryFn: () => getDependencies(open),
  });

export const useCreateDependency = () =>
  useApiMutation({
    mutationFn: (payload: DependencyPayload) => createDependency(payload),
    invalidate: 'operations',
    successMessage: 'U shtua te Në pritje',
  });

export const useUpdateDependency = () =>
  useApiMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: Partial<DependencyPayload>;
    }) => updateDependency(id, payload),
    invalidate: 'operations',
    successMessage: 'Elementi në pritje u ndryshua',
  });

export const useDeleteDependency = () =>
  useApiMutation({
    mutationFn: deleteDependency,
    invalidate: 'operations',
    successMessage: 'Elementi në pritje u fshi',
  });

/** Filled-in follow-up text; only fetched once asked for (`id` set). */
export const useFollowUpDraft = (id: number | null) =>
  useQuery({
    queryKey: ['dependencies', 'draft', id],
    queryFn: id === null ? skipToken : () => getFollowUpDraft(id),
    staleTime: 0,
  });

export const useLogFollowUp = () =>
  useApiMutation({
    mutationFn: ({ id, message }: { id: number; message?: string }) =>
      logFollowUp(id, message),
    invalidate: 'operations',
    successMessage: 'Ndjekja u regjistrua',
  });

// ---------- Meetings ----------

export const useMeetings = () =>
  useQuery({ queryKey: ['meetings'], queryFn: getMeetings });

/** Notes -> suggested record. Saves nothing, so nothing to refresh. */
export const useDraftMeeting = () =>
  useApiMutation({ mutationFn: draftMeeting });

export const useCreateMeeting = () =>
  useApiMutation({
    mutationFn: (payload: MeetingPayload) => createMeeting(payload),
    invalidate: 'operations',
    successMessage: 'Procesverbali i takimit u ruajt',
  });

export const useDeleteMeeting = () =>
  useApiMutation({
    mutationFn: deleteMeeting,
    invalidate: 'operations',
    successMessage: 'Takimi u fshi',
  });
