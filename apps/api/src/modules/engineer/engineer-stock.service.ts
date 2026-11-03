import { BadRequestException, Injectable } from '@nestjs/common';
import {
  Prisma,
  ProductCategory,
  StockRequestStatus,
  StockRole,
  StockUnit,
} from '@prisma/client';
import { subDays } from 'date-fns';
import { PrismaService } from '../../database/prisma.service';
import { StockRequestsService } from '../stock/stock-requests.service';
import { StockService } from '../stock/stock.service';
import { CreateMaterialRequestDto } from './dto/material-request.dto';
import { UpdateCalcSettingsDto } from './dto/settings.dto';
import {
  CalcParams,
  DEFAULT_CALC_PARAMS,
  DEFAULT_CITY_YIELDS,
  SolarCatalog,
} from './solar-calc';

/** The engineer's requests stay listed this long after they are closed. */
const REQUESTS_VISIBLE_DAYS = 30;
const SETTINGS_ID = 1;

/** The categories the engineer works with; the rest show as kind null. */
const KIND_CATEGORIES: ProductCategory[] = [
  ProductCategory.PANEL,
  ProductCategory.INVERTER,
  ProductCategory.CABLE,
  ProductCategory.MOUNTING,
];

/** The request's state as the engineer sees it (ISSUED = picked up). */
const REQUEST_STATUS: Partial<Record<StockRequestStatus, string>> = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  ISSUED: 'PICKED_UP',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
};

type StockRequestResponse = Awaited<ReturnType<StockRequestsService['create']>>;

/** IMaterialRequest (the frontend's src/interfaces/engineer.ts). */
export const toMaterialRequest = (r: StockRequestResponse) => ({
  id: r.id,
  itemId: r.product.id,
  itemName: r.product.name,
  unit: r.product.unit,
  quantity: r.quantity,
  projectId: r.project?.id ?? null,
  projectName: r.project?.title ?? '',
  status: REQUEST_STATUS[r.status] ?? r.status,
  rejectReason: r.rejectReason,
  createdAt: r.createdAt,
});

