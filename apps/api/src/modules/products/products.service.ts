import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  ProductCategory,
  ShipmentStatus,
  StockMovementType,
  StockRequestStatus,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { IMPORT_NOTE } from '../stock/stock-import.service';
import { ProductImagesService } from '../stock/product-images.service';
import { StockLedgerService } from '../stock/stock-ledger.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ensureMainSupplier } from './product-suppliers';

const HAS_HISTORY =
  'Produkti ka histori në stok (lëvizje, kërkesa, dërgesa ose dëmtime) dhe nuk mund të fshihet. Arkivojeni në vend të kësaj: largohet nga listat, historia mbetet.';

// Sent with every product so the catalogue can show who supplies it.
const include = {
  supplier: { select: { id: true, name: true, country: true } },
  _count: { select: { projectItems: true } },
} satisfies Prisma.ProductInclude;

type ProductWithSupplier = Prisma.ProductGetPayload<{
  include: typeof include;
}>;

interface ProductFilters {
  category?: ProductCategory;
  supplierId?: number;
  /** Only products with stock at or below this number. */
  maxStock?: number;
}

@Injectable()
export class ProductsService {
  constructor(
    private prisma: PrismaService,
    private ledger: StockLedgerService,
    private images: ProductImagesService,
  ) {}

  /** The response, with the photo as imageUrl + imageCredit. */
  private readonly view = (product: ProductWithSupplier) =>
    this.images.view(toResponse(product));

