import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DamageLocation,
  DamageStatus,
  Prisma,
  ShipmentStatus,
  StockMovementType,
  StockRequestStatus,
  StockUnit,
} from '@prisma/client';
import { trimToNull } from '../../common/normalize';
import { PrismaService } from '../../database/prisma.service';
import {
  CreateAdjustmentDto,
  CreateInMovementDto,
} from './dto/stock-movement.dto';
import {
  SetProductSuppliersDto,
  UpdateStockProfileDto,
} from './dto/stock-product.dto';
import {
  ProductImageFields,
  ProductImagesService,
  productImageSelect,
} from './product-images.service';
import {
  movementInclude,
  StockLedgerService,
  toMovement,
} from './stock-ledger.service';
import { listReservations, type Reservation } from './product-reservations';
import {
  affectsStock,
  heldQuantities,
  reservedTransportLineWhere,
} from './stock-quantities';
import { groupReceipts, type ReceiptInput } from './supplier-receipts';
import {
  day,
  freeQuantity,
  num,
  pastOrToday,
  qty,
  shortName,
  StockHeld,
  StockStatus,
  stockStatus,
  UNIT_LABEL,
} from './stock.utils';

const productInclude = {
  supplier: { select: { id: true, name: true, country: true } },
  // Every supplier, the main one first, then in the order they were added.
  suppliers: {
    select: {
      supplier: { select: { id: true, name: true, country: true } },
    },
    orderBy: { createdAt: 'asc' },
  },
  warehouse: { select: { id: true, name: true } },
} satisfies Prisma.ProductInclude;

type ProductRow = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

export interface Spec {
  label: string;
  value: string;
}

export type StockProduct = ReturnType<typeof toStockProduct>;

type ActivityKind =
  | StockMovementType // IN, OUT, ADJUSTMENT, DAMAGED
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'DAMAGE_REPORTED'
  | 'DAMAGE_DECIDED';

export interface ActivityItem {
  key: string;
  kind: ActivityKind;
  date: string;
  quantity: number;
  product: { id: number; name: string; unit: StockUnit } & ProductImageFields;
  person: { id: number; fullName: string } | null;
  context: string | null;
  /** Only on DAMAGE_REPORTED / DAMAGE_DECIDED (the label follows status). */
  damage?: {
    reportId: number;
    status: DamageStatus;
    location: DamageLocation;
  };
}

interface MovementFilters {
  productId?: number;
  type?: StockMovementType;
  from?: string;
  to?: string;
}

// Numbers worked out per product from requests, shipments and movements.
interface Computed extends StockHeld {
  requested: number;
  inTransit: number;
  nextArrival: string | null;
  lastIn: { occurredAt: string; quantity: number } | null;
}

// Specs are stored as JSON; anything that isn't a {label, value} list reads as [].
const readSpecs = (value: Prisma.JsonValue): Spec[] =>
  Array.isArray(value)
    ? value
        .filter(
          (s): s is { label: string; value: string } =>
            typeof s === 'object' &&
            s !== null &&
            typeof (s as Record<string, unknown>).label === 'string' &&
            typeof (s as Record<string, unknown>).value === 'string',
        )
        .map((s) => ({ label: s.label, value: s.value }))
    : [];

