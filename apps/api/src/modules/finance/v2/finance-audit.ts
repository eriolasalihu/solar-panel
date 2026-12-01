import { Prisma } from '@prisma/client';

// Rule A-8: every create, change, decision and import writes one row here,
// in the same transaction as the change. FinanceAudit is append-only (a
// trigger refuses updates).

export interface FinanceAuditEntry {
  tableName: string;
  rowId: string | number;
  action: string;
  actorId: number | null;
  projectId?: number | null;
  before?: unknown;
  after?: unknown;
  note?: string | null;
}

/** Decimals and dates as plain JSON, so the row reads the same later. */
const toJson = (value: unknown): Prisma.InputJsonValue | undefined =>
  value === undefined
    ? undefined
    : (JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue);

export const financeAudit = (
  tx: Prisma.TransactionClient,
  entry: FinanceAuditEntry,
) =>
  tx.financeAudit.create({
    data: {
      tableName: entry.tableName,
      rowId: String(entry.rowId),
      action: entry.action,
      actorId: entry.actorId,
      projectId: entry.projectId ?? null,
      before: toJson(entry.before),
      after: toJson(entry.after),
      note: entry.note ?? null,
    },
  });
