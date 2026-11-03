import {
  ChecklistState,
  Prisma,
  ProjectStage,
  StockRequestStatus,
} from '@prisma/client';
import { STAGE_BY_KEY } from '../../common/phases';

type Tx = Prisma.TransactionClient;

// The "Materiali" stage's default checklist (common/phases.ts), in order:
// sent, approved, out of the warehouse.
const [SENT, APPROVED, ISSUED] = STAGE_BY_KEY[ProjectStage.MATERIAL].checklist;

/**
 * Ticks the project's "Materiali" checklist from its stock requests, after
 * any request of the project changed:
 * - "Kërkesa për material u dërgua": at least one request is active;
 * - "Materiali u miratua": none still waits and at least one was approved;
 * - "Materiali doli nga depoja": every active request left the warehouse.
 * Active = not rejected or cancelled. Only ticks (a line ticked by hand,
 * or before a newer request, stays); matched by the default labels, so a
 * renamed line is left to the team. Each tick is a history line.
 */
export async function syncMaterialChecklist(
  tx: Tx,
  projectId: number,
  userId: number,
) {
  const requests = await tx.stockRequest.findMany({
    where: {
      projectId,
      status: {
        notIn: [StockRequestStatus.REJECTED, StockRequestStatus.CANCELLED],
      },
    },
    select: { status: true },
  });
  if (requests.length === 0) return;
  const is = (s: StockRequestStatus) => requests.some((r) => r.status === s);
  const due = [SENT];
  if (
    !is(StockRequestStatus.PENDING) &&
    (is(StockRequestStatus.APPROVED) || is(StockRequestStatus.ISSUED))
  ) {
    due.push(APPROVED);
  }
  if (requests.every((r) => r.status === StockRequestStatus.ISSUED)) {
    due.push(ISSUED);
  }

  const items = await tx.projectChecklistItem.findMany({
    where: {
      projectId,
      stage: ProjectStage.MATERIAL,
      label: { in: due },
      state: { not: ChecklistState.DONE },
    },
    select: { id: true, label: true },
  });
  if (items.length === 0) return;
  const now = new Date();
  await tx.projectChecklistItem.updateMany({
    where: { id: { in: items.map((i) => i.id) } },
    data: { state: ChecklistState.DONE, doneAt: now, doneById: userId },
  });
  await tx.projectActivity.createMany({
    data: items.map((i) => ({
      projectId,
      userId,
      text: `U shënua nga stoku: ${i.label}`,
    })),
  });
  await tx.project.update({
    where: { id: projectId },
    data: { updatedAt: now },
  });
}

/**
 * The login of the project's manager (Project.manager is an Employee;
 * User.employeeId links the login), or null.
 */
export async function projectManagerUserId(tx: Tx, projectId: number) {
  const project = await tx.project.findUnique({
    where: { id: projectId },
    select: { managerId: true },
  });
  if (!project?.managerId) return null;
  const user = await tx.user.findUnique({
    where: { employeeId: project.managerId },
    select: { id: true, active: true },
  });
  return user?.active ? user.id : null;
}
