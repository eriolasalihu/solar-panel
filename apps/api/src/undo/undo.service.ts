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
import { PrismaService } from '../prisma/prisma.service';
import { ProjectFilesStorage } from '../projects/project-files.storage';
import { TAG_SQL } from './undo-context';
import { actionLabel, countLabel, recordName, tableLabel } from './undo-labels';

/** How long an action can still be undone. */
const UNDO_DAYS = 7;
const LIST_SIZE = 20;
/** Columns that hold an uploaded file's path (undo moves the file too). */
const FILE_COLUMNS = ['storagePath', 'imagePath'];
/**
 * Messages for other people: an undo removes the ones the action created
 * but never blocks on them (someone reading one is not a conflict).
 */
const SOFT_TABLES = new Set(['Notification']);

type Db = Prisma.TransactionClient | PrismaService;
type Json = Record<string, unknown>;

interface ChangeRowLite {
  id: bigint;
  table: string;
  op: string;
  old: Prisma.JsonValue;
  new: Prisma.JsonValue;
}

/** One record an action touched: how it was before and how it left it. */
interface Touched {
  table: string;
  key: Json;
  before: Json | null;
  after: Json | null;
}

const q = (name: string) => `"${name.replace(/"/g, '""')}"`;

// Undo ("Zhbëj"). A trigger records every row each user action changed
// (prisma/undo-triggers.sql); undo puts those rows back as they were before
// the action — all or nothing, in one transaction — and only when nobody
// changed them since. It never forces: anything unexpected cancels it.
@Injectable()
export class UndoService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(UndoService.name);
  private readonly keys = new Map<string, string[]>();
  private readonly columns = new Map<string, string[]>();
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly files: ProjectFilesStorage,
  ) {}

  // Tables added after the migration get their trigger here; the old trash
  // is emptied every 6 hours.
  async onModuleInit() {
    try {
      await this.prisma.$queryRawUnsafe('SELECT undo_attach_triggers()');
    } catch (error) {
      this.logger.error(
        'Undo is not recording: run prisma/undo-triggers.sql on the database.',
        error instanceof Error ? error.message : error,
      );
    }
    const clean = () =>
      this.files
        .emptyOldTrash()
        .catch((e) => this.logger.warn(`Trash: ${String(e)}`));
    void clean();
    this.timer = setInterval(() => void clean(), 6 * 60 * 60 * 1000);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  // ---------- The list ----------

  async list(userId: number) {
    const sets = await this.prisma.changeSet.findMany({
      where: {
        userId,
        kind: 'ACTION',
        createdAt: { gte: this.since() },
        rows: { some: {} },
      },
      orderBy: { id: 'desc' },
      take: LIST_SIZE,
      select: { id: true, createdAt: true, undoneAt: true },
    });
    const items = await Promise.all(
      sets.map(async (set) => {
        const rows = await this.rowsOf(set.id);
        await this.loadKeys(rows);
        const touched = this.touched(rows);
        // Created and removed again in the same action: nothing to undo.
        if (touched.length === 0) return null;
        const reason = set.undoneAt
          ? 'Ky veprim është zhbërë.'
          : await this.conflict(this.prisma, set.id, touched, false);
        return {
          id: set.id,
          label: actionLabel(rows),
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
    if (!set || set.kind !== 'ACTION') {
      throw new NotFoundException('Veprimi nuk u gjet');
    }
    if (set.userId !== userId) {
      throw new ForbiddenException('Mund të zhbëni vetëm veprimet tuaja.');
    }
    if (set.undoneAt) throw new ConflictException('Ky veprim është zhbërë.');
    if (set.createdAt < this.since()) {
      throw new ConflictException(
        `Veprimi është më i vjetër se ${UNDO_DAYS} ditë dhe nuk mund të zhbëhet.`,
      );
    }
    const rows = await this.rowsOf(id);
    await this.loadKeys(rows);
    const touched = this.touched(rows);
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
          return applied;
        },
        { timeout: 30_000, maxWait: 10_000 },
      );
      await this.moveFiles(touched);
      return { id, label: actionLabel(rows), restored };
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
   * Each record the action touched, with its state before the first change
   * and after the last one (an action may change a record several times).
   * Records it created and deleted again cancel out.
   */
  private touched(rows: ChangeRowLite[]): Touched[] {
    const byKey = new Map<string, Touched>();
    for (const row of rows) {
      const image = (row.new ?? row.old) as Json;
      const key = this.keyOf(row.table, image);
      const id = `${row.table}:${JSON.stringify(key)}`;
      const entry = byKey.get(id) ?? {
        table: row.table,
        key,
        before: (row.op === 'I' ? null : row.old) as Json | null,
        after: null,
      };
      entry.after = (row.op === 'D' ? null : row.new) as Json | null;
      byKey.set(id, entry);
    }
    return [...byKey.values()].filter((t) => t.before || t.after);
  }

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
      const current = await this.current(db, t, lock);
      const same =
        t.after === null
          ? current === null
          : current !== null && (await this.equal(db, current, t.after));
      if (!same) return this.whoChanged(db, setId, t);
    }
    return null;
  }

  /** Back to the state before the action; returns how many records changed. */
  private async putBack(tx: Prisma.TransactionClient, touched: Touched[]) {
    const inserts = touched.filter((t) => t.before && !t.after);
    const updates = touched.filter((t) => t.before && t.after);
    const deletes = touched.filter((t) => !t.before && t.after);
    let applied = 0;
    // Deleted records come back first (others may point to them) and the
    // created ones go last (children before parents). When a record needs
    // another one first, it waits for the next round.
    applied += await this.inRounds(tx, inserts, (t) => this.insert(tx, t));
    for (const t of updates) {
      if (SOFT_TABLES.has(t.table)) continue;
      applied += await this.update(tx, t);
    }
    applied += await this.inRounds(tx, deletes, (t) => this.delete(tx, t));
    return applied;
  }

  /**
   * Runs each step in a savepoint; a step blocked by a foreign key is tried
   * again after the others. Stops when a round makes no progress.
   */
  private async inRounds(
    tx: Prisma.TransactionClient,
    items: Touched[],
    step: (t: Touched) => Promise<number>,
  ) {
    let pending = items;
    let applied = 0;
    while (pending.length) {
      const blocked: Touched[] = [];
      let lastError: unknown = null;
      for (const t of pending) {
        await tx.$executeRawUnsafe('SAVEPOINT undo_step');
        try {
          applied += await step(t);
          await tx.$executeRawUnsafe('RELEASE SAVEPOINT undo_step');
        } catch (error) {
          await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT undo_step');
          if (!this.isForeignKey(error)) throw error;
          blocked.push(t);
          lastError = error;
        }
      }
      if (blocked.length === pending.length) throw lastError;
      pending = blocked;
    }
    return applied;
  }

  private async insert(tx: Prisma.TransactionClient, t: Touched) {
    const n = await tx.$executeRawUnsafe(
      `INSERT INTO ${q(t.table)} SELECT * FROM jsonb_populate_record(NULL::${q(t.table)}, $1::jsonb)`,
      JSON.stringify(t.before),
    );
    return this.one(n, t);
  }

  private async update(tx: Prisma.TransactionClient, t: Touched) {
    const cols = (await this.columnsOf(tx, t.table)).map(q).join(', ');
    const n = await tx.$executeRawUnsafe(
      `UPDATE ${q(t.table)} SET (${cols}) = (SELECT ${cols} FROM jsonb_populate_record(NULL::${q(t.table)}, $1::jsonb)) WHERE ${await this.keyWhere(tx, t.table, 2)}`,
      JSON.stringify(t.before),
      JSON.stringify(t.key),
    );
    return this.one(n, t);
  }

  private async delete(tx: Prisma.TransactionClient, t: Touched) {
    const n = await tx.$executeRawUnsafe(
      `DELETE FROM ${q(t.table)} WHERE ${await this.keyWhere(tx, t.table, 1)}`,
      JSON.stringify(t.key),
    );
    // A message someone already deleted is fine.
    if (SOFT_TABLES.has(t.table)) return n;
    return this.one(n, t);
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
      const current = await this.current(tx, t, false);
      const same =
        t.before === null
          ? current === null
          : current !== null && (await this.equal(tx, current, t.before));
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
      const before = this.filesOf(t.before);
      const after = this.filesOf(t.after);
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

  private rowsOf(changeSetId: number) {
    return this.prisma.changeRow.findMany({
      where: { changeSetId },
      orderBy: { id: 'asc' },
      select: { id: true, table: true, op: true, old: true, new: true },
    });
  }

  /** The record as it is now (as the trigger stores rows), or null. */
  private async current(db: Db, t: Touched, lock: boolean) {
    const rows = await db.$queryRawUnsafe<{ row: Json }[]>(
      `SELECT to_jsonb(t) AS row FROM ${q(t.table)} t WHERE ${await this.keyWhere(db, t.table, 1)}${lock ? ' FOR UPDATE' : ''}`,
      JSON.stringify(t.key),
    );
    return rows[0]?.row ?? null;
  }

  /** Compared by Postgres, so numbers and dates match as stored. */
  private async equal(db: Db, a: Json, b: Json) {
    const [row] = await db.$queryRawUnsafe<{ same: boolean }[]>(
      'SELECT $1::jsonb = $2::jsonb AS same',
      JSON.stringify(a),
      JSON.stringify(b),
    );
    return row.same;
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

  private keyOf(table: string, image: Json): Json {
    const cols = this.keys.get(table);
    if (!cols) throw new Error(`Undo: primary key of ${table} not loaded`);
    return Object.fromEntries(cols.map((c) => [c, image[c]]));
  }

  /** "("id") = (SELECT "id" FROM jsonb_populate_record(…, $n))". */
  private async keyWhere(db: Db, table: string, param: number) {
    const cols = (await this.keyColumns(db, table)).map(q).join(', ');
    return `(${cols}) = (SELECT ${cols} FROM jsonb_populate_record(NULL::${q(table)}, $${param}::jsonb))`;
  }

  private async keyColumns(db: Db, table: string) {
    const known = this.keys.get(table);
    if (known) return known;
    const rows = await db.$queryRawUnsafe<{ name: string }[]>(
      `SELECT a.attname AS name FROM pg_index i
       JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
       WHERE i.indrelid = $1::regclass AND i.indisprimary ORDER BY a.attnum`,
      q(table),
    );
    if (rows.length === 0) throw new Error(`Undo: ${table} has no primary key`);
    const cols = rows.map((r) => r.name);
    this.keys.set(table, cols);
    return cols;
  }

  private async columnsOf(db: Db, table: string) {
    const known = this.columns.get(table);
    if (known) return known;
    const rows = await db.$queryRawUnsafe<{ name: string }[]>(
      `SELECT column_name AS name FROM information_schema.columns
       WHERE table_schema = current_schema() AND table_name = $1
       ORDER BY ordinal_position`,
      table,
    );
    const cols = rows.map((r) => r.name);
    this.columns.set(table, cols);
    return cols;
  }

  /** Loads the primary keys of every table in the rows (before touched()). */
  private async loadKeys(rows: ChangeRowLite[]) {
    for (const table of new Set(rows.map((r) => r.table))) {
      await this.keyColumns(this.prisma, table);
    }
  }

  private filesOf(row: Json | null): string[] {
    if (!row) return [];
    return FILE_COLUMNS.map((c) => row[c]).filter(
      (v): v is string => typeof v === 'string' && v.length > 0,
    );
  }

  private one(n: number, t: Touched) {
    if (n !== 1) {
      throw new ConflictException(
        `${tableLabel(t.table)} nuk u gjet siç pritej, prandaj zhbërja nuk u bë. Asgjë nuk ndryshoi.`,
      );
    }
    return 1;
  }

  private isForeignKey(error: unknown) {
    const text = error instanceof Error ? error.message : String(error);
    return /23503|foreign key/i.test(text);
  }
}