function toStockProduct(p: ProductRow, c: Computed, image: ProductImageFields) {
  const inStock = p.stockQuantity;
  return {
    id: p.id,
    name: p.name,
    sku: p.sku,
    category: p.category,
    unit: p.unit,
    powerWatts: p.powerWatts,
    unitCost: p.unitCost.toNumber(),
    salePrice: p.salePrice.toNumber(),
    supplier: p.supplier,
    // The main supplier first; a product with no list line yet (made
    // outside the services) still shows its main one.
    suppliers: (p.suppliers.length > 0
      ? [...p.suppliers]
      : [{ supplier: p.supplier }]
    )
      .sort(
        (a, b) =>
          Number(b.supplier.id === p.supplierId) -
          Number(a.supplier.id === p.supplierId),
      )
      .map((s) => ({
        supplier: s.supplier,
        main: s.supplier.id === p.supplierId,
      })),
    warehouse: p.warehouse,
    location: p.location,
    packaging: p.packaging,
    storageNote: p.storageNote,
    specs: readSpecs(p.specs),
    // Signed link to the photo (null = none) and its credit line.
    imageUrl: image.imageUrl,
    imageCredit: image.imageCredit,
    // For the engineer's calculator.
    vocVolts: p.vocVolts?.toNumber() ?? null,
    maxDcVolts: p.maxDcVolts,
    areaM2: p.areaM2?.toNumber() ?? null,
    minQuantity: p.minQuantity,
    inStock,
    reserved: c.reserved,
    // Damaged in the warehouse, waiting for a decision: not free.
    damaged: c.damaged,
    free: freeQuantity(inStock, c),
    requested: c.requested,
    inTransit: c.inTransit,
    nextArrival: c.nextArrival,
    status: stockStatus(inStock, c, p.minQuantity),
    lastIn: c.lastIn,
    // Set when archived (no longer sold or stocked).
    archivedAt: p.archivedAt,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

/** Which products stockProducts() returns, by their archived state. */
export type ArchivedFilter = 'exclude' | 'only' | 'any';

@Injectable()
export class StockService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: StockLedgerService,
    private readonly images: ProductImagesService,
  ) {}

  // ---------- Products ----------

  /**
   * Products with their stock numbers: a fixed number of queries, whatever
   * the count. Archived products are left out by default (lists, pickers,
   * alerts, reports); `archived: 'only'` lists just them (the archive tab)
   * and `'any'` both (one product opened by id, archived or not).
   */
  async stockProducts(
    where: Prisma.ProductWhereInput = {},
    { archived = 'exclude' }: { archived?: ArchivedFilter } = {},
  ) {
    const archivedWhere: Record<ArchivedFilter, Prisma.ProductWhereInput> = {
      exclude: { archivedAt: null },
      only: { archivedAt: { not: null } },
      any: {},
    };
    const products = await this.prisma.product.findMany({
      where: { AND: [where, archivedWhere[archived]] },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
      include: productInclude,
    });
    if (products.length === 0) return [];
    const ids = products.map((p) => p.id);
    const inIds = { in: ids };

    const [held, requested, shipments, lastIns] = await Promise.all([
      heldQuantities(this.prisma, ids),
      this.prisma.stockRequest.groupBy({
        by: ['productId'],
        where: { productId: inIds, status: StockRequestStatus.PENDING },
        _sum: { quantity: true },
      }),
      // Earliest first, so the first one seen per product is its next arrival.
      // Only those coming to the depot: a site's goods are never stock.
      this.prisma.shipment.findMany({
        where: {
          status: ShipmentStatus.IN_TRANSIT,
          projectId: null,
          lines: { some: { productId: inIds } },
        },
        orderBy: [{ expectedAt: 'asc' }, { id: 'asc' }],
        select: {
          expectedAt: true,
          lines: {
            where: { productId: inIds },
            select: { productId: true, quantity: true },
          },
        },
      }),
      // The latest IN movement per product.
      this.prisma.$queryRaw<
        { productId: number; occurredAt: Date; quantity: number }[]
      >`
        SELECT DISTINCT ON ("productId") "productId", "occurredAt", "quantity"
        FROM "StockMovement"
        WHERE "type" = 'IN' AND "productId" IN (${Prisma.join(ids)})
        ORDER BY "productId", "occurredAt" DESC, "id" DESC`,
    ]);

    const requestedBy = new Map(
      requested.map((r) => [r.productId, r._sum.quantity ?? 0]),
    );
    const transitBy = new Map<number, number>();
    const arrivalBy = new Map<number, string>();
    for (const s of shipments) {
      for (const line of s.lines) {
        transitBy.set(
          line.productId,
          (transitBy.get(line.productId) ?? 0) + line.quantity,
        );
        if (!arrivalBy.has(line.productId)) {
          arrivalBy.set(line.productId, day(s.expectedAt));
        }
      }
    }
    const lastInBy = new Map(
      lastIns.map((m) => [
        m.productId,
        { occurredAt: day(m.occurredAt), quantity: m.quantity },
      ]),
    );

    return products.map((p) =>
      toStockProduct(
        p,
        {
          ...held(p.id),
          requested: requestedBy.get(p.id) ?? 0,
          inTransit: transitBy.get(p.id) ?? 0,
          nextArrival: arrivalBy.get(p.id) ?? null,
          lastIn: lastInBy.get(p.id) ?? null,
        },
        this.images.fields(p),
      ),
    );
  }

  async stockProduct(id: number) {
    const [product] = await this.stockProducts({ id }, { archived: 'any' });
    if (!product) throw new NotFoundException(`Produkti ${id} nuk u gjet`);
    return product;
  }

  async productDetail(id: number) {
    // Both at once; a missing product still answers 404.
    const [product, activity] = await Promise.all([
      this.stockProduct(id),
      this.activity({ productId: id }),
    ]);
    return { ...product, activity };
  }

  async updateProfile(id: number, dto: UpdateStockProfileDto) {
    await this.stockProduct(id);
    if (dto.warehouseId != null) {
      const warehouse = await this.prisma.warehouse.findUnique({
        where: { id: dto.warehouseId },
      });
      if (!warehouse) {
        throw new BadRequestException(`Depoja ${dto.warehouseId} nuk ekziston`);
      }
    }
    await this.prisma.product.update({
      where: { id },
      data: {
        unit: dto.unit,
        minQuantity: dto.minQuantity,
        warehouseId: dto.warehouseId,
        location: trimToNull(dto.location),
        packaging: trimToNull(dto.packaging),
        storageNote: trimToNull(dto.storageNote),
        vocVolts: dto.vocVolts,
        maxDcVolts: dto.maxDcVolts,
        areaM2: dto.areaM2,
        // Blank rows are dropped; the rest keep their order.
        specs:
          dto.specs === undefined
            ? undefined
            : dto.specs
                .map((s) => ({ label: s.label.trim(), value: s.value.trim() }))
                .filter((s) => s.label || s.value),
      },
    });
    return this.stockProduct(id);
  }

  // ---------- Photo ----------

  /** Stores the upload as the product's photo (the old one is deleted). */
  /**
   * A product's suppliers: the whole list replaces the old one, with one
   * marked main (it becomes Product.supplierId). A supplier taken off keeps
   * its history (shipments) but no longer shows on the product.
   */
  async setSuppliers(id: number, dto: SetProductSuppliersDto) {
    await this.stockProduct(id);
    const ids = dto.supplierIds;
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException('I njëjti furnitor është shtuar dy herë');
    }
    if (!ids.includes(dto.mainSupplierId)) {
      throw new BadRequestException('Furnitori kryesor duhet të jetë në listë');
    }
    const found = await this.prisma.supplier.count({
      where: { id: { in: ids } },
    });
    if (found !== ids.length) {
      throw new BadRequestException('Një nga furnitorët nuk ekziston');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.productSupplier.deleteMany({
        where: { productId: id, supplierId: { notIn: ids } },
      });
      await tx.productSupplier.createMany({
        data: ids.map((supplierId) => ({ productId: id, supplierId })),
        skipDuplicates: true,
      });
      await tx.product.update({
        where: { id },
        data: { supplierId: dto.mainSupplierId },
      });
    });
    return this.productDetail(id);
  }

  async setImage(id: number, file: Express.Multer.File) {
    await this.images.replace(id, file);
    return this.stockProduct(id);
  }

  async removeImage(id: number) {
    await this.images.remove(id);
    return this.stockProduct(id);
  }

  // ---------- Activity ("Lëvizjet e fundit") ----------

  /**
   * Movements and open/decided requests in one feed, newest first.
   * Issued requests show only as their OUT movement; cancelled ones not at all.
   */
  async activity({
    productId,
    limit = 20,
  }: { productId?: number; limit?: number } = {}): Promise<ActivityItem[]> {
    const product = {
      select: { id: true, name: true, unit: true, ...productImageSelect },
    };
    const [movements, requests, damage] = await Promise.all([
      this.prisma.stockMovement.findMany({
        where: { productId },
        orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
        take: limit,
        include: {
          product,
          project: { select: { title: true } },
          shipment: { select: { name: true } },
          user: { select: { id: true, fullName: true } },
        },
      }),
      // updatedAt is when the request reached its current state (created or decided).
      this.prisma.stockRequest.findMany({
        where: {
          productId,
          status: {
            in: [
              StockRequestStatus.PENDING,
              StockRequestStatus.APPROVED,
              StockRequestStatus.REJECTED,
            ],
          },
        },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        take: limit,
        include: {
          product,
          project: { select: { title: true } },
          requestedBy: { select: { id: true, fullName: true } },
        },
      }),
      // updatedAt: reported or decided (whichever came last).
      this.prisma.damageReport.findMany({
        where: { productId },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        take: limit,
        include: {
          product,
          project: { select: { title: true } },
          shipment: { select: { name: true } },
          reportedBy: { select: { id: true, fullName: true } },
          decidedBy: { select: { id: true, fullName: true } },
        },
      }),
    ]);

    const damageItems: ActivityItem[] = [];
    for (const d of damage) {
      const ref = { reportId: d.id, location: d.location };
      const where = d.project?.title ?? d.shipment?.name;
      damageItems.push({
        key: `d-${d.id}`,
        kind: 'DAMAGE_REPORTED',
        date: d.createdAt.toISOString(),
        quantity: -d.quantity,
        product: this.images.view(d.product),
        person: d.reportedBy,
        context: where ? `${where} · ${d.description}` : d.description,
        damage: { ...ref, status: DamageStatus.REPORTED },
      });
      // A return or write-off from the warehouse already shows as its
      // DAMAGED movement; the other decisions get their own line.
      const movement =
        affectsStock(d.location) &&
        (d.status === DamageStatus.RETURNED ||
          d.status === DamageStatus.WRITTEN_OFF);
      if (d.status !== DamageStatus.REPORTED && d.decidedAt && !movement) {
        damageItems.push({
          key: `dd-${d.id}`,
          kind: 'DAMAGE_DECIDED',
          date: d.decidedAt.toISOString(),
          quantity:
            d.status === DamageStatus.REPAIRED ? d.quantity : -d.quantity,
          product: this.images.view(d.product),
          person: d.decidedBy,
          context: d.decisionNote ?? d.description,
          damage: { ...ref, status: d.status },
        });
      }
    }

    const items: ActivityItem[] = [
      ...movements.map((m) => ({
        key: `m-${m.id}`,
        kind: m.type,
        date: m.occurredAt.toISOString(),
        quantity: m.quantity,
        product: this.images.view(m.product),
        person: m.user,
        context: m.project?.title ?? m.shipment?.name ?? m.note,
      })),
      ...requests.map((r) => ({
        key: `r-${r.id}`,
        kind: r.status as ActivityKind,
        date: (r.status === StockRequestStatus.PENDING
          ? r.createdAt
          : (r.decidedAt ?? r.updatedAt)
        ).toISOString(),
        quantity: -r.quantity,
        product: this.images.view(r.product),
        person: r.requestedBy,
        context:
          r.status === StockRequestStatus.REJECTED && r.rejectReason
            ? r.rejectReason
            : (r.project?.title ?? r.note),
      })),
      ...damageItems,
    ];
    return items
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
      .slice(0, limit);
  }

  // ---------- Movements (the ledger) ----------

  async movements({ productId, type, from, to }: MovementFilters = {}) {
    const movements = await this.prisma.stockMovement.findMany({
      where: {
        productId,
        type,
        ...((from || to) && {
          occurredAt: {
            ...(from && { gte: new Date(`${from}T00:00:00Z`) }),
            ...(to && { lte: new Date(`${to}T00:00:00Z`) }),
          },
        }),
      },
      orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
      take: 500,
      include: movementInclude,
    });
    return movements.map((m) => toMovement(m, this.images));
  }

  async recordIn(dto: CreateInMovementDto, userId: number) {
    const occurredAt = pastOrToday(dto.occurredAt);
    const movement = await this.prisma.$transaction(async (tx) => {
      await this.ledger.lock(tx, [dto.productId]);
      await this.ledger.state(tx, dto.productId); // 404 if missing
      if (dto.supplierId != null) {
        const supplier = await tx.supplier.findUnique({
          where: { id: dto.supplierId },
          select: { id: true },
        });
        if (!supplier)
          throw new BadRequestException('Ky furnitor nuk ekziston');
      }
      return this.ledger.record(tx, {
        productId: dto.productId,
        type: StockMovementType.IN,
        quantity: dto.quantity,
        occurredAt,
        note: trimToNull(dto.note) ?? null,
        customs: dto.customs ?? false,
        supplierId: dto.supplierId ?? null,
        userId,
      });
    });
    return toMovement(movement, this.images);
  }

  /**
   * «Furnitorët» on a product: the pieces that came from each supplier,
   * with each arrival (see supplier-receipts.ts for what counts).
   */
  async supplierReceipts(productId: number) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException(`Produkti ${productId} nuk u gjet`);
    }
    const supplier = { select: { id: true, name: true } } as const;
    const [moves, siteShipments, customsArrivals] = await Promise.all([
      // Into the depot. Returns from a site (a project) and request
      // reversals are not arrivals.
      this.prisma.stockMovement.findMany({
        where: {
          productId,
          type: StockMovementType.IN,
          projectId: null,
          requestId: null,
        },
        select: {
          quantity: true,
          occurredAt: true,
          note: true,
          supplier,
          shipment: { select: { name: true, supplier } },
          transport: { select: { number: true, fromSupplier: supplier } },
        },
      }),
      // Straight to a site: never in the depot's ledger.
      this.prisma.shipment.findMany({
        where: {
          status: ShipmentStatus.RECEIVED,
          projectId: { not: null },
          lines: { some: { productId } },
        },
        select: {
          name: true,
          receivedAt: true,
          expectedAt: true,
          supplier,
          project: { select: { title: true } },
          lines: { where: { productId }, select: { quantity: true } },
        },
      }),
      // Into the customs depot (not the opening balance made from old data).
      this.prisma.customsShipment.findMany({
        where: { productId, opening: false },
        select: { number: true, quantity: true, arrivedOn: true, supplier },
      }),
    ]);

    const rows: ReceiptInput[] = [];
    for (const m of moves) {
      // A transport with no supplier is a move between depots.
      if (m.transport && !m.transport.fromSupplier) continue;
      rows.push({
        date: day(m.occurredAt),
        quantity: m.quantity,
        place: 'depo',
        source: m.shipment
          ? m.shipment.name
          : m.transport
            ? m.transport.number
            : (m.note ?? 'Shto mall në stok'),
        supplier:
          m.supplier ??
          m.shipment?.supplier ??
          m.transport?.fromSupplier ??
          null,
      });
    }
    for (const s of siteShipments) {
      rows.push({
        date: day(s.receivedAt ?? s.expectedAt),
        quantity: s.lines.reduce((n, l) => n + l.quantity, 0),
        place: 'objekt',
        source: s.project ? `${s.name} · ${s.project.title}` : s.name,
        supplier: s.supplier,
      });
    }
    for (const c of customsArrivals) {
      rows.push({
        date: day(c.arrivedOn),
        quantity: c.quantity,
        place: 'dogane',
        source: c.number,
        supplier: c.supplier,
      });
    }
    return groupReceipts(rows);
  }

  /**
   * «Të zëna për projekte» on a product: each request that holds it, with
   * the project, the day and the person who asked. Read with the same
   * rules as heldQuantities(), so the total is the tile's number.
   */
  async productReservations(productId: number) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException(`Produkti ${productId} nuk u gjet`);
    }
    const person = { select: { id: true, fullName: true } } as const;
    const project = { select: { id: true, title: true } } as const;
    const [requests, lines] = await Promise.all([
      this.prisma.stockRequest.findMany({
        where: { productId, status: StockRequestStatus.APPROVED },
        select: {
          id: true,
          quantity: true,
          note: true,
          createdAt: true,
          decidedAt: true,
          project,
          requestedBy: person,
          decidedBy: person,
        },
      }),
      this.prisma.transportRequestLine.findMany({
        where: { productId, ...reservedTransportLineWhere },
        select: {
          quantity: true,
          request: {
            select: {
              number: true,
              status: true,
              note: true,
              createdAt: true,
              neededBy: true,
              project,
              requestedBy: person,
            },
          },
        },
      }),
    ]);

    const rows: Reservation[] = [
      ...requests.map((r): Reservation => ({
        kind: 'kerkese',
        ref: `Kërkesë #${r.id}`,
        status: 'MIRATUAR',
        project: r.project,
        quantity: r.quantity,
        requestedAt: day(r.createdAt),
        requestedBy: r.requestedBy,
        approvedAt: r.decidedAt ? day(r.decidedAt) : null,
        approvedBy: r.decidedBy,
        neededBy: null,
        note: r.note,
      })),
      ...lines.map(({ quantity, request: t }): Reservation => ({
        kind: 'transport',
        ref: t.number,
        status: t.status === 'PLANIFIKUAR' ? 'PLANIFIKUAR' : 'KERKUAR',
        project: t.project,
        quantity,
        requestedAt: day(t.createdAt),
        requestedBy: t.requestedBy,
        approvedAt: null,
        approvedBy: null,
        neededBy: t.neededBy ? day(t.neededBy) : null,
        note: t.note,
      })),
    ];
    return listReservations(rows);
  }

  /**
   * "Stoku doganor": per product, how much was added as customs stock,
   * with the last time (most first). Only what was entered with
   * "Shto mall në stok" → Doganor.
   */
  async customs() {
    const groups = await this.prisma.stockMovement.groupBy({
      by: ['productId'],
      where: { customs: true, type: StockMovementType.IN },
      _sum: { quantity: true },
      _max: { occurredAt: true },
    });
    if (groups.length === 0) return [];
    const products = await this.prisma.product.findMany({
      where: { id: { in: groups.map((g) => g.productId) } },
      select: movementInclude.product.select,
    });
    const byId = new Map(products.map((p) => [p.id, p]));
    return groups
      .flatMap((g) => {
        const product = byId.get(g.productId);
        return product
          ? [
              {
                product: this.images.view(product),
                quantity: g._sum.quantity ?? 0,
                lastAt: g._max.occurredAt
                  ? g._max.occurredAt.toISOString().slice(0, 10)
                  : null,
              },
            ]
          : [];
      })
      .sort((a, b) => b.quantity - a.quantity);
  }

  async adjust(dto: CreateAdjustmentDto, userId: number) {
    const note = dto.note.trim();
    if (!note) throw new BadRequestException('Shkruani arsyen e korrigjimit');
    const movement = await this.prisma.$transaction(async (tx) => {
      await this.ledger.lock(tx, [dto.productId]);
      const before = await this.ledger.state(tx, dto.productId);
      const change = dto.countedQuantity - before.inStock;
      if (change === 0) {
        throw new BadRequestException(
          'Sasia e numëruar është e njëjtë me stokun',
        );
      }
      // Reserved and damaged units are physically there too.
      if (dto.countedQuantity < before.reserved + before.damaged) {
        throw new ConflictException(
          before.damaged > 0
            ? `Sasia e numëruar është më e vogël se sasia e rezervuar dhe e dëmtuar (${num(before.reserved + before.damaged)})`
            : `Sasia e numëruar është më e vogël se sasia e rezervuar (${num(before.reserved)})`,
        );
      }
      const created = await this.ledger.record(tx, {
        productId: dto.productId,
        type: StockMovementType.ADJUSTMENT,
        quantity: change,
        note,
        userId,
      });
      await this.ledger.notifyIfDropped(tx, before, userId);
      return created;
    });
    return toMovement(movement, this.images);
  }

  // ---------- Overview ----------

  async overview() {
    const [
      products,
      warehouseCount,
      pendingRequestCount,
      inTransitShipmentCount,
      siteShipmentCount,
      next,
      damagedReportCount,
    ] = await Promise.all([
      this.stockProducts(),
      this.prisma.warehouse.count(),
      this.prisma.stockRequest.count({
        where: { status: StockRequestStatus.PENDING },
      }),
      // To the depot, and straight to a site: two tabs, two counts.
      this.prisma.shipment.count({
        where: { status: ShipmentStatus.IN_TRANSIT, projectId: null },
      }),
      this.prisma.shipment.count({
        where: { status: ShipmentStatus.IN_TRANSIT, projectId: { not: null } },
      }),
      this.prisma.shipment.findFirst({
        where: { status: ShipmentStatus.IN_TRANSIT, projectId: null },
        orderBy: [{ expectedAt: 'asc' }, { id: 'asc' }],
        select: { id: true, name: true, origin: true, expectedAt: true },
      }),
      this.prisma.damageReport.count({
        where: { status: DamageStatus.REPORTED },
      }),
    ]);

    return {
      productCount: products.length,
      warehouseCount,
      belowMinimumCount: products.filter((p) => p.status !== StockStatus.OK)
        .length,
      outOfStockCount: products.filter((p) => p.status === StockStatus.OUT)
        .length,
      pendingRequestCount,
      inTransitShipmentCount,
      siteShipmentCount,
      // Every report waiting for a decision (any location)…
      damagedReportCount,
      // …and the units of those that hold stock back (in the warehouse).
      damagedUnits: products.reduce((sum, p) => sum + p.damaged, 0),
      nextArrival: next
        ? {
            shipmentId: next.id,
            name: next.name,
            origin: next.origin,
            expectedAt: day(next.expectedAt),
          }
        : null,
      alerts: await this.alerts(products),
    };
  }

  /** What needs attention: out of stock, under the minimum, and almost all asked for. */
  private async alerts(products: StockProduct[]) {
    const out = products.filter((p) => p.status === StockStatus.OUT);
    const low = products.filter((p) => p.status === StockStatus.LOW);
    const tight = products.filter(
      (p) =>
        p.status === StockStatus.OK && p.requested > 0 && p.requested >= p.free,
    );

    // Who is waiting, for the "tight" lines (one query for all of them).
    const pending = tight.length
      ? await this.prisma.stockRequest.findMany({
          where: {
            status: StockRequestStatus.PENDING,
            productId: { in: tight.map((p) => p.id) },
          },
          orderBy: { createdAt: 'asc' },
          select: {
            productId: true,
            quantity: true,
            requestedBy: { select: { fullName: true } },
          },
        })
      : [];

    const inTransit = (p: StockProduct) =>
      p.inTransit > 0 ? ` Në rrugë: ${qty(p.inTransit, p.unit)}.` : '';

    return [
      ...out.map((p) => ({
        productId: p.id,
        level: 'OUT' as const,
        title: `${shortName(p.name)} mbaroi`,
        detail:
          (p.requested > 0
            ? `Kërkesat në pritje kanë nevojë për ${qty(p.requested, p.unit)}.`
            : p.damaged > 0
              ? `${qty(p.damaged, p.unit)} në stok janë të dëmtuara.`
              : 'Nuk ka asnjë sasi në stok.') + inTransit(p),
      })),
      ...low.map((p) => ({
        productId: p.id,
        level: 'LOW' as const,
        title: `${shortName(p.name)} nën minimum`,
        detail:
          (p.reserved > 0 || p.damaged > 0
            ? `${qty(p.free, p.unit)} të lira (${[
                `${num(p.inStock)} në stok`,
                p.reserved > 0 && `${num(p.reserved)} të rezervuara`,
                p.damaged > 0 && `${num(p.damaged)} të dëmtuara`,
              ]
                .filter(Boolean)
                .join(', ')}), minimumi ${num(p.minQuantity)}.`
            : `${qty(p.inStock, p.unit)} në stok, minimumi ${num(p.minQuantity)}.`) +
          inTransit(p),
      })),
      ...tight.map((p) => {
        const waiting = pending.filter((r) => r.productId === p.id);
        // Pieces read "1 i lirë" / "3 të lira"; other units keep the unit.
        const unit = p.unit === StockUnit.PIECE ? '' : ` ${UNIT_LABEL[p.unit]}`;
        const free =
          p.free === 1 ? `1${unit} i lirë` : `${num(p.free)}${unit} të lira`;
        return {
          productId: p.id,
          level: 'TIGHT' as const,
          title: `${shortName(p.name)}: ${free}`,
          detail:
            waiting.length === 1
              ? `${waiting[0].requestedBy.fullName} ka kërkesë në pritje për ${qty(waiting[0].quantity, p.unit)}.`
              : `${waiting.length} kërkesa në pritje kanë nevojë për ${qty(p.requested, p.unit)}.`,
        };
      }),
    ];
  }
}
