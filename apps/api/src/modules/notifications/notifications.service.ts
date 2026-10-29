import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, StockRole } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

// What the app gets: never the userId (it's always the caller's own).
const select = {
  id: true,
  type: true,
  title: true,
  body: true,
  link: true,
  readAt: true,
  createdAt: true,
} satisfies Prisma.NotificationSelect;

/** One message to write; the same text goes to every recipient. */
export interface NotificationInput {
  type: string; // e.g. "STOCK_REQUEST_NEW"
  title: string;
  body?: string | null;
  link?: string | null;
}

// The prisma client or the `tx` of a running transaction, so a notification
// is only kept if the change it talks about is.
type Db = Prisma.TransactionClient;

@Injectable()
export class NotificationsService {
  constructor(private prisma: PrismaService) {}

  // ---------- The bell (the caller's own notifications) ----------

  async list(userId: number) {
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 30,
        select,
      }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);
    return { items, unreadCount };
  }

  async markRead(userId: number, id: number) {
    // Someone else's notification answers 404, the same as a missing one.
    const notification = await this.prisma.notification.findFirst({
      where: { id, userId },
      select,
    });
    if (!notification) throw new NotFoundException('Njoftimi nuk u gjet');
    if (notification.readAt) return notification;
    return this.prisma.notification.update({
      where: { id },
      data: { readAt: new Date() },
      select,
    });
  }

  async markAllRead(userId: number) {
    const { count } = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { updated: count };
  }

  // ---------- Writing (used by other modules) ----------

  async notify(db: Db, userIds: number[], input: NotificationInput) {
    const unique = [...new Set(userIds)];
    if (unique.length === 0) return;
    await db.notification.createMany({
      data: unique.map((userId) => ({
        userId,
        type: input.type,
        title: input.title,
        body: input.body ?? null,
        link: input.link ?? null,
      })),
    });
  }

  /** Every stock MANAGER and ADMIN, except whoever caused the change. */
  async notifyStockManagers(
    db: Db,
    input: NotificationInput,
    exceptUserId?: number | null,
  ) {
    const managers = await db.user.findMany({
      where: {
        stockRole: { in: [StockRole.MANAGER, StockRole.ADMIN] },
        active: true,
        ...(exceptUserId != null && { NOT: { id: exceptUserId } }),
      },
      select: { id: true },
    });
    await this.notify(
      db,
      managers.map((u) => u.id),
      input,
    );
  }
}
