import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { assertConfirmed } from '../../common/confirm';
import {
  Prisma,
  ShipmentStatus,
  StockMovementType,
  StockRole,
  StockUnit,
} from '@prisma/client';
import { format } from 'date-fns';
import { trimToNull } from '../../common/normalize';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../../database/prisma.service';
import {
  CreateShipmentDto,
  DeliverShipmentDto,
  ReceiveShipmentDto,
  ShipmentLineDto,
  SiteSplitDto,
  UpdateShipmentDto,
} from './dto/shipment.dto';
import {
  ProductImagesService,
  productRefSelect,
} from './product-images.service';
import {
  projectManagerUserId,
  syncMaterialChecklist,
} from './project-material-sync';
import { StockLedgerService } from './stock-ledger.service';
import { day, pastOrToday, qty, toDay } from './stock.utils';

const include = {
  supplier: { select: { id: true, name: true } },
  project: { select: { id: true, title: true, managerId: true } },
  receivedBy: { select: { id: true, fullName: true } },
  splitFrom: { select: { id: true, name: true } },
  // The parts sent on to sites when it arrived.
  splitTo: {
    orderBy: { id: 'asc' },
    select: {
      id: true,
      status: true,
      project: { select: { id: true, title: true } },
      lines: {
        orderBy: { id: 'asc' },
        select: {
          quantity: true,
          product: { select: { id: true, name: true, unit: true } },
        },
      },
    },
  },
  lines: {
    orderBy: { id: 'asc' },
    select: {
      id: true,
      quantity: true,
      product: { select: productRefSelect },
    },
  },
} satisfies Prisma.ShipmentInclude;

type ShipmentRow = Prisma.ShipmentGetPayload<{ include: typeof include }>;
type Tx = Prisma.TransactionClient;

/** Who is looking: decides whether they may mark a shipment as arrived. */
interface Viewer {
  stockRole: StockRole;
  employeeId: number | null;
}

/**
 * Who may mark it as arrived. Into the depot: the admins (the owners), as
 * before. Straight to a site: the project's manager, or an admin when the
 * project has no manager or they are away.
 */
const mayReceive = (s: ShipmentRow, viewer: Viewer) =>
  s.status === ShipmentStatus.IN_TRANSIT &&
  (viewer.stockRole === StockRole.ADMIN ||
    (s.project !== null &&
      viewer.employeeId !== null &&
      s.project.managerId === viewer.employeeId));

const toResponse = (
  s: ShipmentRow,
  images: ProductImagesService,
  viewer: Viewer,
) => ({
  id: s.id,
  name: s.name,
  origin: s.origin,
  supplier: s.supplier,
  // Set: straight to this project's site, never into the depot.
  project: s.project && { id: s.project.id, title: s.project.title },
  expectedAt: day(s.expectedAt),
  status: s.status,
  receivedAt: s.receivedAt ? day(s.receivedAt) : null,
  receivedBy: s.receivedBy,
  // A site's part of another shipment, split off when that one arrived…
  splitFrom: s.splitFrom,
  // …and, on that one, where its parts went.
  sentToSites: s.splitTo,
  canReceive: mayReceive(s, viewer),
  notes: s.notes,
  lines: s.lines.map((l) => ({ ...l, product: images.view(l.product) })),
  createdAt: s.createdAt,
});

/** Where a shipment's news opens: its own tab on the stock page. */
const linkFor = (s: { projectId: number | null }) =>
  s.projectId === null ? '/stock?tab=shipments' : '/stock?tab=site';

