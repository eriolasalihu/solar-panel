import { StockRole } from '@prisma/client';
import { OWNER_ROLE } from '../../common/company-roles';
import {
  canAssignTasks,
  DELETE_TASK_MESSAGE,
  NOT_OWNER_MESSAGE,
  NOT_YOUR_TASK_MESSAGE,
  ONLY_GIVER_DETAILS_MESSAGE,
  TaskActor,
  taskAssignDecision,
  taskDeleteDecision,
  taskEditDecision,
  TaskRef,
} from './task-access';

// Users 1 (owner, employee 10), 2 (Rroni, employee 20), 3 (Agoni, employee 30).
const owner: TaskActor = { userId: 1, employeeId: 10, canAssign: true };
const rroni: TaskActor = { userId: 2, employeeId: 20, canAssign: false };
const agoni: TaskActor = { userId: 3, employeeId: 30, canAssign: false };

const due = new Date('2026-10-20T00:00:00Z');
const task = (over: Partial<TaskRef> = {}): TaskRef => ({
  createdById: 1,
  assigneeId: 20,
  dueDate: due,
  projectId: 5,
  ...over,
});
const ok = { ok: true };
const no = (message: string) => ({ ok: false, message });

describe('canAssignTasks', () => {
  it('owners and admins, nobody else', () => {
    const u = (stockRole: StockRole, role: string | null) => ({
      stockRole,
      employee: role === null ? null : { role },
    });
    expect(canAssignTasks(u(StockRole.VIEWER, OWNER_ROLE))).toBe(true);
    expect(canAssignTasks(u(StockRole.ADMIN, null))).toBe(true);
    expect(canAssignTasks(u(StockRole.MANAGER, 'Inxhinier'))).toBe(false);
  });
});

describe('taskAssignDecision (new tasks, meeting items)', () => {
  it('anyone may take a task or leave it unassigned', () => {
    expect(taskAssignDecision(rroni, 20)).toEqual(ok);
    expect(taskAssignDecision(rroni, null)).toEqual(ok);
    expect(taskAssignDecision(rroni, undefined)).toEqual(ok);
  });

  it('giving it to someone else is the owners’ call', () => {
    expect(taskAssignDecision(rroni, 30)).toEqual(no(NOT_OWNER_MESSAGE));
    expect(taskAssignDecision(owner, 30)).toEqual(ok);
  });

  it('a login without a person may only leave it unassigned', () => {
    const loose: TaskActor = { userId: 9, employeeId: null, canAssign: false };
    expect(taskAssignDecision(loose, null)).toEqual(ok);
    expect(taskAssignDecision(loose, 20)).toEqual(no(NOT_OWNER_MESSAGE));
  });
});

describe('taskEditDecision', () => {
  it('owners may change anything', () => {
    expect(
      taskEditDecision(owner, task({ createdById: 2 }), {
        assigneeId: 30,
        dueDate: null,
        projectId: null,
      }),
    ).toEqual(ok);
  });

  it('someone else’s task is not yours to edit', () => {
    expect(taskEditDecision(agoni, task(), {})).toEqual(
      no(NOT_YOUR_TASK_MESSAGE),
    );
  });

  it('the assignee may change title, notes and done (no assignee change)', () => {
    expect(taskEditDecision(rroni, task(), {})).toEqual(ok);
    // The form sends the same values back: not a change.
    expect(
      taskEditDecision(rroni, task(), {
        assigneeId: 20,
        dueDate: new Date(due.getTime()),
        projectId: 5,
      }),
    ).toEqual(ok);
  });

  it('the assignee may not pass it on or drop it', () => {
    expect(taskEditDecision(rroni, task(), { assigneeId: 30 })).toEqual(
      no(NOT_OWNER_MESSAGE),
    );
    expect(taskEditDecision(rroni, task(), { assigneeId: null })).toEqual(
      no(NOT_OWNER_MESSAGE),
    );
  });

  it('the assignee keeps the deadline and project the giver set', () => {
    expect(taskEditDecision(rroni, task(), { dueDate: null })).toEqual(
      no(ONLY_GIVER_DETAILS_MESSAGE),
    );
    expect(taskEditDecision(rroni, task(), { projectId: 6 })).toEqual(
      no(ONLY_GIVER_DETAILS_MESSAGE),
    );
  });

  it('an older task without a creator is all the assignee’s', () => {
    expect(
      taskEditDecision(rroni, task({ createdById: null }), { dueDate: null }),
    ).toEqual(ok);
    expect(
      taskEditDecision(rroni, task({ createdById: null }), { assigneeId: 30 }),
    ).toEqual(no(NOT_OWNER_MESSAGE));
  });

  it('your own task: unassign it, take it back, but not give it away', () => {
    const own = task({ createdById: 2, assigneeId: 20 });
    expect(taskEditDecision(rroni, own, { assigneeId: null })).toEqual(ok);
    expect(taskEditDecision(rroni, own, { dueDate: null })).toEqual(ok);
    expect(taskEditDecision(rroni, own, { assigneeId: 30 })).toEqual(
      no(NOT_OWNER_MESSAGE),
    );
    const unassigned = task({ createdById: 2, assigneeId: null });
    expect(taskEditDecision(rroni, unassigned, { assigneeId: 20 })).toEqual(ok);
  });

  it('a non-owner may not take a task someone else gave to another', () => {
    expect(taskEditDecision(agoni, task(), { assigneeId: 30 })).toEqual(
      no(NOT_YOUR_TASK_MESSAGE),
    );
  });
});

describe('taskDeleteDecision', () => {
  it('the giver and the owners may delete', () => {
    expect(taskDeleteDecision(owner, task({ createdById: 2 }))).toEqual(ok);
    expect(
      taskDeleteDecision(rroni, task({ createdById: 2, assigneeId: 30 })),
    ).toEqual(ok);
  });

  it('the assignee only when nobody gave it', () => {
    expect(taskDeleteDecision(rroni, task())).toEqual(no(DELETE_TASK_MESSAGE));
    expect(taskDeleteDecision(rroni, task({ createdById: null }))).toEqual(ok);
  });

  it('nobody else', () => {
    expect(taskDeleteDecision(agoni, task())).toEqual(no(DELETE_TASK_MESSAGE));
  });
});
