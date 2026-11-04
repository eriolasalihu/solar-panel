import type { FormModalState, PersonRef } from './common';
import type { DealPhase } from './deals';

export interface ITask {
  id: number;
  title: string;
  notes: string | null;
  dueDate: string | null;
  doneAt: string | null;
  assigneeId: number | null;
  assignee: PersonRef | null;
  projectId: number | null;
  project: { id: number; title: string } | null;
  meetingId: number | null;
  /** Who gave it (Edon/Vigan, or the person for themselves). */
  createdBy?: PersonRef | null;
  createdAt: string;
}

/** Someone a task can be given to (has a login, not an owner). */
export interface ITaskAssignee {
  id: number;
  fullName: string;
  role: string;
  /** False: no login yet; they see the task once they get one. */
  hasLogin: boolean;
}

export interface TaskPayload {
  title: string;
  notes?: string | null;
  dueDate?: string | null;
  assigneeId?: number | null;
  projectId?: number | null;
  done?: boolean;
}

export interface IMeetingDraft {
  title: string;
  /** yyyy-MM-dd */
  heldAt: string;
  summary: string;
  decisions: string[];
  tasks: { title: string; assigneeId: number | null; dueDate: string | null }[];
  attendeeIds: number[];
  projectId: number | null;
  source: 'rules';
}

export interface IMeeting {
  id: number;
  title: string;
  heldAt: string;
  rawNotes: string;
  summary: string | null;
  decisions: string[];
  projectId: number | null;
  project: { id: number; title: string } | null;
  createdBy: PersonRef | null;
  attendees: PersonRef[];
  tasks: ITask[];
  createdAt: string;
}

export interface MeetingPayload extends Omit<IMeetingDraft, 'source'> {
  rawNotes: string;
}

export enum DependencyType {
  INTERNAL = 'INTERNAL',
  EXTERNAL = 'EXTERNAL',
}

export interface IDependency {
  id: number;
  waitingFor: string;
  detail: string | null;
  type: DependencyType;
  since: string;
  lastFollowUpAt: string | null;
  resolvedAt: string | null;
  projectId: number | null;
  project: { id: number; title: string; phase: DealPhase } | null;
  ownerId: number | null;
  owner: PersonRef | null;
  daysWaiting: number;
  followUps?: { id: number; message: string | null; sentAt: string }[];
}

export interface DependencyPayload {
  waitingFor: string;
  detail: string | null;
  type: DependencyType;
  since?: string;
  projectId: number | null;
  ownerId: number | null;
  resolved?: boolean;
}

export interface IFollowUpDraft {
  to: string;
  subject: string | null;
  body: string;
  templateName: string;
}

export interface DependencyFormState extends FormModalState {
  dependency?: IDependency;
}
