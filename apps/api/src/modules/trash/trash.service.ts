import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, StockRole } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ProjectFilesStorage } from '../../integrations/storage/project-files.storage';
import { TAG_SQL } from '../undo/undo-context';
import {
  actionLabel,
  NOISE,
  recordName,
  tableLabel,
} from '../undo/undo-labels';
import { q, SOFT_TABLES, Touched, UndoRows } from '../undo/undo-rows';

/** How long deleted things stay in the trash ("Koshi"). */
export const TRASH_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const LIST_SIZE = 100;

type Tx = Prisma.TransactionClient;

interface SetLite {
  id: number;
  userId: number | null;
  createdAt: Date;
  undoneAt: Date | null;
  restoredAt: Date | null;
}

const dmy = (d: Date) =>
  d.toISOString().slice(0, 10).split('-').reverse().join('.');
const rowCount = (n: number) =>
  `${n} ${n === 1 ? 'regjistrim' : 'regjistrime'}`;
const named = (t: Touched) => {
  const name = recordName(t.before);
  return `${tableLabel(t.table)}${name ? ` «${name}»` : ''}`;
};
const NOTHING = 'Asgjë nuk ndryshoi.';

// The trash ("Koshi"): every delete of the last 30 days, built on the undo
// record. An action's ChangeSet keeps the full rows it deleted (cascaded
// ones too) and the files of those rows wait in the disk trash. Restoring
// re-inserts exactly those rows — all or nothing, in one transaction that
// is itself recorded (kind RESTORE, so it can be undone) — and brings their
// files back.
/** One deleted action in "Koshi", as the page lists it. */
type TrashItem = {
  id: number;
  label: string;
  detail: string;
  deletedAt: string;
  deletedBy: { id: number; fullName: string } | null;
  expiresAt: string;
  restoredAt: string | null;
  restorable: boolean;
  reason: string | null;
};

@Injectable()
export class TrashService {
  private readonly logger = new Logger(TrashService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly rows: UndoRows,
    private readonly files: ProjectFilesStorage,
  ) {}

  // ---------- The list ----------

