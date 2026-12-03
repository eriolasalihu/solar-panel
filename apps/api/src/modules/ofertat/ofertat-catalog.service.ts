import { OFERTAT_TX } from './ofertat-tx';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  OfferCostSource,
  Prisma,
  ProductCategory,
  ProductSpec,
  ProductSpecKind,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ProductDocumentsService } from '../stock/product-documents.service';
import { OFERTAT_NO_PERMISSION } from './ofertat-access';
import { OfertatContext } from './ofertat.guard';
import { InverterSpec, PanelSpec } from './shared/ofertat-engine';
import { fmtEur } from './shared/ofertat-format';

type Tx = Prisma.TransactionClient | PrismaService;

/** Datasheet fields kept in ProductSpec, per kind (Stoku holds the rest). */
const PANEL_FIELDS = [
  'vmpV',
  'iscA',
  'impA',
  'betaVocPctC',
  'gammaPmaxPctC',
] as const;
const INVERTER_FIELDS = [
  'pacKw',
  'mpptMinV',
  'mpptMaxV',
  'imaxPerMpptA',
] as const;
const INVERTER_INTS = ['mpptCount', 'inputsPerMppt'] as const;
/** Fields that may be below zero (temperature coefficients). */
const SIGNED = new Set<string>(['betaVocPctC', 'gammaPmaxPctC']);

/** What "Konfirmo vlerat" needs: every value a check reads (spec 7.3). */
const PANEL_REQUIRED: [string, string][] = [
  ['pmaxW', 'Pmax'],
  ['vocV', 'Voc'],
  ['vmpV', 'Vmp'],
  ['iscA', 'Isc'],
  ['betaVocPctC', 'koeficienti i Voc'],
  ['gammaPmaxPctC', 'koeficienti i Pmax'],
  ['bifacial', 'bifacial'],
];
const INVERTER_REQUIRED: [string, string][] = [
  ['pacKw', 'fuqia AC'],
  ['vdcMaxV', 'tensioni DC më i lartë'],
  ['mpptMinV', 'MPPT nga'],
  ['mpptMaxV', 'MPPT deri'],
  ['mpptCount', 'numri i MPPT'],
  ['inputsPerMppt', 'hyrje për MPPT'],
  ['imaxPerMpptA', 'rryma për MPPT'],
];

export const COST_SOURCE_LABELS: Record<OfferCostSource, string> = {
  PURCHASE: 'Blerje',
  SUPPLIER_QUOTE: 'Ofertë furnitori',
  CONTRACT: 'Kontratë',
  ESTIMATE: 'Vlerësim',
};

const productSelect = {
  id: true,
  name: true,
  sku: true,
  category: true,
  powerWatts: true,
  vocVolts: true,
  maxDcVolts: true,
  unit: true,
  offerSpec: true,
} as const;

type CatalogProduct = Prisma.ProductGetPayload<{
  select: typeof productSelect;
}>;

const dec = (v: Prisma.Decimal | null | undefined) =>
  v === null || v === undefined ? null : v.toString();

/** The engine's panel values: Stoku's Pmax and Voc, the rest from ProductSpec. */
export function panelSpecOf(p: CatalogProduct): PanelSpec {
  const s = p.offerSpec;
  return {
    label: p.name,
    pmaxW: p.powerWatts ?? null,
    vocV: dec(p.vocVolts),
    vmpV: dec(s?.vmpV),
    iscA: dec(s?.iscA),
    betaVocPctC: dec(s?.betaVocPctC),
    gammaPmaxPctC: dec(s?.gammaPmaxPctC),
    bifacial: s?.bifacial ?? null,
  };
}

/** The engine's inverter values: Stoku's max DC voltage, the rest from ProductSpec. */
export function inverterSpecOf(p: CatalogProduct): InverterSpec {
  const s = p.offerSpec;
  return {
    label: p.name,
    pacKw: dec(s?.pacKw),
    vdcMaxV: p.maxDcVolts ?? null,
    mpptMinV: dec(s?.mpptMinV),
    mpptMaxV: dec(s?.mpptMaxV),
    mpptCount: s?.mpptCount ?? null,
    inputsPerMppt: s?.inputsPerMppt ?? null,
    imaxPerMpptA: dec(s?.imaxPerMpptA),
  };
}

const missingOf = (
  spec: PanelSpec | InverterSpec,
  required: [string, string][],
) =>
  required
    .filter(([k]) => {
      const v = (spec as unknown as Record<string, unknown>)[k];
      return v === null || v === undefined;
    })
    .map(([, label]) => label);

