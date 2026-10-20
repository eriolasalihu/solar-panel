import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ProductCategory, StockMovementType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { IMPORT_NOTE } from '../stock/stock-import.service';
import { ProductImagesService } from '../stock/product-images.service';
import { StockLedgerService } from '../stock/stock-ledger.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';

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

    const product = await this.prisma.product.update({
      where: { id },
      data: {
        ...fields,
        ...(dto.name !== undefined && { name: dto.name.trim() }),
        sku,
      },
      include,
    });
    return this.view(product);
  }

  /**
   * Archives a product (no longer sold or stocked) or brings it back. Its
   * history stays; it leaves the lists, pickers, alerts and reports.
   */
  async setArchived(id: number, archived: boolean) {
    await this.findProduct(id);
    return this.view(
      await this.prisma.product.update({
        where: { id },
        data: { archivedAt: archived ? new Date() : null },
        include,
      }),
    );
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
    // can still go, with that one movement.
    const opening = {
      productId: id,
      type: StockMovementType.IN,
      note: IMPORT_NOTE,
    };
    const [movements, requests, shipmentLines, damages] = await Promise.all([
      this.prisma.stockMovement.count({
        where: { productId: id, NOT: opening },
      }),
      this.prisma.stockRequest.count({ where: { productId: id } }),
      this.prisma.shipmentLine.count({ where: { productId: id } }),
      this.prisma.damageReport.count({ where: { productId: id } }),
    ]);
    if (movements + requests + shipmentLines + damages > 0) {
      throw new ConflictException(
        'Produkti ka histori në stok (lëvizje, kërkesa, dërgesa ose dëmtime) dhe nuk mund të fshihet. Arkivojeni në vend të kësaj: largohet nga listat, historia mbetet.',
      );
    }
    const deleted = this.view(
      await this.prisma.$transaction(async (tx) => {
        await tx.stockMovement.deleteMany({ where: opening });
        return tx.product.delete({ where: { id }, include });
      }),
    );
    await this.images.removeFolder(id).catch(() => undefined);
    return deleted;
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