  /** Deletions of the last 30 days, newest first; a stock ADMIN sees all. */
  async list(userId: number) {
    const admin = await this.isAdmin(userId);
    const sets = await this.prisma.changeSet.findMany({
      where: {
        kind: 'ACTION',
        createdAt: { gte: this.since() },
        ...(admin ? {} : { userId }),
        rows: { some: { op: 'D', table: { notIn: [...SOFT_TABLES] } } },
      },
      orderBy: { id: 'desc' },
      take: LIST_SIZE,
      select: {
        id: true,
        userId: true,
        createdAt: true,
        undoneAt: true,
        restoredAt: true,
      },
    });
    const userIds = [
      ...new Set(sets.map((s) => s.userId).filter((u) => u !== null)),
    ];
    const users = new Map(
      (userIds.length
        ? await this.prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, fullName: true },
          })
        : []
      ).map((u) => [u.id, u]),
    );
    const items: TrashItem[] = [];
    for (const set of sets) {
      const deleted = await this.deletedOf(set.id);
      if (deleted.length === 0) continue;
      const reason = await this.reasonFor(set, deleted);
      items.push({
        id: set.id,
        label: await this.labelOf(deleted),
        detail: rowCount(deleted.length),
        deletedAt: set.createdAt.toISOString(),
        deletedBy: set.userId !== null ? (users.get(set.userId) ?? null) : null,
        expiresAt: new Date(
          set.createdAt.getTime() + TRASH_DAYS * DAY_MS,
        ).toISOString(),
        restoredAt: set.restoredAt?.toISOString() ?? null,
        restorable: reason === null,
        reason,
      });
    }
    return items;
  }

  // ---------- Restore ----------

  async restore(id: number, userId: number) {
    const set = await this.prisma.changeSet.findUnique({ where: { id } });
    if (!set || set.kind !== 'ACTION') {
      throw new NotFoundException('Nuk u gjet në kosh.');
    }
    if (set.userId !== userId && !(await this.isAdmin(userId))) {
      throw new ForbiddenException(
        'Mund të riktheni vetëm atë që keni fshirë vetë.',
      );
    }
    const deleted = await this.deletedOf(id);
    if (deleted.length === 0)
      throw new NotFoundException('Nuk u gjet në kosh.');
    const early = this.stateReason(set);
    if (early) throw new ConflictException(`${early} ${NOTHING}`);
    const label = await this.labelOf(deleted);
    const relinks = await this.relinksOf(id, deleted);

    // The restore is itself recorded (kind RESTORE), so we can check that
    // it inserted exactly the rows it meant to, and so it can be undone.
    const restoreSet = await this.prisma.changeSet.create({
      data: {
        userId,
        method: 'POST',
        path: `/trash/${id}/restore`,
        kind: 'RESTORE',
        undoOfId: id,
      },
    });
    try {
      const restored = await this.prisma.$transaction(
        async (tx) => {
          await tx.$queryRawUnsafe(TAG_SQL, String(restoreSet.id));
          // Lock the action: two restores of it can't run side by side.
          await tx.$queryRawUnsafe(
            'SELECT id FROM "ChangeSet" WHERE id = $1 FOR UPDATE',
            id,
          );
          const locked = await tx.changeSet.findUniqueOrThrow({
            where: { id },
          });
          const reason = this.stateReason(locked);
          if (reason) throw new ConflictException(`${reason} ${NOTHING}`);
          for (const t of deleted) {
            if (await this.rows.current(tx, t, true)) {
              throw new ConflictException(
                `${named(t)} ekziston përsëri, prandaj nuk u rikthye. ${NOTHING}`,
              );
            }
          }
          // Parents before children: a row whose parent isn't back yet
          // waits for the next round; a parent that is gone for good fails.
          let applied = await this.rows.inRounds(tx, deleted, (t) =>
            this.rows.insert(tx, t),
          );
          applied += await this.relink(tx, relinks);
          const recorded = await tx.changeRow.count({
            where: { changeSetId: restoreSet.id },
          });
          if (recorded !== applied) {
            throw new ConflictException(
              `Rikthimi do të prekte edhe të dhëna të tjera, prandaj nuk u bë. ${NOTHING}`,
            );
          }
          await tx.changeSet.update({
            where: { id },
            data: { restoredAt: new Date(), restoredById: userId },
          });
          return deleted.length;
        },
        { timeout: 30_000, maxWait: 10_000 },
      );
      await this.restoreFiles(id, deleted);
      return { id, label, restored };
    } catch (error) {
      // Rolled back: the restore record has no rows, remove it.
      await this.prisma.changeSet
        .delete({ where: { id: restoreSet.id } })
        .catch(() => undefined);
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        this.logger.warn(
          `Restore ${id} refused: ${error.code} ${error.message}`,
        );
        throw new ConflictException(
          /23505/.test(error.message)
            ? `Nuk u rikthye: një regjistrim me të njëjtin emër ose kod ekziston tashmë. ${NOTHING}`
            : `Nuk u rikthye, sepse ajo ku bënte pjesë nuk ekziston më. ${NOTHING}`,
        );
      }
      throw error;
    }
  }

  // ---------- Steps ----------

  /**
   * The rows the action deleted for good (their state at its end is
   * deleted). Tables it also inserted into are left out: that was a
   * replace (e.g. a shipment's lines), not a delete.
   */
  private async deletedOf(setId: number): Promise<Touched[]> {
    const rows = await this.rows.rowsOf(setId);
    await this.rows.loadKeys(rows);
    const touched = this.rows.touched(rows);
    const inserted = new Set(
      touched.filter((t) => !t.before && t.after).map((t) => t.table),
    );
    return touched.filter(
      (t) =>
        t.before &&
        !t.after &&
        !SOFT_TABLES.has(t.table) &&
        !inserted.has(t.table),
    );
  }

  /**
   * "Fshiu projektin «Hala»": the main deleted row is the first one that
   * doesn't belong to another deleted row (cascaded children do), skipping
   * the activity log and the like.
   */
  private async labelOf(deleted: Touched[]) {
    const roots: Touched[] = [];
    for (const t of deleted) {
      if (!(await this.parentOf(t, deleted))) roots.push(t);
    }
    const main =
      roots.find((t) => !NOISE.has(t.table)) ??
      deleted.find((t) => !NOISE.has(t.table)) ??
      deleted[0];
    return actionLabel([
      { table: main.table, op: 'D', old: main.before, new: null },
    ]);
  }

  /** The deleted row this one pointed to (by a foreign key), if any. */
  private async parentOf(t: Touched, deleted: Touched[]) {
    const fks = await this.rows.foreignKeysOf(t.table);
    const row = t.before!;
    return deleted.find(
      (p) =>
        p !== t &&
        fks.some(
          (fk) =>
            fk.parent === p.table &&
            fk.cols.every(
              (c, i) =>
                row[c] !== null &&
                row[c] !== undefined &&
                String(row[c]) === String(p.before![fk.refCols[i]]),
            ),
        ),
    );
  }

  /** Why it can't be restored, from the action alone (null = maybe can). */
  private stateReason(set: SetLite) {
    if (set.restoredAt) return `U rikthye më ${dmy(set.restoredAt)}.`;
    if (set.undoneAt) return 'Ky veprim është zhbërë: të dhënat janë kthyer.';
    if (set.createdAt < this.since())
      return `Ka kaluar afati ${TRASH_DAYS} ditë.`;
    return null;
  }

  private async reasonFor(set: SetLite, deleted: Touched[]) {
    const early = this.stateReason(set);
    if (early) return early;
    for (const t of deleted) {
      if (await this.rows.current(this.prisma, t, false))
        return `${named(t)} ekziston përsëri.`;
    }
    return null;
  }

  /**
   * Rows the delete unlinked (ON DELETE SET NULL, e.g. a project's tasks)
   * that nobody changed since: they are linked back to the restored rows.
   */
  private async relinksOf(setId: number, deleted: Touched[]) {
    const rows = await this.rows.rowsOf(setId);
    const updated = this.rows
      .touched(rows)
      .filter((t) => t.before && t.after && !SOFT_TABLES.has(t.table));
    const relinks: { t: Touched; cols: string[] }[] = [];
    for (const t of updated) {
      const fks = await this.rows.foreignKeysOf(t.table);
      const before = t.before!;
      const after = t.after!;
      const changed = Object.keys(before).filter(
        (c) => JSON.stringify(before[c]) !== JSON.stringify(after[c]),
      );
      if (changed.length === 0) continue;
      // Every change must be a link to a deleted row set to null.
      const ok = changed.every(
        (c) =>
          after[c] === null &&
          fks.some(
            (fk) =>
              fk.cols.length === 1 &&
              fk.cols[0] === c &&
              deleted.some(
                (d) =>
                  d.table === fk.parent &&
                  String(d.before![fk.refCols[0]]) === String(before[c]),
              ),
          ),
      );
      if (ok) relinks.push({ t, cols: changed });
    }
    return relinks;
  }

  private async relink(tx: Tx, relinks: { t: Touched; cols: string[] }[]) {
    let applied = 0;
    for (const { t, cols } of relinks) {
      const current = await this.rows.current(tx, t, true);
      // Gone or changed since: leave it as it is now.
      if (!current || !(await this.rows.equal(tx, current, t.after!))) continue;
      const list = cols.map(q).join(', ');
      applied += await tx.$executeRawUnsafe(
        `UPDATE ${q(t.table)} SET (${list}) = (SELECT ${list} FROM jsonb_populate_record(NULL::${q(t.table)}, $1::jsonb)) WHERE ${await this.rows.keyWhere(tx, t.table, 2)}`,
        JSON.stringify(t.before),
        JSON.stringify(t.key),
      );
    }
    return applied;
  }

  /** After the commit: the files of the restored rows, from the disk trash. */
  private async restoreFiles(setId: number, deleted: Touched[]) {
    for (const t of deleted) {
      for (const path of this.rows.filesOf(t.before)) {
        const back = await this.files.restoreFromTrash(path);
        if (!back)
          this.logger.warn(`Restore ${setId}: file not in trash: ${path}`);
      }
    }
  }

  // ---------- Helpers ----------

  private since() {
    return new Date(Date.now() - TRASH_DAYS * DAY_MS);
  }

  private async isAdmin(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { stockRole: true },
    });
    return user?.stockRole === StockRole.ADMIN;
  }
}