  async create(dto: CreateProductDto, userId: number) {
    await this.assertSupplierExists(dto.supplierId);
    const sku = normalizeSku(dto.sku);
    await this.assertSkuFree(sku);
    const { stockQuantity = 0, ...fields } = dto;

    // Stock only changes through the ledger: the product starts at 0 and the
    // initial quantity is written as an IN movement in the same transaction.
    const product = await this.prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: { ...fields, name: dto.name.trim(), sku },
      });
      await ensureMainSupplier(tx, created.id, dto.supplierId);
      if (stockQuantity > 0) {
        await this.ledger.record(tx, {
          productId: created.id,
          type: StockMovementType.IN,
          quantity: stockQuantity,
          note: 'Sasia fillestare',
          userId,
        });
      }
      return tx.product.findUniqueOrThrow({
        where: { id: created.id },
        include,
      });
    });
    return this.view(product);
  }

  async findAll({ category, supplierId, maxStock }: ProductFilters = {}) {
    const products = await this.prisma.product.findMany({
      where: {
        archivedAt: null,
        category,
        supplierId,
        ...(maxStock !== undefined && { stockQuantity: { lte: maxStock } }),
      },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
      include,
    });
    return products.map(this.view);
  }

  async findOne(id: number) {
    return this.view(await this.findProduct(id));
  }

  async update(id: number, dto: UpdateProductDto) {
    const existing = await this.findProduct(id);
    // The edit form may send the quantity back unchanged; that is fine.
    // Any other value must go through the stock module (IN or a count).
    const { stockQuantity, ...fields } = dto;
    if (
      stockQuantity !== undefined &&
      stockQuantity !== existing.stockQuantity
    ) {
      throw new BadRequestException(
        'Sasia në stok nuk ndryshohet këtu. Përdorni modulin e stokut (hyrje ose korrigjim pas numërimit).',
      );
    }
    if (dto.supplierId !== undefined) {
      await this.assertSupplierExists(dto.supplierId);
    }
    const sku = dto.sku === undefined ? undefined : normalizeSku(dto.sku);
    if (sku) await this.assertSkuFree(sku, id);

    const product = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id },
        data: {
          ...fields,
          ...(dto.name !== undefined && { name: dto.name.trim() }),
          sku,
        },
        include,
      });
      // A new main supplier joins the product's list of suppliers.
      if (dto.supplierId !== undefined) {
        await ensureMainSupplier(tx, id, dto.supplierId);
      }
      return updated;
    });
    return this.view(product);
  }

  /**
   * Archives a product (no longer sold or stocked) or brings it back. Its
   * history stays; it leaves the lists, pickers, alerts and reports.
   * Work still open on it (a request waiting or reserved, a shipment on the
   * way) has to be finished first: once archived nobody would see it.
   */
  async setArchived(id: number, archived: boolean) {
    const product = await this.findProduct(id);
    // Archiving twice keeps the first date; restoring twice changes nothing.
    if (archived === (product.archivedAt !== null)) return this.view(product);
    if (archived) await this.assertNothingOpen(id);
    return this.view(
      await this.prisma.product.update({
        where: { id },
        data: { archivedAt: archived ? new Date() : null },
        include,
      }),
    );
  }

  /** 409 while requests or shipments for the product are still open. */
  private async assertNothingOpen(id: number) {
    const [requests, inTransit] = await Promise.all([
      this.prisma.stockRequest.count({
        where: {
          productId: id,
          status: {
            in: [StockRequestStatus.PENDING, StockRequestStatus.APPROVED],
          },
        },
      }),
      this.prisma.shipmentLine.count({
        where: {
          productId: id,
          shipment: { status: ShipmentStatus.IN_TRANSIT },
        },
      }),
    ]);
    const open = [
      requests > 0 &&
        `${requests === 1 ? '1 kërkesë' : `${requests} kërkesa`} në pritje ose të miratuara (lëshojini, refuzojini ose anulojini)`,
      inTransit > 0 &&
        `${inTransit === 1 ? '1 dërgesë' : `${inTransit} rreshta dërgesash`} në rrugë (pranojini ose anulojini)`,
    ].filter(Boolean);
    if (open.length > 0) {
      throw new ConflictException(
        `Produkti nuk mund të arkivohet ende. Përfundoni më parë: ${open.join('; ')}.`,
      );
    }
  }

  async remove(id: number) {
    const product = await this.findProduct(id);
    // Quotes reference products; deleting one would rewrite past deals.
    if (product._count.projectItems > 0) {
      throw new ConflictException(
        `Ky produkt përdoret në ${product._count.projectItems === 1 ? '1 rresht projekti' : `${product._count.projectItems} rreshta projektesh`} dhe nuk mund të fshihet`,
      );
    }
    // The stock ledger must stay complete. The only exception is the
    // opening stock an Excel import wrote: a product imported by mistake
    // can still go, with that one movement. It is told apart by its note,
    // and by being a plain IN tied to no project, request or shipment.
    const opening = {
      productId: id,
      type: StockMovementType.IN,
      note: IMPORT_NOTE,
      projectId: null,
      requestId: null,
      shipmentId: null,
    };
    let deleted: ProductWithSupplier;
    try {
      // Checked and deleted in one transaction, so history written in
      // between can't be lost; the foreign keys catch anything that slips
      // through (P2003 below).
      deleted = await this.prisma.$transaction(async (tx) => {
        const [movements, requests, shipmentLines, damages] = await Promise.all(
          [
            tx.stockMovement.count({ where: { productId: id, NOT: opening } }),
            tx.stockRequest.count({ where: { productId: id } }),
            tx.shipmentLine.count({ where: { productId: id } }),
            tx.damageReport.count({ where: { productId: id } }),
          ],
        );
        if (movements + requests + shipmentLines + damages > 0) {
          throw new ConflictException(HAS_HISTORY);
        }
        await tx.stockMovement.deleteMany({ where: opening });
        return tx.product.delete({ where: { id }, include });
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2003'
      ) {
        throw new ConflictException(HAS_HISTORY);
      }
      throw e;
    }
    const response = this.view(deleted);
    await this.images.removeFolder(id).catch(() => undefined);
    return response;
  }

  private async findProduct(id: number): Promise<ProductWithSupplier> {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include,
    });
    if (!product) {
      throw new NotFoundException(`Produkti ${id} nuk u gjet`);
    }
    return product;
  }

  private async assertSupplierExists(supplierId: number) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: supplierId },
    });
    if (!supplier) {
      throw new BadRequestException(`Furnitori ${supplierId} nuk ekziston`);
    }
  }

  private async assertSkuFree(sku: string, exceptId?: number) {
    const taken = await this.prisma.product.findFirst({
      where: { sku, ...(exceptId !== undefined && { NOT: { id: exceptId } }) },
    });
    if (taken) {
      throw new ConflictException(
        `SKU "${sku}" përdoret tashmë nga "${taken.name}"`,
      );
    }
  }
}

// "pnl-ja-550 " and "PNL-JA-550" are the same SKU.
const normalizeSku = (sku: string) => sku.trim().toUpperCase();

// Decimal -> plain number for JSON, plus margin so the UI doesn't recompute it.
const toResponse = ({ _count, ...product }: ProductWithSupplier) => {
  const unitCost = product.unitCost.toNumber();
  const salePrice = product.salePrice.toNumber();
  return {
    ...product,
    unitCost,
    salePrice,
    // Share of the sale price that is profit, e.g. 25.5 (%). null when price is 0.
    marginPercent:
      salePrice > 0
        ? Math.round(((salePrice - unitCost) / salePrice) * 1000) / 10
        : null,
    usedInProjects: _count.projectItems,
  };
};
