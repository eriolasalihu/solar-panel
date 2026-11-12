import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import {
  ProjectFilesStorage,
  TRASH_KEEP_DAYS,
} from '../../integrations/storage/project-files.storage';
import { TAG_SQL } from './undo-context';
import { actionLabel, countLabel, recordName, tableLabel } from './undo-labels';
import { Db, SOFT_TABLES, Touched, UndoRows } from './undo-rows';

/** How long an action can still be undone. */
const UNDO_DAYS = 7;
const LIST_SIZE = 20;
/** What the undo list shows: user actions and restores from the trash. */
const UNDOABLE_KINDS = ['ACTION', 'RESTORE'];

// Undo ("Zhbëj"). A trigger records every row each user action changed
// (scripts/undo-triggers.sql); undo puts those rows back as they were before
// the action — all or nothing, in one transaction — and only when nobody
// changed them since. It never forces: anything unexpected cancels it.
// A restore from the trash (kind RESTORE) can be undone the same way: its
// rows go again and the trash item can be restored again.
@Injectable()
export class UndoService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(UndoService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly files: ProjectFilesStorage,
    private readonly rows: UndoRows,
  ) {}

  // Tables added after the migration get their trigger here; every 6 hours
  // the old trash is emptied and the history older than the trash's 30 days
  // is deleted (nothing can be undone or restored from it any more).
  async onModuleInit() {
    try {
      await this.prisma.$queryRawUnsafe('SELECT undo_attach_triggers()');
    } catch (error) {
      this.logger.error(
        'Undo is not recording: run scripts/undo-triggers.sql on the database.',
        error instanceof Error ? error.message : error,
      );
    }
    const clean = async () => {
      await this.files
        .emptyOldTrash()
        .catch((e) => this.logger.warn(`Trash: ${String(e)}`));
      await this.forgetOldHistory().catch((e) =>
        this.logger.warn(`History: ${String(e)}`),
      );
    };
    void clean();
    this.timer = setInterval(() => void clean(), 6 * 60 * 60 * 1000);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  /** Deletes actions (and their rows) older than the trash keeps them. */
  private async forgetOldHistory() {
    const before = new Date(Date.now() - TRASH_KEEP_DAYS * 24 * 60 * 60 * 1000);
    const { count } = await this.prisma.changeSet.deleteMany({
      where: { createdAt: { lt: before } },
    });
    if (count) this.logger.log(`History: forgot ${count} old actions`);
  }

  // ---------- The list ----------

  async list(userId: number) {
    const sets = await this.prisma.changeSet.findMany({
      where: {
        userId,
        kind: { in: UNDOABLE_KINDS },
        createdAt: { gte: this.since() },
        rows: { some: {} },
      },
      orderBy: { id: 'desc' },
      take: LIST_SIZE,
      select: {
        id: true,
        kind: true,
        createdAt: true,
        undoneAt: true,
        restoredAt: true,
        // In the same query (a join), not one query per action: the list
        // opens with every page.
        rows: {
          orderBy: { id: 'asc' },
          select: { id: true, table: true, op: true, old: true, new: true },
        },
      },
    });
    const rowsBySet = new Map(sets.map((set) => [set.id, set.rows]));
    await this.rows.loadKeys(sets.flatMap((set) => set.rows));
    const touchedBySet = new Map(
      sets.map((set) => [
        set.id,
        this.rows.touched(rowsBySet.get(set.id) ?? []),
      ]),
    );
    // Is each record still as its action left it? One query per table for
    // the whole list (undo itself checks again, under a lock).
    const open = sets.filter((set) => !set.undoneAt && !set.restoredAt);
    const checks = open.flatMap((set) =>
      (touchedBySet.get(set.id) ?? [])
        .filter((t) => !SOFT_TABLES.has(t.table))
        .map((t) => ({ setId: set.id, t })),
    );
    const byTable = new Map<string, typeof checks>();
    for (const check of checks) {
      byTable.set(check.t.table, [
        ...(byTable.get(check.t.table) ?? []),
        check,
      ]);
    }
    const changed = new Map<number, Touched>();
    await Promise.all(
      [...byTable].map(async ([table, list]) => {
        const same = await this.rows.stillMany(
          this.prisma,
          table,
          list.map((c) => c.t),
        );
        list.forEach((c, i) => {
          if (!same[i] && !changed.has(c.setId)) changed.set(c.setId, c.t);
        });
      }),
    );
    const items = await Promise.all(
      sets.map(async (set) => {
        const rows = rowsBySet.get(set.id) ?? [];
        const touched = touchedBySet.get(set.id) ?? [];
        // Created and removed again in the same action: nothing to undo.
        if (touched.length === 0) return null;
        const hit = changed.get(set.id);
        const reason = set.undoneAt
          ? 'Ky veprim është zhbërë.'
          : set.restoredAt
            ? RESTORED_REASON
            : hit
              ? await this.whoChanged(this.prisma, set.id, hit)
              : null;
        return {
          id: set.id,
          label: labelOf(set.kind, rows),
          detail: countLabel(touched.length),
          createdAt: set.createdAt.toISOString(),
          undoneAt: set.undoneAt?.toISOString() ?? null,
          undoable: !set.undoneAt && reason === null,
          reason: set.undoneAt ? null : reason,
        };
      }),
    );
    return items.filter((item) => item !== null);
  }

  // ---------- Undo ----------

  async undo(id: number, userId: number) {
    const set = await this.prisma.changeSet.findUnique({ where: { id } });
    if (!set || !UNDOABLE_KINDS.includes(set.kind)) {
      throw new NotFoundException('Veprimi nuk u gjet');
    }
    if (set.userId !== userId) {
      throw new ForbiddenException('Mund të zhbëni vetëm veprimet tuaja.');
    }
    if (set.undoneAt) throw new ConflictException('Ky veprim është zhbërë.');
    if (set.restoredAt) throw new ConflictException(RESTORED_REASON);
    if (set.createdAt < this.since()) {
      throw new ConflictException(
        `Veprimi është më i vjetër se ${UNDO_DAYS} ditë dhe nuk mund të zhbëhet.`,
      );
    }
    const rows = await this.rows.rowsOf(id);
    await this.rows.loadKeys(rows);
    const touched = this.rows.touched(rows);
    if (touched.length === 0) {
      throw new ConflictException('Ky veprim nuk ndryshoi asgjë.');
    }

    // The undo is itself recorded (kind UNDO), so we can check below that
    // it changed exactly the records it meant to and nothing else.
    const undoSet = await this.prisma.changeSet.create({
      data: {
        userId,
        method: 'POST',
        path: `/undo/${id}`,
        kind: 'UNDO',
        undoOfId: id,
      },
    });
    try {
      const restored = await this.prisma.$transaction(
        async (tx) => {
          await tx.$queryRawUnsafe(TAG_SQL, String(undoSet.id));
          const reason = await this.conflict(tx, id, touched, true);
          if (reason) throw new ConflictException(reason);
          const applied = await this.putBack(tx, touched);
          await this.verify(tx, undoSet.id, touched, applied);
          await tx.changeSet.update({
            where: { id },
            data: { undoneAt: new Date(), undoneById: userId },
          });
          // Undoing a restore: the trash item can be restored again.
          if (set.kind === 'RESTORE' && set.undoOfId !== null) {
            await tx.changeSet.update({
              where: { id: set.undoOfId },
              data: { restoredAt: null, restoredById: null },
            });
          }
          return applied;
        },
        { timeout: 30_000, maxWait: 10_000 },
      );
      await this.moveFiles(touched);
      return { id, label: labelOf(set.kind, rows), restored };
    } catch (error) {
      // Rolled back: the undo record has no rows, remove it.
      await this.prisma.changeSet
        .delete({ where: { id: undoSet.id } })
        .catch(() => undefined);
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        this.logger.warn(`Undo ${id} refused: ${error.code} ${error.message}`);
        throw new ConflictException(
          /23505/.test(error.message)
            ? 'Zhbërja nuk u bë: një regjistrim me të njëjtin emër ose kod ekziston tashmë. Asgjë nuk ndryshoi.'
            : 'Zhbërja nuk u bë, sepse të dhënat janë lidhur ndërkohë me të tjera. Asgjë nuk ndryshoi.',
        );
      }
      throw error;
    }
  }

  // ---------- Steps ----------

  /**
   * Why the action can't be undone now (null = it can): a record it touched
   * is no longer as the action left it. With `lock`, the records are locked
   * until the transaction ends, so nobody can change them in between.
   */
  private async conflict(
    db: Db,
    setId: number,
    touched: Touched[],
    lock: boolean,
  ): Promise<string | null> {
    for (const t of touched) {
      if (SOFT_TABLES.has(t.table)) continue;
      const current = await this.rows.current(db, t, lock);
      const same =
        t.after === null
          ? current === null
          : current !== null && (await this.rows.equal(db, current, t.after));
      if (!same) return this.whoChanged(db, setId, t);
    }
    return null;
  }

  /** Back to the state before the action; returns how many records changed. */
  private async putBack(tx: Prisma.TransactionClient, touched: Touched[]) {
    const inserts = touched.filter((t) => t.before && !t.after);
    const updates = touched.filter((t) => t.before && t.after);
    // Newest first: children were created after their parents, and deleting
    // a parent first would cascade into them.
    const deletes = touched.filter((t) => !t.before && t.after).reverse();
    let applied = 0;
    // Deleted records come back first (others may point to them) and the
    // created ones go last (children before parents). When a record needs
    // another one first, it waits for the next round.
    applied += await this.rows.inRounds(tx, inserts, (t) =>
      this.rows.insert(tx, t),
    );
    for (const t of updates) {
      if (SOFT_TABLES.has(t.table)) continue;
      applied += await this.rows.update(tx, t);
    }
    applied += await this.rows.inRounds(tx, deletes, (t) =>
      this.rows.delete(tx, t),
    );
    return applied;
  }

  /**
   * The undo must have changed exactly the records it put back: if the
   * database cascaded into anything else, or a record isn't exactly as it
   * was before the action, everything is rolled back.
   */
  private async verify(
    tx: Prisma.TransactionClient,
    undoSetId: number,
    touched: Touched[],
    applied: number,
  ) {
    const recorded = await tx.changeRow.count({
      where: { changeSetId: undoSetId },
    });
    if (recorded !== applied) {
      throw new ConflictException(
        'Zhbërja do të prekte edhe të dhëna të tjera që janë shtuar më pas, prandaj nuk u bë. Asgjë nuk ndryshoi.',
      );
    }
    for (const t of touched) {
      if (SOFT_TABLES.has(t.table)) continue;
      const current = await this.rows.current(tx, t, false);
      const same =
        t.before === null
          ? current === null
          : current !== null && (await this.rows.equal(tx, current, t.before));
      if (!same) {
        throw new ConflictException(
          `${tableLabel(t.table)} nuk u kthye dot siç ishte, prandaj zhbërja nuk u bë. Asgjë nuk ndryshoi.`,
        );
      }
    }
  }

  /** After the commit: files of records put back return, the others go. */
  private async moveFiles(touched: Touched[]) {
    for (const t of touched) {
      const before = this.rows.filesOf(t.before);
      const after = this.rows.filesOf(t.after);
      for (const path of before) {
        if (after.includes(path)) continue;
        const back = await this.files.restoreFromTrash(path);
        if (!back) this.logger.warn(`Undo: file not in trash: ${path}`);
      }
      for (const path of after) {
        if (!before.includes(path)) await this.files.toTrash(path);
      }
    }
  }

  // ---------- Helpers ----------

  private since() {
    return new Date(Date.now() - UNDO_DAYS * 24 * 60 * 60 * 1000);
  }

  /** "Rroni e ndryshoi më pas" — who changed a record after the action. */
  private async whoChanged(db: Db, setId: number, t: Touched) {
    const label = `${tableLabel(t.table)}${recordName(t.after ?? t.before) ? ` «${recordName(t.after ?? t.before)}»` : ''}`;
    const keyJson = JSON.stringify(t.key);
    const later = await db.$queryRawUnsafe<
      { userId: number | null; fullName: string | null; kind: string }[]
    >(
      `SELECT s."userId", u."fullName", s.kind
       FROM "ChangeRow" r JOIN "ChangeSet" s ON s.id = r."changeSetId"
       LEFT JOIN "User" u ON u.id = s."userId"
       WHERE r."table" = $1 AND r."changeSetId" > $2 AND s."undoneAt" IS NULL
         AND (r.new @> $3::jsonb OR r.old @> $3::jsonb)
       ORDER BY r.id DESC LIMIT 1`,
      t.table,
      setId,
      keyJson,
    );
    const by = later[0];
    const owner = await db.changeSet.findUnique({
      where: { id: setId },
      select: { userId: true },
    });
    if (by && by.userId === owner?.userId && by.kind === 'ACTION') {
      return `${label} u ndryshua nga një veprim juaj më i ri: zhbëjeni atë më parë.`;
    }
    if (by?.fullName) return `${label} u ndryshua më pas nga ${by.fullName}.`;
    return `${label} është ndryshuar më pas.`;
  }
}

const RESTORED_REASON =
  'Të dhënat e këtij veprimi u rikthyen nga koshi: zhbëni rikthimin më parë.';

/** "Riktheu shënimin «…»" for a restore, else the action's own label. */
const labelOf = (kind: string, rows: Parameters<typeof actionLabel>[0]) =>
  kind === 'RESTORE' ? actionLabel(rows, 'Riktheu') : actionLabel(rows);