const numOrNull = (field: string, raw: unknown, integer = false) => {
  if (raw === null || raw === undefined || String(raw).trim() === '')
    return null;
  const text = String(raw).trim().replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(text)) {
    throw new BadRequestException(`Vlera «${String(raw)}» nuk është numër.`);
  }
  if (text.startsWith('-') && !SIGNED.has(field)) {
    throw new BadRequestException(
      `Vlera «${String(raw)}» nuk mund të jetë negative.`,
    );
  }
  if (integer && !/^\d+$/.test(text)) {
    throw new BadRequestException(
      `Vlera «${String(raw)}» duhet të jetë numër i plotë.`,
    );
  }
  return text;
};

/** Euro text ("1.234,50", "1234.5") to cents, exact. */
const centsOf = (raw: unknown) => {
  const text = String(raw ?? '')
    .trim()
    .replace(/\s/g, '');
  const normal = text.includes(',')
    ? text.replace(/\./g, '').replace(',', '.')
    : text;
  if (!/^\d+(\.\d{1,2})?$/.test(normal)) {
    throw new BadRequestException(
      `Kosto «${String(raw)}» nuk është shumë e vlefshme.`,
    );
  }
  const [whole, frac = ''] = normal.split('.');
  return BigInt(whole) * 100n + BigInt((frac + '00').slice(0, 2));
};

const isoDay = (raw: unknown) => {
  const text = String(raw ?? '').trim();
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(text) ||
    Number.isNaN(Date.parse(`${text}T00:00:00Z`))
  ) {
    throw new BadRequestException('Data e kostos nuk vlen.');
  }
  const day = new Date(`${text}T00:00:00Z`);
  if (day.getTime() > Date.now() + 24 * 3600 * 1000) {
    throw new BadRequestException(
      'Data e kostos nuk mund të jetë në të ardhmen.',
    );
  }
  return day;
};

