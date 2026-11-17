import { Injectable, NotFoundException } from '@nestjs/common';
import { CustomsRecord, Prisma, StockRole, UserKind } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CustomsRecords, ReleaseState } from './customs.math';
import {
  CustomsRole,
  CustomsUser,
  customsUserSelect,
} from './customs.permissions';

export type Db = Prisma.TransactionClient;

export const day = (date: Date) => date.toISOString().slice(0, 10);
export const toDay = (value: string) => new Date(`${value}T00:00:00Z`);
export const money = (value: Prisma.Decimal | null) =>
  value === null ? null : Number(value);

/** First name, as the page names people ("Besi"). */
export const firstName = (fullName: string) =>
  fullName.trim().split(/\s+/)[0] ?? '';

export interface HistoryEntry {
  record: CustomsRecord;
  recordId: number;
  action: string;
  userId: number | null;
  step?: number | null;
  old?: Prisma.InputJsonValue | null;
  new?: Prisma.InputJsonValue | null;
  reason?: string | null;
}

/**
 * What the customs services share: the caller with their roles, the
 * product lock that makes a check and its write one step, the records the
 * math runs on, the numbers (DRG-…, ZHD-…) and the history.
 */
@Injectable()
export class CustomsStore {
  constructor(private readonly prisma: PrismaService) {}

  /** The caller, read fresh (a role change applies at once). */
  async user(userId: number, db: Db = this.prisma) {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { ...customsUserSelect, fullName: true },
    });
    // The token is valid but the account was deleted.
    if (!user) throw new NotFoundException('Përdoruesi nuk u gjet');
    return user;
  }

  /**
   * SELECT … FOR UPDATE on the product: everything that reads a product's
   * free quantity and then writes takes this first, in the same
   * transaction, so two people can never take the same pieces.
   */
  async lockProduct(tx: Db, productId: number) {
    const rows = await tx.$queryRaw<
      { id: number }[]
    >`SELECT id FROM "Product" WHERE id = ${productId} FOR UPDATE`;
    if (rows.length === 0) throw new NotFoundException('Produkti nuk u gjet');
  }

  /** The records the math runs on: one product's, or all. */
  async records(db: Db, productId?: number): Promise<CustomsRecords> {
    const where = productId === undefined ? {} : { productId };
    const [shipments, reservations, releases] = await Promise.all([
      db.customsShipment.findMany({
        where,
        select: { id: true, productId: true, quantity: true, arrivedOn: true },
      }),
      db.customsReservation.findMany({
        where,
        select: { id: true, productId: true, quantity: true, removedAt: true },
      }),
      db.customsRelease.findMany({
        where,
        select: {
          id: true,
          productId: true,
          quantity: true,
          status: true,
          currentStep: true,
          reservationId: true,
          receivedQuantity: true,
          allocations: {
            select: { shipmentId: true, quantity: true },
            orderBy: { id: 'asc' },
          },
        },
      }),
    ]);
    return {
      shipments: shipments.map((s) => ({ ...s, arrivedOn: day(s.arrivedOn) })),
      reservations: reservations.map((r) => ({
        id: r.id,
        productId: r.productId,
        quantity: r.quantity,
        removed: r.removedAt !== null,
      })),
      releases: releases.map((r) => ({
        ...r,
        status: r.status as ReleaseState,
      })),
    };
  }

  /** Numbers are made one at a time: this waits for the transaction before. */
  private lockNumbers(tx: Db, name: string) {
    return tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${name}))`;
  }

  /** DRG-2026-014: in sequence within the year the goods arrived. */
  async nextShipmentNumber(tx: Db, year: string): Promise<string> {
    await this.lockNumbers(tx, 'customs-shipment-number');
    const prefix = `DRG-${year}-`;
    const last = await tx.customsShipment.findFirst({
      where: { number: { startsWith: prefix } },
      orderBy: { number: 'desc' },
      select: { number: true },
    });
    const next = (Number(last?.number.slice(prefix.length)) || 0) + 1;
    return `${prefix}${String(next).padStart(3, '0')}`;
  }

  /** ZHD-0008: in sequence. */
  async nextReleaseNumber(tx: Db): Promise<string> {
    await this.lockNumbers(tx, 'customs-release-number');
    const rows = await tx.$queryRaw<{ last: number | null }[]>`
      SELECT MAX(CAST(SUBSTRING("number" FROM 5) AS integer)) AS last
      FROM "CustomsRelease"`;
    const next = (rows[0]?.last ?? 0) + 1;
    return `ZHD-${String(next).padStart(4, '0')}`;
  }

  /** One line of the history. Never edited or deleted afterwards. */
  history(tx: Db, entry: HistoryEntry) {
    return tx.customsHistory.create({
      data: {
        record: entry.record,
        recordId: entry.recordId,
        action: entry.action,
        userId: entry.userId,
        step: entry.step ?? null,
        old: entry.old ?? Prisma.JsonNull,
        new: entry.new ?? Prisma.JsonNull,
        reason: entry.reason ?? null,
      },
    });
  }

  /** The active office logins that hold a customs role. */
  async usersWithRole(db: Db, role: CustomsRole): Promise<number[]> {
    const where: Prisma.UserWhereInput =
      role === CustomsRole.FINANCE
        ? { customsFinance: true }
        : {
            stockRole: {
              [CustomsRole.ADMIN]: StockRole.ADMIN,
              [CustomsRole.LOGISTICS]: StockRole.MANAGER,
              [CustomsRole.ENGINEER]: StockRole.REQUESTER,
            }[role],
          };
    const users = await db.user.findMany({
      where: { ...where, active: true, kind: UserKind.STAFF },
      select: { id: true },
    });
    return users.map((u) => u.id);
  }
}

export type LoadedUser = CustomsUser & { fullName: string };
