import { Injectable } from '@nestjs/common';
import {
  Prisma,
  ProductCategory,
  StockMovementType,
  StockUnit,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { StockImportDto } from './dto/stock-import.dto';
import { StockLedgerService } from './stock-ledger.service';
import {
  CATEGORY_LABEL,
  normalizeSku,
  num,
  SKU_PATTERN,
  UNIT_LABEL,
} from './stock.utils';
import { ensureMainSupplier } from '../products/product-suppliers';

type Tx = Prisma.TransactionClient;

/** The note on an import's opening stock (ProductsService.remove looks for it). */
export const IMPORT_NOTE = 'Importi nga Excel';
const NOTE = IMPORT_NOTE;
const UNKNOWN_SUPPLIER = 'Furnitor i panjohur';

type Action = 'CREATE' | 'UPDATE' | 'SKIP';

export interface ImportResult {
  created: number;
  updated: number;
  errors: { row: number; message: string }[];
  preview: { row: number; sku: string; name: string; action: Action }[];
}

/** One spreadsheet row after checking; undefined = column left empty. */
interface ParsedRow {
  sku: string;
  name: string;
  category: ProductCategory;
  unit?: StockUnit;
  quantity?: number;
  minQuantity?: number;
  warehouse?: string;
  location?: string;
  packaging?: string;
  supplier?: string;
  unitCost?: number;
  salePrice?: number;
}

// A row of the sheet (1-based, as in the sheet): either read, or why not.
type ParsedItem =
  | { row: number; data: ParsedRow }
  | {
      row: number;
      data?: undefined;
      error: string;
      raw: Record<string, unknown>;
    };

// Thrown at the end of a dry run so the transaction rolls everything back.
class DryRun extends Error {}

// "panel", "Panel", "PANEL" -> PANEL; "Tjeter" is accepted for "Tjetër".
const plain = (s: string) =>
  s.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const CATEGORY_BY_TEXT = new Map<string, ProductCategory>(
  Object.values(ProductCategory).flatMap((c) => [
    [plain(c), c],
    [plain(CATEGORY_LABEL[c]), c],
  ]),
);
const UNIT_BY_TEXT = new Map<string, StockUnit>(
  Object.values(StockUnit).flatMap((u) => [
    [plain(u), u],
    [plain(UNIT_LABEL[u]), u],
  ]),
);

class RowError extends Error {}

const text = (value: unknown, label: string, max = 200) => {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw new RowError(`${label} duhet të jetë tekst`);
  }
  const s = String(value).trim();
  if (!s) return undefined;
  if (s.length > max) {
    throw new RowError(`${label} duhet të ketë të shumtën ${max} karaktere`);
  }
  return s;
};

const number = (value: unknown, label: string) => {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'string' && !value.trim()) return undefined;
  // Excel in Albanian/German locales writes "12,50".
  const n =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number(value.trim().replace(',', '.'))
        : NaN;
  if (!Number.isFinite(n)) throw new RowError(`${label} duhet të jetë numër`);
  return n;
};

const wholeNumber = (value: unknown, label: string) => {
  const n = number(value, label);
  if (n === undefined) return undefined;
  if (!Number.isInteger(n) || n < 0 || n > 10_000_000) {
    throw new RowError(`${label} duhet të jetë numër i plotë 0 ose më i madh`);
  }
  return n;
};

const money = (value: unknown, label: string) => {
  const n = number(value, label);
  if (n === undefined) return undefined;
  if (n < 0 || n > 9_999_999_999) {
    throw new RowError(`${label} nuk mund të jetë negativ`);
  }
  return Math.round(n * 100) / 100;
};

function parseRow(raw: Record<string, unknown>): ParsedRow {
  const skuText = text(raw.sku, 'SKU', 50);
  if (!skuText) throw new RowError('SKU mungon');
  if (!SKU_PATTERN.test(skuText)) {
    throw new RowError(
      `SKU "${skuText}" nuk është i vlefshëm (2–50 shkronja, numra, pika ose viza)`,
    );
  }
  const name = text(raw.name, 'Emri');
  if (!name) throw new RowError('Emri mungon');

  const categoryText = text(raw.category, 'Kategoria');
  if (!categoryText) throw new RowError('Kategoria mungon');
  const category = CATEGORY_BY_TEXT.get(plain(categoryText));
  if (!category) {
    throw new RowError(
      `Kategoria "${categoryText}" nuk njihet (${Object.values(CATEGORY_LABEL).join(', ')})`,
    );
  }

  const unitText = text(raw.unit, 'Njësia');
  const unit = unitText ? UNIT_BY_TEXT.get(plain(unitText)) : undefined;
  if (unitText && !unit) {
    throw new RowError(
      `Njësia "${unitText}" nuk njihet (${Object.values(UNIT_LABEL).join(', ')})`,
    );
  }

  return {
    sku: normalizeSku(skuText),
    name,
    category,
    unit,
    quantity: wholeNumber(raw.quantity, 'Sasia'),
    minQuantity: wholeNumber(raw.minQuantity, 'Minimumi'),
    warehouse: text(raw.warehouse, 'Depoja', 100),
    location: text(raw.location, 'Vendndodhja'),
    packaging: text(raw.packaging, 'Paketimi'),
    supplier: text(raw.supplier, 'Furnitori'),
    unitCost: money(raw.unitCost, 'Kostoja'),
    salePrice: money(raw.salePrice, 'Çmimi i shitjes'),
  };
}

