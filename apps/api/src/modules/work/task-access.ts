import { isAdmin, isOwner, RoleUser } from '../../common/company-roles';

/**
 * Who may give tasks to others: the owners (title "Pronar" in Company
 * structure: Edon, Vigan) and the admins (they run the app).
 */
export const canAssignTasks = (user: RoleUser) =>
  isAdmin(user) || isOwner(user);

export const NOT_OWNER_MESSAGE =
  'Vetëm Edon dhe Vigan mund t’u japin detyra të tjerëve.';

export const NOT_YOUR_TASK_MESSAGE =
  'Mund të ndryshoni vetëm detyrat që ju janë dhënë juve ose që i keni dhënë vetë.';

export const ONLY_GIVER_DETAILS_MESSAGE =
  'Afatin dhe projektin e detyrës i ndryshon ai që jua dha.';

export const DELETE_TASK_MESSAGE =
  'Detyrën mund ta fshijë vetëm ai që e dha, ose Edon dhe Vigan.';

/** The person acting on a task. */
export interface TaskActor {
  userId: number;
  /** Their person in Company structure (tasks are given to people). */
  employeeId: number | null;
  /** canAssignTasks() of their login. */
  canAssign: boolean;
}

/** What the decisions need of the task as it is now. */
export interface TaskRef {
  createdById: number | null;
  assigneeId: number | null;
  dueDate: Date | null;
  projectId: number | null;
}

/** The asked change; undefined = not sent (PATCH), null = clear it. */
export interface TaskChange {
  assigneeId?: number | null;
  dueDate?: Date | null;
  projectId?: number | null;
}

export type TaskDecision = { ok: true } | { ok: false; message: string };

const allow: TaskDecision = { ok: true };
const deny = (message: string): TaskDecision => ({ ok: false, message });

/**
 * Giving a new task (or a meeting's action item) to `assigneeId`: anyone
 * may take one themselves or leave it unassigned; giving it to someone
 * else is the owners' call.
 */
export const taskAssignDecision = (
  actor: TaskActor,
  assigneeId: number | null | undefined,
): TaskDecision =>
  assigneeId == null || assigneeId === actor.employeeId || actor.canAssign
    ? allow
    : deny(NOT_OWNER_MESSAGE);

/**
 * May `actor` make this change to the task? Pure, so it is tested without
 * a database (task-access.spec.ts).
 *
 * - Owners and admins: anything.
 * - Otherwise only the task's creator or its assignee may edit it.
 * - Moving it to someone else is the owners' call. Taking it yourself is
 *   fine; leaving it unassigned only on a task you gave yourself.
 * - The assignee of a task someone else gave keeps its deadline and
 *   project as given (title, notes and done are theirs to change).
 *   Older tasks without a creator are all the assignee's.
 */
export const taskEditDecision = (
  actor: TaskActor,
  task: TaskRef,
  change: TaskChange,
): TaskDecision => {
  if (actor.canAssign) return allow;
  const isCreator =
    task.createdById !== null && task.createdById === actor.userId;
  const isAssignee =
    actor.employeeId !== null && task.assigneeId === actor.employeeId;
  if (!isCreator && !isAssignee) return deny(NOT_YOUR_TASK_MESSAGE);

  if (
    change.assigneeId !== undefined &&
    change.assigneeId !== task.assigneeId
  ) {
    const toSelf =
      change.assigneeId !== null && change.assigneeId === actor.employeeId;
    // Unassigning: only your own task, given by yourself.
    const unassignOwn = change.assigneeId === null && isCreator;
    if (!toSelf && !unassignOwn) return deny(NOT_OWNER_MESSAGE);
  }

  // A task nobody gave (older ones have no creator) is all the assignee's.
  if (!isCreator && task.createdById !== null) {
    const dueChanged =
      change.dueDate !== undefined &&
      (change.dueDate?.getTime() ?? null) !== (task.dueDate?.getTime() ?? null);
    const projectChanged =
      change.projectId !== undefined && change.projectId !== task.projectId;
    if (dueChanged || projectChanged) {
      return deny(ONLY_GIVER_DETAILS_MESSAGE);
    }
  }
  return allow;
};

/**
 * May `actor` delete the task? Its creator and the owners may; the
 * assignee only when nobody gave it (an old task without a creator).
 */
export const taskDeleteDecision = (
  actor: TaskActor,
  task: Pick<TaskRef, 'createdById' | 'assigneeId'>,
): TaskDecision => {
  if (actor.canAssign) return allow;
  if (task.createdById !== null && task.createdById === actor.userId) {
    return allow;
  }
  const isAssignee =
    actor.employeeId !== null && task.assigneeId === actor.employeeId;
  if (isAssignee && task.createdById === null) return allow;
  return deny(DELETE_TASK_MESSAGE);
};
