import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { assertConfirmed } from '../common/confirm';
import { Prisma, ShipmentStatus, StockMovementType } from '@prisma/client';
import { trimToNull } from '../common/normalize';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateShipmentDto,
  ReceiveShipmentDto,
  ShipmentLineDto,
  UpdateShipmentDto,
} from './dto/shipment.dto';
import {
  ProductImagesService,
  productRefSelect,
} from './product-images.service';
import { StockLedgerService } from './stock-ledger.service';
import { day, pastOrToday, toDay } from './stock.utils';

const include = {
  supplier: { select: { id: true, name: true } },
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

const toResponse = (s: ShipmentRow, images: ProductImagesService) => ({
  id: s.id,
  name: s.name,
  origin: s.origin,
  supplier: s.supplier,
  expectedAt: day(s.expectedAt),
  status: s.status,
  receivedAt: s.receivedAt ? day(s.receivedAt) : null,
  notes: s.notes,
  lines: s.lines.map((l) => ({ ...l, product: images.view(l.product) })),
  createdAt: s.createdAt,
});

// Goods on the way. They count as "në rrugë" until received; receiving
// writes one IN movement per line.
@Injectable()
export class ShipmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: StockLedgerService,
    private readonly notifications: NotificationsService,
    private readonly images: ProductImagesService,
  ) {}

  private readonly view = (row: ShipmentRow) => toResponse(row, this.images);

  /** In transit first (soonest arrival first), then the others newest first. */
  async findAll(status?: ShipmentStatus) {
    const shipments = await this.prisma.shipment.findMany({
      where: { status },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include,
    });
    const inTransit = shipments
      .filter((s) => s.status === ShipmentStatus.IN_TRANSIT)
      .sort(
        (a, b) =>
          a.expectedAt.getTime() - b.expectedAt.getTime() || a.id - b.id,
      );
    const rest = shipments.filter(
      (s) => s.status !== ShipmentStatus.IN_TRANSIT,
    );
    return [...inTransit, ...rest].map(this.view);
  }

  async create(dto: CreateShipmentDto, userId: number) {
    if (dto.supplierId != null) await this.assertSupplierExists(dto.supplierId);
    await this.assertProductsExist(dto.lines);
    const shipment = await this.prisma.shipment.create({
      data: {
        name: dto.name.trim(),
        origin: trimToNull(dto.origin) ?? null,
        supplierId: dto.supplierId ?? null,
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
    return this.view(shipment);
  }

  async update(id: number, dto: UpdateShipmentDto) {
    await this.getInTransit(id, 'Vetëm dërgesat në rrugë mund të ndryshohen');
    if (dto.supplierId != null) await this.assertSupplierExists(dto.supplierId);
    if (dto.lines) await this.assertProductsExist(dto.lines);

    const shipment = await this.prisma.$transaction(async (tx) => {
      // Only while still in transit (it may have been received meanwhile).
      const { count } = await tx.shipment.updateMany({
        where: { id, status: ShipmentStatus.IN_TRANSIT },
        data: {
          ...(dto.name != null && { name: dto.name.trim() }),
          origin: trimToNull(dto.origin),
          supplierId: dto.supplierId,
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
      return tx.shipment.findUniqueOrThrow({ where: { id }, include });
    });
    return this.view(shipment);
  }

  /** The goods arrived: one IN movement per line, then tell the managers. */
  async receive(id: number, dto: ReceiveShipmentDto, userId: number) {
    const receivedAt = pastOrToday(dto.receivedAt, 'Data e pranimit');
    const shipment = await this.prisma.$transaction(
      async (tx) => {
        // Lock the shipment so it can't be received twice.
        await tx.$queryRaw`SELECT id FROM "Shipment" WHERE id = ${id} FOR UPDATE`;
        const current = await tx.shipment.findUnique({
          where: { id },
          include,
        });
        if (!current) throw new NotFoundException('Dërgesa nuk u gjet');
        if (current.status !== ShipmentStatus.IN_TRANSIT) {
          throw new BadRequestException('Dërgesa nuk është më në rrugë');
        }
        await this.ledger.lock(
          tx,
          current.lines.map((l) => l.product.id),
        );
        for (const line of current.lines) {
          await this.ledger.record(tx, {
            productId: line.product.id,
            type: StockMovementType.IN,
            quantity: line.quantity,
            occurredAt: receivedAt,
            note: current.name,
            shipmentId: id,
            userId,
          });
        }
        const updated = await tx.shipment.update({
          where: { id },
          data: {
            status: ShipmentStatus.RECEIVED,
            receivedAt: toDay(receivedAt),
          },
          include,
        });
        await this.notifications.notifyStockManagers(
          tx,
          {
            type: 'SHIPMENT_RECEIVED',
            title: `Dërgesa ${updated.name} u pranua`,
            body: updated.origin,
            link: '/stock?tab=shipments',
          },
          userId,
        );
        return updated;
      },
      { timeout: 30_000 },
    );
    return this.view(shipment);
  }

  async cancel(id: number, confirm?: boolean) {
    assertConfirmed(confirm);
    await this.getInTransit(id, 'Vetëm dërgesat në rrugë mund të anulohen');
    const { count } = await this.prisma.shipment.updateMany({
      where: { id, status: ShipmentStatus.IN_TRANSIT },
      data: { status: ShipmentStatus.CANCELLED },
    });
    if (count === 0) {
      throw new BadRequestException('Vetëm dërgesat në rrugë mund të anulohen');
    }
    return this.view(
      await this.prisma.shipment.findUniqueOrThrow({ where: { id }, include }),
    );
  }

  // ---------- Helpers ----------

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

  private async assertProductsExist(lines: ShipmentLineDto[]) {
    const ids = [...new Set(lines.map((l) => l.productId))];
    const found = await this.prisma.product.findMany({
      where: { id: { in: ids } },
      select: { id: true },
    });
    const missing = ids.filter((id) => !found.some((p) => p.id === id));
    if (missing.length > 0) {
      throw new BadRequestException(
        `Produkti ${missing.join(', ')} nuk ekziston`,
      );
    }
  }
}