// Products from an Excel sheet, matched by SKU. Everything runs in one
// transaction; a dry run does all the work and then rolls it back, so the
// preview is exactly what a real import would do.
@Injectable()
export class StockImportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: StockLedgerService,
  ) {}

  async import(dto: StockImportDto, userId: number): Promise<ImportResult> {
    let result: ImportResult | undefined;
    try {
      await this.prisma.$transaction(
        async (tx) => {
          result = await this.run(tx, dto.rows, userId);
          if (dto.dryRun) throw new DryRun();
        },
        { timeout: 120_000, maxWait: 10_000 },
      );
    } catch (e) {
      if (!(e instanceof DryRun)) throw e;
    }
    // Set by run(): a dry run throws only after it.
    if (!result) throw new Error('Import produced no result');
    return result;
  }

  private async run(
    tx: Tx,
    rows: Record<string, unknown>[],
    userId: number,
  ): Promise<ImportResult> {
    const result: ImportResult = {
      created: 0,
      updated: 0,
      errors: [],
      preview: [],
    };

    // Check every row first; no database work for a row that is wrong.
    const parsed: ParsedItem[] = rows.map((raw, i) => {
      try {
        return { row: i + 1, data: parseRow(raw) };
      } catch (e) {
        if (!(e instanceof RowError)) throw e;
        return { row: i + 1, error: e.message, raw };
      }
    });

    // Existing products for these SKUs, locked so stock can't change under us.
    const skus = parsed.flatMap((p) => (p.data ? [p.data.sku] : []));
    const existing = await tx.product.findMany({
      where: { sku: { in: skus } },
    });
    await this.ledger.lock(
      tx,
      existing.map((p) => p.id),
    );
    const bySku = new Map(existing.map((p) => [p.sku, p]));

    const seen = new Map<string, number>(); // sku -> first row
    const warehouses = new Map<string, number>(); // lower-case name -> id
    const suppliers = new Map<string, number>();

    for (const item of parsed) {
      if (!item.data) {
        const raw = item.raw;
        result.errors.push({ row: item.row, message: item.error });
        result.preview.push({
          row: item.row,
          sku:
            typeof raw.sku === 'string'
              ? raw.sku.trim()
              : String(raw.sku ?? ''),
          name: typeof raw.name === 'string' ? raw.name.trim() : '',
          action: 'SKIP',
        });
        continue;
      }
      const row = item.data;
      const skip = (message: string) => {
        result.errors.push({ row: item.row, message });
        result.preview.push({
          row: item.row,
          sku: row.sku,
          name: row.name,
          action: 'SKIP',
        });
      };

      const firstRow = seen.get(row.sku);
      if (firstRow) {
        skip(`SKU ${row.sku} përsëritet (rreshti ${firstRow})`);
        continue;
      }
      seen.set(row.sku, item.row);

      const product = bySku.get(row.sku);
      if (product && row.quantity !== undefined) {
        const state = await this.ledger.state(tx, product.id);
        // Reserved and damaged units are physically there too.
        if (row.quantity < state.reserved + state.damaged) {
          skip(
            state.damaged > 0
              ? `Sasia ${num(row.quantity)} është më e vogël se sasia e rezervuar dhe e dëmtuar (${num(state.reserved + state.damaged)})`
              : `Sasia ${num(row.quantity)} është më e vogël se sasia e rezervuar (${num(state.reserved)})`,
          );
          continue;
        }
      }

      const warehouseId = row.warehouse
        ? await this.warehouseId(tx, row.warehouse, warehouses)
        : undefined;

      if (!product) {
        const supplierId = await this.supplierId(
          tx,
          row.supplier ?? UNKNOWN_SUPPLIER,
          suppliers,
        );
        const created = await tx.product.create({
          data: {
            sku: row.sku,
            name: row.name,
            category: row.category,
            unit: row.unit ?? StockUnit.PIECE,
            minQuantity: row.minQuantity ?? 0,
            warehouseId: warehouseId ?? null,
            location: row.location ?? null,
            packaging: row.packaging ?? null,
            supplierId,
            unitCost: row.unitCost ?? 0,
            salePrice: row.salePrice ?? 0,
          },
        });
        await ensureMainSupplier(tx, created.id, supplierId);
        if (row.quantity) {
          await this.ledger.record(tx, {
            productId: created.id,
            type: StockMovementType.IN,
            quantity: row.quantity,
            note: NOTE,
            userId,
          });
        }
        result.created++;
        result.preview.push({
          row: item.row,
          sku: row.sku,
          name: row.name,
          action: 'CREATE',
        });
        continue;
      }

      // Existing product: change only what the row fills in and differs.
      const supplierId = row.supplier
        ? await this.supplierId(tx, row.supplier, suppliers)
        : undefined;
      const wanted: Prisma.ProductUncheckedUpdateInput = {};
      if (row.name !== product.name) wanted.name = row.name;
      if (row.category !== product.category) wanted.category = row.category;
      if (row.unit && row.unit !== product.unit) wanted.unit = row.unit;
      if (
        row.minQuantity !== undefined &&
        row.minQuantity !== product.minQuantity
      ) {
        wanted.minQuantity = row.minQuantity;
      }
      if (warehouseId !== undefined && warehouseId !== product.warehouseId) {
        wanted.warehouseId = warehouseId;
      }
      if (row.location && row.location !== product.location) {
        wanted.location = row.location;
      }
      if (row.packaging && row.packaging !== product.packaging) {
        wanted.packaging = row.packaging;
      }
      if (supplierId !== undefined && supplierId !== product.supplierId) {
        wanted.supplierId = supplierId;
      }
      if (
        row.unitCost !== undefined &&
        row.unitCost !== product.unitCost.toNumber()
      ) {
        wanted.unitCost = row.unitCost;
      }
      if (
        row.salePrice !== undefined &&
        row.salePrice !== product.salePrice.toNumber()
      ) {
        wanted.salePrice = row.salePrice;
      }
      const change =
        row.quantity === undefined ? 0 : row.quantity - product.stockQuantity;

      if (Object.keys(wanted).length === 0 && change === 0) {
        result.preview.push({
          row: item.row,
          sku: row.sku,
          name: row.name,
          action: 'SKIP',
        });
        continue;
      }
      if (Object.keys(wanted).length > 0) {
        await tx.product.update({ where: { id: product.id }, data: wanted });
      }
      if (wanted.supplierId !== undefined && supplierId !== undefined) {
        await ensureMainSupplier(tx, product.id, supplierId);
      }
      if (change !== 0) {
        const before = await this.ledger.state(tx, product.id);
        await this.ledger.record(tx, {
          productId: product.id,
          type: StockMovementType.ADJUSTMENT,
          quantity: change,
          note: NOTE,
          userId,
        });
        await this.ledger.notifyIfDropped(tx, before, userId);
      }
      result.updated++;
      result.preview.push({
        row: item.row,
        sku: row.sku,
        name: row.name,
        action: 'UPDATE',
      });
    }
    return result;
  }

  /** Finds a warehouse by name (any case) or creates it. */
  private async warehouseId(tx: Tx, name: string, cache: Map<string, number>) {
    const key = name.toLowerCase();
    if (!cache.has(key)) {
      const found = await tx.warehouse.findFirst({
        where: { name: { equals: name, mode: 'insensitive' } },
        select: { id: true },
      });
      cache.set(
        key,
        found?.id ??
          (await tx.warehouse.create({ data: { name }, select: { id: true } }))
            .id,
      );
    }
    return cache.get(key);
  }

  /** Finds a supplier by name (any case) or creates it (country "Kinë"). */
  private async supplierId(
    tx: Tx,
    name: string,
    cache: Map<string, number>,
  ): Promise<number> {
    const key = name.toLowerCase();
    const cached = cache.get(key);
    if (cached !== undefined) return cached;
    const found = await tx.supplier.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
      orderBy: { id: 'asc' },
      select: { id: true },
    });
    const id =
      found?.id ??
      (
        await tx.supplier.create({
          data: { name, country: 'Kinë' },
          select: { id: true },
        })
      ).id;
    cache.set(key, id);
    return id;
  }
}
