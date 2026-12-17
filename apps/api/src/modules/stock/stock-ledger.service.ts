import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, StockMovementType, StockUnit } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import {
  ProductImagesService,
  productRefSelect,
} from './product-images.service';
import { heldQuantities } from './stock-quantities';
import {
  day,
  freeQuantity,
  qty,
  StockStatus,
  stockStatus,
  toDay,
  today,
} from './stock.utils';

type Tx = Prisma.TransactionClient;

// Sent with every movement.
export const movementInclude = {
  product: { select: productRefSelect },
  project: { select: { id: true, title: true } },
  shipment: { select: { id: true, name: true } },
  user: { select: { id: true, fullName: true } },
} satisfies Prisma.StockMovementInclude;

export type MovementRow = Prisma.StockMovementGetPayload<{
  include: typeof movementInclude;
}>;

export const toMovement = (m: MovementRow, images: ProductImagesService) => ({
  id: m.id,
  type: m.type,
  quantity: m.quantity,
  balanceAfter: m.balanceAfter,
  occurredAt: day(m.occurredAt),
  note: m.note,
  customs: m.customs,
  product: images.view(m.product),
  project: m.project,
  requestId: m.requestId,
  shipment: m.shipment,
  user: m.user,
  createdAt: m.createdAt,
});

/** One product's numbers at this moment (inside the transaction). */
export interface ProductState {
  id: number;
  name: string;
  unit: StockUnit;
  minQuantity: number;
  inStock: number;
  reserved: number;
  /** Damaged units still in the warehouse, waiting for a decision. */
  damaged: number;
  free: number;
  status: StockStatus;
}

export interface MovementInput {
  productId: number;
  type: StockMovementType;
  quantity: number; // signed: + in, - out
  occurredAt?: string; // yyyy-MM-dd, default today
  note?: string | null;
  /** "Stoku doganor": marked as customs stock. */
  customs?: boolean;
  projectId?: number | null;
  requestId?: number | null;
  shipmentId?: number | null;
  /** Transporti: the trip whose "U ngarkua" wrote it. */
  transportId?: number | null;
  /** «Shto mall në stok»: the supplier the goods came from. */
  supplierId?: number | null;
  userId?: number | null;
}

// The only place that changes Product.stockQuantity. Every change is written
// as a StockMovement in the same transaction, with the balance after it.
// Callers lock the product rows first (lock()), so two requests can't read
// the same stock and both act on it.
@Injectable()
export class StockLedgerService {
  constructor(private readonly notifications: NotificationsService) {}

  /** SELECT … FOR UPDATE on the products, always in id order (no deadlocks). */
  async lock(tx: Tx, productIds: number[]) {
    const ids = [...new Set(productIds)].sort((a, b) => a - b);
    if (ids.length === 0) return;
    await tx.$queryRaw`SELECT id FROM "Product" WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`;
  }

  async state(tx: Tx, productId: number): Promise<ProductState> {
    const [product, held] = await Promise.all([
      tx.product.findUnique({
        where: { id: productId },
        select: {
          id: true,
          name: true,
          unit: true,
          minQuantity: true,
          stockQuantity: true,
        },
      }),
      heldQuantities(tx, [productId]),
    ]);
    if (!product)
      throw new NotFoundException(`Produkti ${productId} nuk u gjet`);
    const { reserved, damaged } = held(productId);
    return {
      id: product.id,
      name: product.name,
      unit: product.unit,
      minQuantity: product.minQuantity,
      inStock: product.stockQuantity,
      reserved,
      damaged,
      free: freeQuantity(product.stockQuantity, { reserved, damaged }),
      status: stockStatus(
        product.stockQuantity,
        { reserved, damaged },
        product.minQuantity,
      ),
    };
  }

  /** Writes one movement and the new stock. The product must be locked. */
  async record(tx: Tx, input: MovementInput) {
    const product = await tx.product.findUnique({
      where: { id: input.productId },
      select: { stockQuantity: true, unit: true },
    });
    if (!product) {
      throw new NotFoundException(`Produkti ${input.productId} nuk u gjet`);
    }
    const balanceAfter = product.stockQuantity + input.quantity;
    if (balanceAfter < 0) {
      throw new BadRequestException(
        `Nuk ka mjaftueshëm sasi në stok (në stok: ${qty(product.stockQuantity, product.unit)})`,
      );
    }
    await tx.product.update({
      where: { id: input.productId },
      data: { stockQuantity: balanceAfter },
    });
    const movement = await tx.stockMovement.create({
      data: {
        productId: input.productId,
        type: input.type,
        quantity: input.quantity,
        balanceAfter,
        occurredAt: toDay(input.occurredAt ?? today()),
        note: input.note ?? null,
        customs: input.customs ?? false,
        projectId: input.projectId ?? null,
        requestId: input.requestId ?? null,
        shipmentId: input.shipmentId ?? null,
        transportId: input.transportId ?? null,
        supplierId: input.supplierId ?? null,
        userId: input.userId ?? null,
      },
      include: movementInclude,
    });
    return movement;
  }

  /**
   * After an OUT or ADJUSTMENT: if the product was fine before and now is
   * under the minimum or out of stock, tell the stock managers.
   */
  async notifyIfDropped(tx: Tx, before: ProductState, actorId?: number | null) {
    if (before.status !== StockStatus.OK) return;
    const after = await this.state(tx, before.id);
    if (after.status === StockStatus.OK) return;
    const out = after.status === StockStatus.OUT;
    await this.notifications.notifyStockManagers(
      tx,
      {
        type: out ? 'STOCK_OUT' : 'STOCK_LOW',
        title: out ? `${after.name} mbaroi` : `${after.name} nën minimum`,
        body: out
          ? 'Nuk ka më sasi në stok.'
          : `Të lira: ${qty(after.free, after.unit)}, minimumi ${qty(after.minQuantity, after.unit)}.`,
        link: `/stock/products/${after.id}`,
      },
      actorId,
    );
  }
}
