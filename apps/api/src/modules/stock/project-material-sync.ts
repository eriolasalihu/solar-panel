import {
  ChecklistState,
  Prisma,
  ShipmentStatus,
  StockRequestStatus,
} from '@prisma/client';

type Tx = Prisma.TransactionClient;

/**
 * Ticks the project's stage 3 Materiali steps from the stock, after any of
 * its stock requests or shipments changed:
 * - 3.1 Kontrolli me stokun: the project asked for material and the stock
 *   manager decided every request (none waits);
 * - 3.2 Porosia nga Kina: a shipment for the project was ordered (straight
 *   to its site, or a part of a container sent on to it);
 * - 3.3 Dërgesa: every such shipment arrived;
 * - 3.4 Mbërritja në depo: the material is in hand: every request left the
 *   warehouse and every shipment arrived.
 * Active = not rejected or cancelled. Only ticks (a step ticked by hand
 * stays; one that doesn't apply, e.g. no order from China, is ticked by
 * the team). Each tick is a history line.
 */
export async function syncMaterialChecklist(
  tx: Tx,
  projectId: number,
  userId: number,
) {
  const [requests, shipments] = await Promise.all([
    tx.stockRequest.findMany({
      where: {
        projectId,
        status: {
          notIn: [StockRequestStatus.REJECTED, StockRequestStatus.CANCELLED],
        },
      },
      select: { status: true },
    }),
    tx.shipment.findMany({
      where: { projectId, status: { not: ShipmentStatus.CANCELLED } },
      select: { status: true },
    }),
  ]);
  if (requests.length === 0 && shipments.length === 0) return;
  const arrived = shipments.every((x) => x.status === ShipmentStatus.RECEIVED);
  const issued = requests.every((r) => r.status === StockRequestStatus.ISSUED);

  const due: string[] = [];
  if (
    requests.length > 0 &&
    !requests.some((r) => r.status === StockRequestStatus.PENDING)
  ) {
    due.push('3.1');
  }
  if (shipments.length > 0) due.push('3.2');
  if (shipments.length > 0 && arrived) due.push('3.3');
  if (arrived && issued) due.push('3.4');
  if (due.length === 0) return;

  const items = await tx.projectChecklistItem.findMany({
    where: {
      projectId,
      code: { in: due },
      state: { not: ChecklistState.DONE },
    },
    select: { id: true, code: true, label: true },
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
      text: `U shënua nga stoku: ${i.code} ${i.label}`,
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