export interface CalcSettings {
  params: CalcParams;
  cityYields: { city: string; yield: number }[];
  cableProductId: number | null;
  mountingProductId: number | null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * The stored JSON over the defaults: a key that is missing or not a number
 * keeps its default, so a settings row from an older version still works.
 */
function readSettings(data: Prisma.JsonValue | undefined): CalcSettings {
  const stored = isRecord(data) ? data : {};
  const params = { ...DEFAULT_CALC_PARAMS };
  if (isRecord(stored.params)) {
    for (const key of Object.keys(params) as (keyof CalcParams)[]) {
      const value = stored.params[key];
      if (typeof value === 'number' && Number.isFinite(value)) {
        params[key] = value;
      } else if (key === 'specificYieldOverride' && value === null) {
        params[key] = null;
      }
    }
  }
  const cities = Array.isArray(stored.cityYields)
    ? stored.cityYields.filter(
        (c): c is { city: string; yield: number } =>
          isRecord(c) &&
          typeof c.city === 'string' &&
          typeof c.yield === 'number',
      )
    : [];
  const id = (value: unknown) => (typeof value === 'number' ? value : null);
  return {
    params,
    cityYields: cities.length
      ? cities.map((c) => ({ city: c.city, yield: c.yield }))
      : DEFAULT_CITY_YIELDS.map((c) => ({ ...c })),
    cableProductId: id(stored.cableProductId),
    mountingProductId: id(stored.mountingProductId),
  };
}

// The engineer's stock screen, material requests, and what the calculator
// works from: the catalog (stock panels/inverters) and the settings.
// Requests go through StockRequestsService, so the stock workspace, its
// managers and their notifications see exactly the same requests.
@Injectable()
export class EngineerStockService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stock: StockService,
    private readonly requests: StockRequestsService,
  ) {}

  // ---------- Stock ----------

  async stockOverview(userId: number) {
    const [products, requests] = await Promise.all([
      this.stock.stockProducts(),
      this.myRequests(userId),
    ]);
    return {
      items: products.map((p) => ({
        id: p.id,
        name: p.name,
        kind: KIND_CATEGORIES.includes(p.category) ? p.category : null,
        unit: p.unit,
        onHand: p.inStock,
        reserved: p.reserved,
        // Damaged in the warehouse, waiting for a decision (not usable).
        damaged: p.damaged,
        imageUrl: p.imageUrl,
        imageCredit: p.imageCredit,
      })),
      requests: requests.map(toMaterialRequest),
    };
  }

  /**
   * The user's project requests of the last 30 days, plus every one still
   * PENDING or APPROVED (cancelled ones are not shown).
   */
  private myRequests(userId: number) {
    return this.requests.findWhere({
      requestedById: userId,
      projectId: { not: null },
      status: { not: StockRequestStatus.CANCELLED },
      OR: [
        {
          status: {
            in: [StockRequestStatus.PENDING, StockRequestStatus.APPROVED],
          },
        },
        {
          updatedAt: { gte: subDays(new Date(), REQUESTS_VISIBLE_DAYS) },
        },
      ],
    });
  }

  async requestMaterial(dto: CreateMaterialRequestDto, userId: number) {
    const created = await this.requests.createMany(
      dto.lines.map((line) => ({
        productId: line.itemId,
        quantity: line.quantity,
        projectId: dto.projectId,
      })),
      userId,
    );
    return created.map(toMaterialRequest);
  }

  /** The requester (or a manager) confirms the material left the warehouse. */
  async pickup(id: number, userId: number, role: StockRole) {
    return toMaterialRequest(await this.requests.issue(id, {}, userId, role));
  }

  // ---------- Catalog ----------

  /** What the calculator works from (and what a calculation stores). */
  catalog(settings?: CalcSettings): Promise<SolarCatalog> {
    return this.buildCatalog(settings, false);
  }

  /**
   * GET /engineer/catalog: the same, plus each item's photo (imageUrl,
   * imageCredit). Kept out of catalog(): signed links expire, so they must
   * never be saved inside a calculation's result.
   */
  catalogWithImages(): Promise<SolarCatalog> {
    return this.buildCatalog(undefined, true);
  }

  private async buildCatalog(
    settings: CalcSettings | undefined,
    withImages: boolean,
  ): Promise<SolarCatalog> {
    const { cableProductId, mountingProductId } =
      settings ?? (await this.settingsData());
    const products = await this.stock.stockProducts({
      category: { in: KIND_CATEGORIES },
    });
    type Row = (typeof products)[number];
    const image = (p: Row) =>
      withImages ? { imageUrl: p.imageUrl, imageCredit: p.imageCredit } : {};
    const line = (p: Row) => ({
      id: p.id,
      name: p.name,
      unit: p.unit,
      free: p.free,
      ...image(p),
    });
    const pick = (category: ProductCategory, id: number | null) =>
      products.find((p) => p.id === id && p.category === category) ??
      products.find((p) => p.category === category);
    const cable = pick(ProductCategory.CABLE, cableProductId);
    const mounting = pick(ProductCategory.MOUNTING, mountingProductId);
    return {
      panels: products
        .filter((p) => p.category === ProductCategory.PANEL && p.powerWatts)
        .map((p) => ({
          id: p.id,
          name: p.name,
          watts: p.powerWatts!,
          voc: p.vocVolts,
          price: p.unitCost,
          free: p.free,
          ...image(p),
        })),
      inverters: products
        .filter((p) => p.category === ProductCategory.INVERTER && p.powerWatts)
        .map((p) => ({
          id: p.id,
          name: p.name,
          kw: p.powerWatts! / 1000,
          vmax: p.maxDcVolts,
          price: p.unitCost,
          free: p.free,
          ...image(p),
        })),
      cable: cable ? line(cable) : null,
      mounting: mounting ? line(mounting) : null,
    };
  }

  // ---------- Settings ----------

  async settingsData(): Promise<CalcSettings> {
    const row = await this.prisma.engineerSettings.findUnique({
      where: { id: SETTINGS_ID },
    });
    return readSettings(row?.data);
  }

  async settings() {
    const row = await this.prisma.engineerSettings.findUnique({
      where: { id: SETTINGS_ID },
      include: { updatedBy: { select: { id: true, fullName: true } } },
    });
    return {
      ...readSettings(row?.data),
      updatedAt: row?.updatedAt ?? null,
      updatedBy: row?.updatedBy ?? null,
    };
  }

  async saveSettings(dto: UpdateCalcSettingsDto, userId: number) {
    const cableProductId = dto.cableProductId ?? null;
    const mountingProductId = dto.mountingProductId ?? null;
    const saved = await this.settingsData();
    await this.assertCategory(
      cableProductId,
      ProductCategory.CABLE,
      'kabllo',
      saved.cableProductId,
    );
    await this.assertCategory(
      mountingProductId,
      ProductCategory.MOUNTING,
      'konstruksion',
      saved.mountingProductId,
    );
    const seen = new Set<string>();
    const cityYields = dto.cityYields.map((c) => ({
      city: c.city.trim(),
      yield: c.yield,
    }));
    for (const c of cityYields) {
      const key = c.city.toLocaleLowerCase('sq');
      if (!c.city) throw new BadRequestException('Shkruani emrin e qytetit');
      if (seen.has(key)) {
        throw new BadRequestException(`Qyteti «${c.city}» është dy herë`);
      }
      seen.add(key);
    }
    const p = dto.params;
    const data: CalcSettings = {
      params: {
        specificYieldOverride: p.specificYieldOverride ?? null,
        dcAcRatio: p.dcAcRatio,
        panelAreaM2: p.panelAreaM2,
        spaceFactor: p.spaceFactor,
        coldFactor: p.coldFactor,
        cableReserve: p.cableReserve,
        electricityPrice: p.electricityPrice,
        marginPct: p.marginPct,
        labourPerKwp: p.labourPerKwp,
        transportEur: p.transportEur,
        mountingPerPanel: p.mountingPerPanel,
        cablePerM: p.cablePerM,
      },
      cityYields,
      cableProductId,
      mountingProductId,
    };
    const json = data as unknown as Prisma.InputJsonObject;
    await this.prisma.engineerSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, data: json, updatedById: userId },
      update: { data: json, updatedById: userId },
    });
    return this.settings();
  }

  /** `saved`: the one chosen before, kept even if archived since. */
  private async assertCategory(
    id: number | null,
    category: ProductCategory,
    word: string,
    saved: number | null,
  ) {
    if (id === null) return;
    const product = await this.prisma.product.findUnique({
      where: { id },
      select: { category: true, name: true, archivedAt: true },
    });
    if (!product || product.category !== category) {
      throw new BadRequestException(`Produkti ${id} nuk është ${word} në stok`);
    }
    // The calculator would price with a product nobody stocks any more.
    if (product.archivedAt !== null && id !== saved) {
      throw new BadRequestException(
        `${product.name} është arkivuar dhe nuk mund të zgjidhet.`,
      );
    }
  }
}

/** Mounting in sets covers several panels; other units count per panel. */
export const isSet = (unit: StockUnit) => unit === StockUnit.SET;