// "Katalogu": the panels and inverters of Stoku with their datasheet values
// (Pmax, Voc and max DC voltage stay in Stoku; the rest in ProductSpec), the
// datasheet PDF, "Konfirmo vlerat", and the dated cost prices per product
// and per service. A new cost adds a row; the latest one is current.
@Injectable()
export class OfertatCatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly documents: ProductDocumentsService,
  ) {}

  /** Both lists; costs only with seeCost (rule A-12). */
  async view(ctx: OfertatContext) {
    const products = await this.prisma.product.findMany({
      where: {
        category: { in: [ProductCategory.PANEL, ProductCategory.INVERTER] },
      },
      select: productSelect,
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
    const docIds = products
      .map((p) => p.offerSpec?.datasheetDocId)
      .filter((x): x is number => typeof x === 'number');
    const docs = docIds.length
      ? await this.prisma.productDocument.findMany({
          where: { id: { in: docIds } },
          select: { id: true, productId: true, name: true },
        })
      : [];
    const people = await this.names(
      products
        .flatMap((p) => [p.offerSpec?.confirmedById ?? 0])
        .filter(Boolean),
    );

    const items = products.map((p) => {
      const panel = p.category === ProductCategory.PANEL;
      const spec = panel ? panelSpecOf(p) : inverterSpecOf(p);
      const missing = missingOf(
        spec,
        panel ? PANEL_REQUIRED : INVERTER_REQUIRED,
      );
      const doc = docs.find((d) => d.id === p.offerSpec?.datasheetDocId);
      return {
        productId: p.id,
        name: p.name,
        sku: p.sku,
        kind: panel ? 'PANEL' : 'INVERTER',
        spec,
        impA: dec(p.offerSpec?.impA),
        summary: summaryOf(spec, panel),
        missing,
        datasheet: doc
          ? {
              id: doc.id,
              name: doc.name,
              url: this.documents.signedUrl(doc.id),
            }
          : null,
        confirmed: p.offerSpec?.confirmedAt
          ? {
              at: p.offerSpec.confirmedAt,
              by: people.get(p.offerSpec.confirmedById ?? 0) ?? '—',
            }
          : null,
      };
    });

    const costs = ctx.can.seeCost ? await this.costs() : null;
    return {
      items,
      costs,
      sourceLabels: COST_SOURCE_LABELS,
      can: { edit: ctx.can.editCatalog, seeCost: ctx.can.seeCost },
    };
  }

  /** "Çmimet e kostos": the current cost of every product and service. */
  async costs(tx: Tx = this.prisma) {
    const rows = await tx.productCostPrice.findMany({
      orderBy: [{ costDate: 'desc' }, { id: 'desc' }],
      include: {
        product: {
          select: { id: true, name: true, sku: true, category: true },
        },
      },
    });
    const seen = new Set<string>();
    const current: typeof rows = [];
    const history = new Map<string, number>();
    for (const r of rows) {
      const k = r.productId ? `p${r.productId}` : `s${r.serviceKey}`;
      history.set(k, (history.get(k) ?? 0) + 1);
      if (seen.has(k)) continue;
      seen.add(k);
      current.push(r);
    }
    return current
      .map((r) => {
        const k = r.productId ? `p${r.productId}` : `s${r.serviceKey}`;
        return {
          id: r.id,
          productId: r.productId,
          serviceKey: r.serviceKey,
          name: r.product?.name ?? r.label ?? r.serviceKey ?? '—',
          sku: r.product?.sku ?? null,
          category: r.product?.category ?? null,
          unitCostCents: Number(r.unitCostCents),
          unitCostText: fmtEur(Number(r.unitCostCents), 2),
          unit: r.unit,
          source: r.source,
          costDate: r.costDate.toISOString().slice(0, 10),
          note: r.note,
          rows: history.get(k) ?? 1,
        };
      })
      .sort((a, b) =>
        a.productId === null && b.productId !== null
          ? 1
          : a.productId !== null && b.productId === null
            ? -1
            : a.name.localeCompare(b.name, 'sq'),
      );
  }

  /** The current cost of each product / service (for the offer and recipes). */
  async currentCostMap(tx: Tx = this.prisma) {
    const map = new Map<
      string,
      Awaited<ReturnType<OfertatCatalogService['costs']>>[number]
    >();
    for (const c of await this.costs(tx)) {
      map.set(c.productId ? `p${c.productId}` : `s${c.serviceKey}`, c);
    }
    return map;
  }

  /** A product's cost rows, newest first. */
  async costHistory(productId: number | null, serviceKey: string | null) {
    const rows = await this.prisma.productCostPrice.findMany({
      where: productId ? { productId } : { serviceKey },
      orderBy: [{ costDate: 'desc' }, { id: 'desc' }],
    });
    return rows.map((r) => ({
      id: r.id,
      unitCostCents: Number(r.unitCostCents),
      unit: r.unit,
      source: r.source,
      costDate: r.costDate.toISOString().slice(0, 10),
      note: r.note,
      createdAt: r.createdAt,
    }));
  }

  private async names(ids: number[]) {
    if (!ids.length) return new Map<number, string>();
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(ids)] } },
      select: { id: true, fullName: true },
    });
    return new Map(users.map((u) => [u.id, u.fullName]));
  }

  private async product(productId: number, tx: Tx = this.prisma) {
    const p = await tx.product.findUnique({
      where: { id: productId },
      select: productSelect,
    });
    if (!p) throw new NotFoundException(`Produkti ${productId} nuk u gjet`);
    if (
      p.category !== ProductCategory.PANEL &&
      p.category !== ProductCategory.INVERTER
    ) {
      throw new BadRequestException(
        'Vlerat teknike mbahen vetëm për panele dhe invertorë.',
      );
    }
    return p;
  }

  // ---------- datasheet values ----------

  /**
   * Saves the datasheet values. Pmax, Voc and the max DC voltage are written
   * on the Stoku product (Kalkulo reads them too); a change clears the
   * confirmation, so the lead engineer confirms again.
   */
  async saveSpec(
    ctx: OfertatContext,
    productId: number,
    body: Record<string, unknown>,
  ) {
    if (!ctx.can.editCatalog)
      throw new ForbiddenException(OFERTAT_NO_PERMISSION);
    return this.prisma.$transaction(async (tx) => {
      const p = await this.product(productId, tx);
      const panel = p.category === ProductCategory.PANEL;
      const kind = panel ? ProductSpecKind.PANEL : ProductSpecKind.INVERTER;
      const before = panel ? panelSpecOf(p) : inverterSpecOf(p);

      const specData: Record<string, unknown> = {};
      const productData: Prisma.ProductUpdateInput = {};
      if (panel) {
        for (const f of PANEL_FIELDS) {
          if (body[f] !== undefined) specData[f] = numOrNull(f, body[f]);
        }
        if (body.bifacial !== undefined) {
          const b = body.bifacial;
          if (b !== null && typeof b !== 'boolean')
            throw new BadRequestException('Bifacial: po ose jo.');
          specData.bifacial = b;
        }
        if (body.pmaxW !== undefined) {
          const v = numOrNull('pmaxW', body.pmaxW, true);
          productData.powerWatts = v === null ? null : Number(v);
        }
        if (body.vocV !== undefined)
          productData.vocVolts = numOrNull('vocV', body.vocV);
      } else {
        for (const f of INVERTER_FIELDS) {
          if (body[f] !== undefined) specData[f] = numOrNull(f, body[f]);
        }
        for (const f of INVERTER_INTS) {
          if (body[f] !== undefined) {
            const v = numOrNull(f, body[f], true);
            specData[f] = v === null ? null : Number(v);
          }
        }
        if (body.vdcMaxV !== undefined) {
          const v = numOrNull('vdcMaxV', body.vdcMaxV, true);
          productData.maxDcVolts = v === null ? null : Number(v);
        }
      }
      const minV = specData.mpptMinV ?? dec(p.offerSpec?.mpptMinV);
      const maxV = specData.mpptMaxV ?? dec(p.offerSpec?.mpptMaxV);
      if (
        minV !== null &&
        maxV !== null &&
        minV !== undefined &&
        maxV !== undefined &&
        new Prisma.Decimal(minV as string).greaterThan(
          new Prisma.Decimal(maxV as string),
        )
      ) {
        throw new BadRequestException('MPPT «nga» është mbi «deri».');
      }

      if (Object.keys(productData).length) {
        await tx.product.update({
          where: { id: productId },
          data: productData,
        });
      }
      await tx.productSpec.upsert({
        where: { productId },
        create: { productId, kind, ...specData, enteredById: ctx.user.id },
        update: {
          ...specData,
          enteredById: ctx.user.id,
          confirmedById: null,
          confirmedAt: null,
        },
      });
      const after = await this.product(productId, tx);
      const now = panel ? panelSpecOf(after) : inverterSpecOf(after);
      const diffs = Object.keys(now)
        .filter((k) => k !== 'label')
        .filter(
          (k) =>
            String((before as unknown as Record<string, unknown>)[k] ?? '–') !==
            String((now as unknown as Record<string, unknown>)[k] ?? '–'),
        )
        .map(
          (k) =>
            `${k} ${String((before as unknown as Record<string, unknown>)[k] ?? '–')} → ${String((now as unknown as Record<string, unknown>)[k] ?? '–')}`,
        );
      if (diffs.length) {
        await tx.guardChange.create({
          data: {
            byId: ctx.user.id,
            area: 'catalog',
            text: `${p.name}: ${diffs.join(', ')}`,
            reason: 'Vlerat nga fleta teknike',
          },
        });
      }
      return { productId, changed: diffs.length };
    }, OFERTAT_TX);
  }

  /** "Konfirmo vlerat": the lead engineer vouches for the values. */
  async confirmSpec(ctx: OfertatContext, productId: number) {
    if (!ctx.can.editCatalog)
      throw new ForbiddenException(OFERTAT_NO_PERMISSION);
    return this.prisma.$transaction(async (tx) => {
      const p = await this.product(productId, tx);
      const panel = p.category === ProductCategory.PANEL;
      const missing = missingOf(
        panel ? panelSpecOf(p) : inverterSpecOf(p),
        panel ? PANEL_REQUIRED : INVERTER_REQUIRED,
      );
      if (missing.length) {
        throw new BadRequestException(`Mungojnë: ${missing.join(', ')}.`);
      }
      if (p.offerSpec?.confirmedAt)
        return { productId, confirmedAt: p.offerSpec.confirmedAt };
      const spec = await tx.productSpec.update({
        where: { productId },
        data: { confirmedById: ctx.user.id, confirmedAt: new Date() },
      });
      await tx.guardChange.create({
        data: {
          byId: ctx.user.id,
          area: 'catalog',
          text: `${p.name}: vlerat u konfirmuan`,
          reason: 'Konfirmo vlerat',
        },
      });
      return { productId, confirmedAt: spec.confirmedAt };
    }, OFERTAT_TX);
  }

  /** Keeps the datasheet PDF as a product document and points the spec at it. */
  async uploadDatasheet(
    ctx: OfertatContext,
    productId: number,
    file: Express.Multer.File,
  ) {
    if (!ctx.can.editCatalog)
      throw new ForbiddenException(OFERTAT_NO_PERMISSION);
    const p = await this.product(productId);
    const doc = await this.documents.upload(
      productId,
      file,
      undefined,
      ctx.user.id,
    );
    await this.prisma.productSpec.upsert({
      where: { productId },
      create: {
        productId,
        kind:
          p.category === ProductCategory.PANEL
            ? ProductSpecKind.PANEL
            : ProductSpecKind.INVERTER,
        datasheetDocId: doc.id,
        enteredById: ctx.user.id,
      },
      update: { datasheetDocId: doc.id },
    });
    return doc;
  }

  // ---------- cost prices ----------

  /**
   * A new cost row (never an edit). For a product it also becomes the
   * product's unit cost in Stoku, when it is the newest by date.
   */
  async addCost(
    ctx: OfertatContext,
    body: {
      productId?: number | null;
      serviceKey?: string | null;
      label?: string | null;
      unitCost: string;
      unit?: string;
      source: OfferCostSource;
      costDate: string;
      note?: string | null;
    },
  ) {
    if (!ctx.can.editCatalog || !ctx.can.seeCost)
      throw new ForbiddenException(OFERTAT_NO_PERMISSION);
    const productId = body.productId ?? null;
    const serviceKey = body.serviceKey?.trim() || null;
    if ((productId === null) === (serviceKey === null)) {
      throw new BadRequestException('Zgjidh një produkt ose një shërbim.');
    }
    if (!Object.keys(COST_SOURCE_LABELS).includes(body.source)) {
      throw new BadRequestException('Burimi i kostos nuk vlen.');
    }
    const cents = centsOf(body.unitCost);
    const costDate = isoDay(body.costDate);
    return this.prisma.$transaction(async (tx) => {
      let name: string;
      let unit = body.unit?.trim() || 'copë';
      let label: string | null = null;
      if (productId !== null) {
        const p = await tx.product.findUnique({
          where: { id: productId },
          select: { id: true, name: true },
        });
        if (!p) throw new NotFoundException(`Produkti ${productId} nuk u gjet`);
        name = p.name;
      } else {
        if (!/^[a-z0-9_]{2,40}$/.test(serviceKey as string)) {
          throw new BadRequestException(
            'Kodi i shërbimit: vetëm shkronja të vogla, shifra dhe _.',
          );
        }
        const prev = await tx.productCostPrice.findFirst({
          where: { serviceKey },
          orderBy: [{ costDate: 'desc' }, { id: 'desc' }],
        });
        label = body.label?.trim() || prev?.label || null;
        if (!label)
          throw new BadRequestException('Shërbimi ka nevojë për një emër.');
        unit = body.unit?.trim() || prev?.unit || 'shërbim';
        name = label;
      }
      const row = await tx.productCostPrice.create({
        data: {
          productId,
          serviceKey,
          label,
          unitCostCents: cents,
          unit,
          source: body.source,
          costDate,
          note: body.note?.trim() || null,
          createdById: ctx.user.id,
        },
      });
      if (productId !== null) {
        const newest = await tx.productCostPrice.findFirst({
          where: { productId },
          orderBy: [{ costDate: 'desc' }, { id: 'desc' }],
        });
        if (newest?.id === row.id) {
          await tx.product.update({
            where: { id: productId },
            data: { unitCost: new Prisma.Decimal(cents.toString()).div(100) },
          });
        }
      }
      await tx.guardChange.create({
        data: {
          byId: ctx.user.id,
          area: 'catalog',
          text: `${name}: kosto ${fmtEur(Number(cents), 2)} / ${unit}, ${COST_SOURCE_LABELS[body.source].toLowerCase()}, ${body.costDate}`,
          reason: body.note?.trim() || 'Kosto e re',
        },
      });
      return { id: row.id };
    }, OFERTAT_TX);
  }
}

function summaryOf(spec: PanelSpec | InverterSpec, panel: boolean) {
  const n = (v: unknown, digits: number) =>
    v === null || v === undefined
      ? '–'
      : Number(v).toLocaleString('en-US', {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
        });
  if (panel) {
    const s = spec as PanelSpec;
    return `${n(s.pmaxW, 0)} W · Voc ${n(s.vocV, 1)} V · Isc ${n(s.iscA, 2)} A`;
  }
  const s = spec as InverterSpec;
  const inputs =
    s.mpptCount !== null && s.inputsPerMppt !== null
      ? s.mpptCount * s.inputsPerMppt
      : null;
  return `${n(s.pacKw, 0)} kW · deri ${n(s.vdcMaxV, 0)} V · ${inputs ?? '–'} hyrje`;
}

export type { CatalogProduct, ProductSpec };
export { productSelect as catalogProductSelect };