// Goods on the way. To the depot they count as "në rrugë" until received,
// and receiving writes one IN movement per line. Straight to a project's
// site they never touch stock: the project's manager confirms the arrival
// and it is written in the project's history.
@Injectable()
export class ShipmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: StockLedgerService,
    private readonly notifications: NotificationsService,
    private readonly images: ProductImagesService,
  ) {}

  /** In transit first (soonest arrival first), then the others newest first. */
  async findAll(
    userId: number,
    filters: { status?: ShipmentStatus; projectId?: number } = {},
  ) {
    const [shipments, viewer] = await Promise.all([
      this.prisma.shipment.findMany({
        where: filters,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        include,
      }),
      this.viewer(userId),
    ]);
    const inTransit = shipments
      .filter((s) => s.status === ShipmentStatus.IN_TRANSIT)
      .sort(
        (a, b) =>
          a.expectedAt.getTime() - b.expectedAt.getTime() || a.id - b.id,
      );
    const rest = shipments.filter(
      (s) => s.status !== ShipmentStatus.IN_TRANSIT,
    );
    return [...inTransit, ...rest].map((s) =>
      toResponse(s, this.images, viewer),
    );
  }

  async create(dto: CreateShipmentDto, userId: number) {
    if (dto.supplierId != null) await this.assertSupplierExists(dto.supplierId);
    if (dto.projectId != null) await this.assertProjectsExist([dto.projectId]);
    await this.assertProductsExist(dto.lines);
    // The shipment and its notification are written together, as in
    // receive(): either both are there or neither.
    const shipment = await this.prisma.$transaction(async (tx) => {
      const created = await tx.shipment.create({
        data: {
          name: dto.name.trim(),
          origin: trimToNull(dto.origin) ?? null,
          supplierId: dto.supplierId ?? null,
          projectId: dto.projectId ?? null,
          expectedAt: toDay(dto.expectedAt),
          notes: trimToNull(dto.notes) ?? null,
          createdById: userId,
          lines: {
            create: dto.lines.map((l) => ({
              productId: l.productId,
              quantity: l.quantity,
            })),
          },
        },
        include,
      });
      await this.tell(tx, userId, created, {
        type: 'SHIPMENT_NEW',
        title: created.project
          ? `Po vjen mall drejt e në terren: ${created.name}`
          : `Po vjen mall: ${created.name}`,
        body: `${created.project ? `${created.project.title} · ` : ''}pritet ${format(created.expectedAt, 'dd.MM.yyyy')}${this.linesText(created)}`,
      });
      return created;
    });
    return this.view(shipment, userId);
  }

  async update(id: number, dto: UpdateShipmentDto, userId: number) {
    const before = await this.getInTransit(
      id,
      'Vetëm dërgesat në rrugë mund të ndryshohen',
    );
    if (dto.supplierId != null) await this.assertSupplierExists(dto.supplierId);
    if (dto.projectId != null) await this.assertProjectsExist([dto.projectId]);
    if (dto.lines) await this.assertProductsExist(dto.lines);

    const shipment = await this.prisma.$transaction(async (tx) => {
      // Only while still in transit (it may have been received meanwhile).
      const { count } = await tx.shipment.updateMany({
        where: { id, status: ShipmentStatus.IN_TRANSIT },
        data: {
          ...(dto.name != null && { name: dto.name.trim() }),
          origin: trimToNull(dto.origin),
          supplierId: dto.supplierId,
          projectId: dto.projectId,
          ...(dto.expectedAt != null && { expectedAt: toDay(dto.expectedAt) }),
          notes: trimToNull(dto.notes),
          // Always set, so a lines-only edit still matches (an empty
          // updateMany would report 0 rows).
          updatedAt: new Date(),
        },
      });
      if (count === 0) {
        throw new BadRequestException(
          'Vetëm dërgesat në rrugë mund të ndryshohen',
        );
      }
      if (dto.lines) {
        await tx.shipmentLine.deleteMany({ where: { shipmentId: id } });
        await tx.shipmentLine.createMany({
          data: dto.lines.map((l) => ({
            shipmentId: id,
            productId: l.productId,
            quantity: l.quantity,
          })),
        });
      }
      const updated = await tx.shipment.findUniqueOrThrow({
        where: { id },
        include,
      });
      // A new arrival day, a new destination, or what it brings, is news
      // for the warehouse (and the site's manager).
      const moved =
        updated.expectedAt.getTime() !== before.expectedAt.getTime();
      const redirected = updated.projectId !== before.projectId;
      if (moved || redirected || dto.lines) {
        await this.tell(tx, userId, updated, {
          type: 'SHIPMENT_CHANGED',
          title: redirected
            ? `${updated.name}: tani shkon ${updated.project ? `drejt e në terren (${updated.project.title})` : 'në depo'}`
            : moved
              ? `${updated.name}: tani pritet ${format(updated.expectedAt, 'dd.MM.yyyy')}`
              : `${updated.name}: ndryshoi çka sjell`,
          body: this.linesText(updated).replace(/^ · /, '') || null,
        });
      }
      return updated;
    });
    return this.view(shipment, userId);
  }

  /**
   * The goods arrived. What `toSites` sends on to project sites becomes one
   * shipment per site, on its way there (its manager confirms the arrival);
   * the rest enters the depot as one IN movement per product. Then tell the
   * managers.
   */
  async receive(id: number, dto: ReceiveShipmentDto, userId: number) {
    const receivedAt = pastOrToday(dto.receivedAt, 'Data e pranimit');
    const splits = dto.toSites ?? [];
    await this.assertProjectsExist(splits.map((s) => s.projectId));
    const shipment = await this.prisma.$transaction(
      async (tx) => {
        const current = await this.lockInTransit(tx, id);
        if (current.project) {
          throw new BadRequestException(
            'Kjo dërgesë shkon drejt e në terren dhe nuk hyn në depo. Arritjen e konfirmon menaxheri i projektit.',
          );
        }
        const toDepot = this.depotQuantities(current, splits);
        await this.ledger.lock(tx, [...toDepot.keys()]);
        for (const [productId, quantity] of toDepot) {
          if (quantity === 0) continue;
          await this.ledger.record(tx, {
            productId,
            type: StockMovementType.IN,
            quantity,
            occurredAt: receivedAt,
            note: current.name,
            shipmentId: id,
            userId,
          });
        }
        for (const split of splits) {
          const part = await tx.shipment.create({
            data: {
              name: current.name,
              origin: current.origin,
              supplierId: current.supplier?.id ?? null,
              projectId: split.projectId,
              splitFromId: id,
              // Leaves for the site the day it arrived.
              expectedAt: toDay(receivedAt),
              notes: current.notes,
              createdById: userId,
              lines: {
                create: split.lines.map((l) => ({
                  productId: l.productId,
                  quantity: l.quantity,
                })),
              },
            },
            include,
          });
          await this.tell(tx, userId, part, {
            type: 'SHIPMENT_NEW',
            title: `Po vjen mall drejt e në terren: ${part.name}`,
            body: `${part.project?.title ?? ''}${this.linesText(part)}`,
          });
        }
        const updated = await tx.shipment.update({
          where: { id },
          data: {
            status: ShipmentStatus.RECEIVED,
            receivedAt: toDay(receivedAt),
            receivedById: userId,
          },
          include,
        });
        await this.tell(tx, userId, updated, {
          type: 'SHIPMENT_RECEIVED',
          title: `Dërgesa ${updated.name} u pranua`,
          body:
            splits.length > 0
              ? `një pjesë shkoi drejt e në terren: ${updated.splitTo.map((s) => s.project?.title).join(', ')}`
              : updated.origin,
        });
        return updated;
      },
      { timeout: 30_000 },
    );
    return this.view(shipment, userId);
  }

  /**
   * The goods arrived straight on the project's site. Confirmed by the
   * project's manager (or an admin). No stock movement: they never were in
   * the depot. A line goes in the project's history.
   */
  async deliverToSite(id: number, dto: DeliverShipmentDto, userId: number) {
    const receivedAt = pastOrToday(dto.receivedAt, 'Data e mbërritjes');
    const viewer = await this.viewer(userId);
    const shipment = await this.prisma.$transaction(async (tx) => {
      const current = await this.lockInTransit(tx, id);
      if (!current.project) {
        throw new BadRequestException(
          'Kjo dërgesë shkon në depo. Pranojeni me «Malli arriti».',
        );
      }
      if (!mayReceive(current, viewer)) {
        throw new ForbiddenException(
          'Arritjen në terren e konfirmon menaxheri i projektit.',
        );
      }
      const updated = await tx.shipment.update({
        where: { id },
        data: {
          status: ShipmentStatus.RECEIVED,
          receivedAt: toDay(receivedAt),
          receivedById: userId,
        },
        include,
      });
      await tx.projectActivity.create({
        data: {
          projectId: current.project.id,
          userId,
          text: `Malli arriti drejt e në terren: ${updated.name}${this.linesText(updated)}`,
        },
      });
      await this.tell(tx, userId, updated, {
        type: 'SHIPMENT_ON_SITE',
        title: `${updated.name} arriti në terren`,
        body: current.project.title,
      });
      return updated;
    });
    return this.view(shipment, userId);
  }

  async cancel(id: number, confirm: boolean | undefined, userId: number) {
    assertConfirmed(confirm);
    await this.getInTransit(id, 'Vetëm dërgesat në rrugë mund të anulohen');
    const cancelled = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.shipment.updateMany({
        where: { id, status: ShipmentStatus.IN_TRANSIT },
        data: { status: ShipmentStatus.CANCELLED },
      });
      if (count === 0) {
        throw new BadRequestException(
          'Vetëm dërgesat në rrugë mund të anulohen',
        );
      }
      const row = await tx.shipment.findUniqueOrThrow({
        where: { id },
        include,
      });
      await this.tell(tx, userId, row, {
        type: 'SHIPMENT_CANCELLED',
        title: `U anulua dërgesa: ${row.name}`,
        body: row.project?.title ?? null,
      });
      return row;
    });
    return this.view(cancelled, userId);
  }

  // ---------- Helpers ----------

  private async view(row: ShipmentRow, userId: number) {
    return toResponse(row, this.images, await this.viewer(userId));
  }

  private async viewer(userId: number): Promise<Viewer> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { stockRole: true, employeeId: true },
    });
    return {
      stockRole: user?.stockRole ?? StockRole.VIEWER,
      employeeId: user?.employeeId ?? null,
    };
  }

  /** Locks the shipment (so it can't be received twice) and checks it is still on its way. */
  private async lockInTransit(tx: Tx, id: number) {
    await tx.$queryRaw`SELECT id FROM "Shipment" WHERE id = ${id} FOR UPDATE`;
    const current = await tx.shipment.findUnique({ where: { id }, include });
    if (!current) throw new NotFoundException('Dërgesa nuk u gjet');
    if (current.status !== ShipmentStatus.IN_TRANSIT) {
      throw new BadRequestException('Dërgesa nuk është më në rrugë');
    }
    return current;
  }

  /**
   * The stock manager (and the other admins) hear of a shipment's news, and
   * for one going straight to a site, the project's manager too, and that
   * project's Materiali steps follow it (3.2 ordered, 3.3 arrived…).
   * Called inside the write's transaction after the change, so no news is
   * sent and no step ticked for a change that was rolled back.
   */
  private async tell(
    tx: Tx,
    actorId: number,
    shipment: { projectId: number | null },
    input: { type: string; title: string; body: string | null },
  ) {
    const message = { ...input, link: linkFor(shipment) };
    await this.notifications.notifyStockManagers(tx, message, actorId);
    if (shipment.projectId === null) return;
    await syncMaterialChecklist(tx, shipment.projectId, actorId);
    const managerId = await projectManagerUserId(tx, shipment.projectId);
    if (managerId !== null && managerId !== actorId) {
      await this.notifications.notify(tx, [managerId], message);
    }
  }

  /** " · 360 copë Panel… +1" for a notification's line. */
  private linesText(shipment: {
    lines: { quantity: number; product: { name: string; unit: StockUnit } }[];
  }) {
    const [first, ...rest] = shipment.lines;
    if (!first) return '';
    return ` · ${qty(first.quantity, first.product.unit)} ${first.product.name}${rest.length ? ` +${rest.length}` : ''}`;
  }

  private async getInTransit(id: number, message: string) {
    const shipment = await this.prisma.shipment.findUnique({ where: { id } });
    if (!shipment) throw new NotFoundException('Dërgesa nuk u gjet');
    if (shipment.status !== ShipmentStatus.IN_TRANSIT) {
      throw new BadRequestException(message);
    }
    return shipment;
  }

  private async assertSupplierExists(supplierId: number) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: supplierId },
      select: { id: true },
    });
    if (!supplier) {
      throw new BadRequestException(`Furnitori ${supplierId} nuk ekziston`);
    }
  }

  /**
   * What enters the depot per product: what arrived less what goes on to
   * the sites. Refuses a product not in the shipment, a project or product
   * named twice, and more sent on than arrived.
   */
  private depotQuantities(current: ShipmentRow, splits: SiteSplitDto[]) {
    const arrived = new Map<number, number>();
    const names = new Map<number, string>();
    for (const l of current.lines) {
      arrived.set(l.product.id, (arrived.get(l.product.id) ?? 0) + l.quantity);
      names.set(l.product.id, l.product.name);
    }
    const toSites = new Map<number, number>();
    const projects = new Set<number>();
    for (const split of splits) {
      if (projects.has(split.projectId)) {
        throw new BadRequestException(
          'I njëjti projekt është zgjedhur dy herë. Bashkoni sasitë në një.',
        );
      }
      projects.add(split.projectId);
      const products = new Set<number>();
      for (const l of split.lines) {
        if (!arrived.has(l.productId)) {
          throw new BadRequestException(
            `Produkti ${l.productId} nuk është në këtë dërgesë`,
          );
        }
        if (products.has(l.productId)) {
          throw new BadRequestException(
            `«${names.get(l.productId)}» është dy herë për të njëjtin projekt`,
          );
        }
        products.add(l.productId);
        toSites.set(l.productId, (toSites.get(l.productId) ?? 0) + l.quantity);
      }
    }
    const toDepot = new Map<number, number>();
    for (const [productId, quantity] of arrived) {
      const sent = toSites.get(productId) ?? 0;
      if (sent > quantity) {
        throw new BadRequestException(
          `Për «${names.get(productId)}» po dërgoni në terren ${sent}, por erdhën vetëm ${quantity}`,
        );
      }
      toDepot.set(productId, quantity - sent);
    }
    return toDepot;
  }

  private async assertProjectsExist(projectIds: number[]) {
    const ids = [...new Set(projectIds)];
    if (ids.length === 0) return;
    const found = await this.prisma.project.findMany({
      where: { id: { in: ids } },
      select: { id: true },
    });
    const missing = ids.filter((id) => !found.some((p) => p.id === id));
    if (missing.length > 0) {
      throw new BadRequestException(
        `Projekti ${missing.join(', ')} nuk ekziston`,
      );
    }
  }

  private async assertProductsExist(lines: ShipmentLineDto[]) {
    const ids = [...new Set(lines.map((l) => l.productId))];
    const found = await this.prisma.product.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, archivedAt: true },
    });
    const missing = ids.filter((id) => !found.some((p) => p.id === id));
    if (missing.length > 0) {
      throw new BadRequestException(
        `Produkti ${missing.join(', ')} nuk ekziston`,
      );
    }
    // An archived product is no longer stocked: nothing new is ordered for it.
    const archived = found.filter((p) => p.archivedAt !== null);
    if (archived.length > 0) {
      throw new BadRequestException(
        `Produkti ${archived.map((p) => `"${p.name}"`).join(', ')} është arkivuar dhe nuk mund të porositet. Riktheni nga arkivi nëse duhet sërish.`,
      );
    }
  }
}
