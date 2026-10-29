import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import {
  TAG_SQL,
  undoContext,
  type UndoRequest,
} from '../modules/undo/undo-context';

/** Operations that change rows (everything else only reads). */
const WRITES = new Set([
  'create',
  'createMany',
  'createManyAndReturn',
  'update',
  'updateMany',
  'updateManyAndReturn',
  'upsert',
  'delete',
  'deleteMany',
]);

/** The undo tables themselves are never tagged (they have no trigger). */
const UNDO_MODELS = new Set(['ChangeSet', 'ChangeRow']);

// One shared database client for the whole app.
// Inject it into any service: constructor(private prisma: PrismaService) {}
//
// Undo ("Zhbëj"): while a user's data-changing request is served, every
// write runs in a transaction tagged with that request's ChangeSet id; a
// trigger on each table then records the row before and after (see
// scripts/undo-triggers.sql). Interactive transactions are tagged once when
// they begin ($transaction below); single writes outside one are wrapped by
// the query extension made in PrismaModule (withUndoTagging).
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  //aplikacioni niset -> lidhu me DB
  async onModuleInit() {
    await this.$connect();
  }
  //aplikacioni ndalet -> shkeputu
  async onModuleDestroy() {
    await this.$disconnect();
  }

  /** The request's ChangeSet id, created by its first write. */
  changeSetFor(request: UndoRequest): Promise<number> {
    request.changeSetId ??= this.changeSet
      .create({
        data: {
          userId: request.userId,
          method: request.method,
          path: request.path,
        },
        select: { id: true },
      })
      .then((row) => row.id);
    return request.changeSetId;
  }

  /** A query that tags the transaction it runs in with `changeSetId`. */
  tag(changeSetId: number) {
    return this.$queryRawUnsafe(TAG_SQL, String(changeSetId));
  }

  // Interactive transactions: tag first, then run the caller's work in it.
  // Batch transactions: the tag runs as the first query of the batch.
  // Installed per instance so Prisma's own typing of $transaction stays.
  constructor(options?: Prisma.PrismaClientOptions) {
    super(options);
    const original = this.$transaction.bind(this) as (
      ...args: unknown[]
    ) => Promise<unknown>;
    const tagged = (work: unknown, options?: unknown): Promise<unknown> => {
      const request = undoContext.getStore();
      if (!request) return original(work, options);
      return this.changeSetFor(request).then((id) => {
        if (typeof work === 'function') {
          return original(async (tx: Prisma.TransactionClient) => {
            await tx.$queryRawUnsafe(TAG_SQL, String(id));
            return (work as (t: Prisma.TransactionClient) => unknown)(tx);
          }, options);
        }
        return original(
          [this.tag(id), ...(work as Prisma.PrismaPromise<unknown>[])],
          options,
        ).then((results) => (results as unknown[]).slice(1));
      });
    };
    Object.defineProperty(this, '$transaction', { value: tagged });
  }
}

/**
 * The query extension that tags single writes made outside a transaction
 * (most writes). Inside a transaction (interactive or batch) the tag is
 * already set by PrismaService.$transaction, so the write runs as it is.
 */
export function withUndoTagging(base: PrismaService) {
  return base.$extends({
    query: {
      $allModels: {
        $allOperations(params) {
          const { model, operation, args, query } = params;
          // Prisma passes the transaction (if any) the query runs in; it is
          // not in the public types.
          const internal = (
            params as unknown as {
              __internalParams?: { transaction?: unknown };
            }
          ).__internalParams;
          const request = undoContext.getStore();
          if (
            !request ||
            !WRITES.has(operation) ||
            UNDO_MODELS.has(model) ||
            internal?.transaction
          ) {
            return query(args);
          }
          // A batch of one: $transaction above adds the tag in front.
          return base
            .$transaction([query(args)])
            .then((results) => (results as unknown[])[0]);
        },
      },
    },
  });
}
