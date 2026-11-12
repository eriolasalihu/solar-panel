import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { tableLabel } from './undo-labels';

/** Columns that hold an uploaded file's path (undo/restore move the file too). */
export const FILE_COLUMNS = ['storagePath', 'imagePath'];
/**
 * Messages for other people: an undo removes the ones the action created
 * but never blocks on them (someone reading one is not a conflict).
 */
export const SOFT_TABLES = new Set(['Notification']);

export type Db = Prisma.TransactionClient | PrismaService;
export type Json = Record<string, unknown>;

export interface ChangeRowLite {
  id: bigint;
  table: string;
  op: string;
  old: Prisma.JsonValue;
  new: Prisma.JsonValue;
}

/** One record an action touched: how it was before and how it left it. */
export interface Touched {
  table: string;
  key: Json;
  before: Json | null;
  after: Json | null;
}

/** A foreign key: child columns → parent table columns. */
interface ForeignKey {
  parent: string;
  cols: string[];
  refCols: string[];
}

export const q = (name: string) => `"${name.replace(/"/g, '""')}"`;

// The row-level building blocks of undo ("Zhbëj") and the trash ("Koshi"),
// both working from the rows the trigger recorded (scripts/undo-triggers.sql):
// reading an action's rows, the net state of each record, and writing rows
// back in foreign-key rounds inside savepoints.
@Injectable()
export class UndoRows {
  private readonly keys = new Map<string, string[]>();
  private readonly columns = new Map<string, string[]>();
  private foreignKeys: Map<string, ForeignKey[]> | null = null;

  constructor(private readonly prisma: PrismaService) {}

  rowsOf(changeSetId: number) {
    return this.prisma.changeRow.findMany({
      where: { changeSetId },
      orderBy: { id: 'asc' },
      select: { id: true, table: true, op: true, old: true, new: true },
    });
  }

  /**
   * Each record the action touched, with its state before the first change
   * and after the last one (an action may change a record several times).
   * Records it created and deleted again cancel out. Call loadKeys first.
   */
  touched(rows: ChangeRowLite[]): Touched[] {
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
   * Runs each step in a savepoint; a step blocked by a foreign key is tried
   * again after the others. Stops when a round makes no progress.
   */
  async inRounds(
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

  /** Inserts the record as it was before the action. */
  async insert(tx: Prisma.TransactionClient, t: Touched) {
    const n = await tx.$executeRawUnsafe(
      `INSERT INTO ${q(t.table)} SELECT * FROM jsonb_populate_record(NULL::${q(t.table)}, $1::jsonb)`,
      JSON.stringify(t.before),
    );
    return this.one(n, t);
  }

  async update(tx: Prisma.TransactionClient, t: Touched) {
    const cols = (await this.columnsOf(tx, t.table)).map(q).join(', ');
    const n = await tx.$executeRawUnsafe(
      `UPDATE ${q(t.table)} SET (${cols}) = (SELECT ${cols} FROM jsonb_populate_record(NULL::${q(t.table)}, $1::jsonb)) WHERE ${await this.keyWhere(tx, t.table, 2)}`,
      JSON.stringify(t.before),
      JSON.stringify(t.key),
    );
    return this.one(n, t);
  }

  async delete(tx: Prisma.TransactionClient, t: Touched) {
    const n = await tx.$executeRawUnsafe(
      `DELETE FROM ${q(t.table)} WHERE ${await this.keyWhere(tx, t.table, 1)}`,
      JSON.stringify(t.key),
    );
    // A message someone already deleted is fine.
    if (SOFT_TABLES.has(t.table)) return n;
    return this.one(n, t);
  }

  /** The record as it is now (as the trigger stores rows), or null. */
  async current(db: Db, t: Touched, lock: boolean) {
    const rows = await db.$queryRawUnsafe<{ row: Json }[]>(
      `SELECT to_jsonb(t) AS row FROM ${q(t.table)} t WHERE ${await this.keyWhere(db, t.table, 1)}${lock ? ' FOR UPDATE' : ''}`,
      JSON.stringify(t.key),
    );
    return rows[0]?.row ?? null;
  }

  /**
   * `still` for many records of one table in a single query: whether each
   * is still as its `after` (null: still gone). Same order as `items`.
   */
  async stillMany(db: Db, table: string, items: Touched[]) {
    const cols = (await this.keyColumns(db, table)).map(q).join(', ');
    const rows = await db.$queryRawUnsafe<{ ord: bigint; same: boolean }[]>(
      `SELECT k.ord, CASE WHEN jsonb_typeof(k.after) = 'null' THEN c.row IS NULL
                         ELSE c.row IS NOT NULL AND c.row = k.after END AS same
       FROM jsonb_array_elements($1::jsonb) WITH ORDINALITY AS x(e, ord)
       CROSS JOIN LATERAL (SELECT x.ord, x.e->'key' AS key, x.e->'after' AS after) k
       LEFT JOIN LATERAL (
         SELECT to_jsonb(t) AS row FROM ${q(table)} t
         WHERE (${cols}) = (SELECT ${cols} FROM jsonb_populate_record(NULL::${q(table)}, k.key))
       ) c ON true`,
      JSON.stringify(items.map((t) => ({ key: t.key, after: t.after }))),
    );
    const same = new Map(rows.map((r) => [Number(r.ord), r.same]));
    return items.map((_, i) => same.get(i + 1) ?? false);
  }

  /** Compared by Postgres, so numbers and dates match as stored. */
  async equal(db: Db, a: Json, b: Json) {
    const [row] = await db.$queryRawUnsafe<{ same: boolean }[]>(
      'SELECT $1::jsonb = $2::jsonb AS same',
      JSON.stringify(a),
      JSON.stringify(b),
    );
    return row.same;
  }

  keyOf(table: string, image: Json): Json {
    const cols = this.keys.get(table);
    if (!cols) throw new Error(`Undo: primary key of ${table} not loaded`);
    return Object.fromEntries(cols.map((c) => [c, image[c]]));
  }

  /** "("id") = (SELECT "id" FROM jsonb_populate_record(…, $n))". */
  async keyWhere(db: Db, table: string, param: number) {
    const cols = (await this.keyColumns(db, table)).map(q).join(', ');
    return `(${cols}) = (SELECT ${cols} FROM jsonb_populate_record(NULL::${q(table)}, $${param}::jsonb))`;
  }

  async keyColumns(db: Db, table: string) {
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

  async columnsOf(db: Db, table: string) {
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
  async loadKeys(rows: { table: string }[]) {
    for (const table of new Set(rows.map((r) => r.table))) {
      await this.keyColumns(this.prisma, table);
    }
  }

  /** The foreign keys of each table (child table → its parents). */
  async foreignKeysOf(table: string): Promise<ForeignKey[]> {
    if (!this.foreignKeys) {
      const rows = await this.prisma.$queryRawUnsafe<
        { child: string; parent: string; cols: string[]; refCols: string[] }[]
      >(
        `SELECT cl.relname AS child, pl.relname AS parent,
           ARRAY(SELECT a.attname FROM unnest(c.conkey) WITH ORDINALITY k(n, i)
                 JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.n
                 ORDER BY k.i)::text[] AS cols,
           ARRAY(SELECT a.attname FROM unnest(c.confkey) WITH ORDINALITY k(n, i)
                 JOIN pg_attribute a ON a.attrelid = c.confrelid AND a.attnum = k.n
                 ORDER BY k.i)::text[] AS "refCols"
         FROM pg_constraint c
         JOIN pg_class cl ON cl.oid = c.conrelid
         JOIN pg_class pl ON pl.oid = c.confrelid
         JOIN pg_namespace n ON n.oid = cl.relnamespace
         WHERE c.contype = 'f' AND n.nspname = current_schema()`,
      );
      const map = new Map<string, ForeignKey[]>();
      for (const r of rows) {
        const list = map.get(r.child) ?? [];
        list.push({ parent: r.parent, cols: r.cols, refCols: r.refCols });
        map.set(r.child, list);
      }
      this.foreignKeys = map;
    }
    return this.foreignKeys.get(table) ?? [];
  }

  filesOf(row: Json | null): string[] {
    if (!row) return [];
    return FILE_COLUMNS.map((c) => row[c]).filter(
      (v): v is string => typeof v === 'string' && v.length > 0,
    );
  }

  private one(n: number, t: Touched) {
    if (n !== 1) {
      throw new ConflictException(
        `${tableLabel(t.table)} nuk u gjet siç pritej, prandaj veprimi nuk u bë. Asgjë nuk ndryshoi.`,
      );
    }
    return 1;
  }

  isForeignKey(error: unknown) {
    const text = error instanceof Error ? error.message : String(error);
    return /23503|foreign key/i.test(text);
  }
}
