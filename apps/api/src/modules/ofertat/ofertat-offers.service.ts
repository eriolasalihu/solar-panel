import { OFERTAT_TX } from './ofertat-tx';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  OfferBasis,
  OfferCostSource,
  OfferDocumentKind,
  OfferPriceSource,
  OfferProjectType,
  OfferQtySource,
  OfferStartKind,
  OfferStatus,
  GuardResultKind,
  GuardRoute,
  GuardTrigger,
  Prisma,
  ProductCategory,
  ProjectEventKind,
  ProjectStage,
  ShipmentStatus,
  DealOutcome,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ProjectFilesStorage } from '../../integrations/storage/project-files.storage';
import { UrlSigner } from '../../integrations/storage/url-signer';
import { isOwner } from '../../common/company-roles';
import { heldQuantities } from '../stock/stock-quantities';
import { freeQuantity } from '../stock/stock.utils';
import { OFERTAT_NO_PERMISSION, ofertatUserSelect } from './ofertat-access';
import {
  catalogProductSelect,
  inverterSpecOf,
  OfertatCatalogService,
  panelSpecOf,
} from './ofertat-catalog.service';
import { OfertatLimitsService } from './ofertat-limits.service';
import { OfertatSettings } from './ofertat-limits';
import { engineBasis, OfertatRecipesService } from './ofertat-recipes.service';
import { OfertatContext } from './ofertat.guard';
import {
  Basis,
  CHECK_TITLES,
  CheckOutcome,
  CostGroupDef,
  CostSource,
  DocumentKind,
  Evaluation,
  GuardLimits,
  layoutFromPanelCount,
  ProjectType,
  Requirement,
} from './shared/ofertat-engine';
import { Q } from './shared/ofertat-exact';
import { fmtEur, fmtEurPerWp, fmtNum, fmtShare } from './shared/ofertat-format';
import {
  DraftLine,
  evaluateDraft,
  OfferContext,
  OfferDraft,
  PaymentStep,
  StockInfo,
} from './shared/ofertat-offer';

type Tx = Prisma.TransactionClient | PrismaService;

const URL_PURPOSE = 'offer-document';
const URL_TTL_SECONDS = 12 * 60 * 60;

// ---------------------------------------------------------------- words

export const TYPE_LABELS: Record<OfferProjectType, string> = {
  KULM: 'Kulm',
  TOKE: 'Tokë',
};

/** Stored statuses plus the two derived ones (7.1). */
export type ListStatus = OfferStatus | 'GATI_PER_PDF' | 'E_BLLOKUAR';

export const STATUS_LABELS: Record<ListStatus, string> = {
  DRAFT: 'Draft',
  GATI_PER_PDF: 'Gati për PDF',
  E_BLLOKUAR: 'E bllokuar',
  PRET_MIRATIM: 'Pret miratim',
  E_KTHYER: 'E kthyer',
  E_MIRATUAR: 'E miratuar',
  E_DERGUAR: 'E dërguar',
  E_PRANUAR: 'E pranuar',
  E_REFUZUAR: 'E refuzuar',
  E_SKADUAR: 'E skaduar',
  E_ANULUAR: 'E anuluar',
};

export const START_TEXT: Record<OfferStartKind, string> = {
  PROJECT: 'nisur nga projekti',
  SIMILAR: 'nisur nga një ofertë e ngjashme',
  ZERO: 'nisur nga zero',
};

export const DOC_KIND: Record<OfferDocumentKind, DocumentKind | null> = {
  STATICS_REPORT: 'statics_report',
  GRID_CONSENT: 'grid_consent',
  SOIL_STUDY: 'soil_study',
  OFFER_PDF: null,
  OTHER: null,
};

export const DOC_LABELS: Record<OfferDocumentKind, string> = {
  STATICS_REPORT: 'Raporti statik i kulmit',
  GRID_CONSENT: 'Pëlqimi për kyçje',
  SOIL_STUDY: 'Studimi gjeoteknik',
  OFFER_PDF: 'Oferta PDF',
  OTHER: 'Dokument tjetër',
};

export const LOCKED = 'Oferta është e mbyllur për ndryshime.';

// ---------------------------------------------------------------- mapping

const engineType = (t: OfferProjectType): ProjectType =>
  t === OfferProjectType.KULM ? 'kulm' : 'toke';

export const COST_TO_ENGINE: Record<OfferCostSource, CostSource> = {
  PURCHASE: 'purchase',
  SUPPLIER_QUOTE: 'supplier_quote',
  CONTRACT: 'contract',
  ESTIMATE: 'estimate',
};
const COST_FROM_ENGINE: Record<CostSource, OfferCostSource> = {
  purchase: OfferCostSource.PURCHASE,
  supplier_quote: OfferCostSource.SUPPLIER_QUOTE,
  contract: OfferCostSource.CONTRACT,
  estimate: OfferCostSource.ESTIMATE,
};
const BASIS_FROM_ENGINE: Record<Basis, OfferBasis> = {
  per_panel: OfferBasis.PER_PANEL,
  per_inverter: OfferBasis.PER_INVERTER,
  per_kwp: OfferBasis.PER_KWP,
  fixed: OfferBasis.FIXED,
};

const dec = (v: Prisma.Decimal | null | undefined) =>
  v === null || v === undefined ? null : v.toString();
export const day = (d: Date | null | undefined) =>
  d ? d.toISOString().slice(0, 10) : null;
export const todayIso = () => new Date().toISOString().slice(0, 10);

export const versionInclude = {
  techSheet: true,
  lines: {
    orderBy: [
      { sort: 'asc' },
      { id: 'asc' },
    ] as Prisma.OfferLineOrderByWithRelationInput[],
  },
} satisfies Prisma.OfferVersionInclude;

export type VersionRow = Prisma.OfferVersionGetPayload<{
  include: typeof versionInclude;
}>;
export type OfferRow = Prisma.OfferGetPayload<object>;

/** The page's draft from the stored rows. */
export function draftOf(offer: OfferRow, v: VersionRow): OfferDraft {
  const t = v.techSheet;
  return {
    clientName: offer.clientName,
    siteName: offer.siteName,
    municipality: offer.municipality,
    projectType: engineType(offer.projectType),
    roofType: offer.roofType,
    mountType: t?.mountType ?? null,
    panelProductId: t?.panelProductId ?? null,
    inverterProductId: t?.inverterProductId ?? null,
    strings: t?.strings ?? 0,
    panelsPerString: t?.panelsPerString ?? 0,
    inverters: t?.inverters ?? 1,
    sketchPanelCount: t?.sketchPanelCount ?? null,
    tminC: dec(t?.tminC),
    tcellMaxC: dec(t?.tcellMaxC),
    gridConsentKw: dec(t?.gridConsentKw),
    gridConsentSource: t?.gridConsentSource ?? null,
    pvgisKwhKwp: dec(t?.pvgisKwhKwp),
    promisedKwhKwp: dec(v.promisedYieldKwhKwp),
    lines: v.lines.map((l): DraftLine => ({
      key: l.key,
      groupKey: l.costGroupKey,
      label: l.label,
      productId: l.productId,
      serviceKey: l.serviceKey,
      unit: l.unit,
      qtySource: l.basis === null ? 'hand' : 'recipe',
      basis: l.basis ? engineBasis(l.basis) : null,
      factor: dec(l.factor),
      qtyHand:
        l.basis === null || l.qtySource === OfferQtySource.HAND
          ? Q.of(l.qty.toString())
              .toFixed(6)
              .replace(/\.?0+$/, '')
          : null,
      unitCostCents: l.unitCostCents === null ? null : Number(l.unitCostCents),
      costSource: l.costSource ? COST_TO_ENGINE[l.costSource] : null,
      costDate: day(l.costDate),
      leadTimeWeeks: l.leadTimeWeeks,
      excluded: l.excluded,
      exclusionNote: l.exclusionNote,
    })),
    reserveBp: v.reserveBp,
    targetMarginBp: v.targetMarginBp,
    typedPriceCents:
      v.priceSource === OfferPriceSource.TYPED ? Number(v.priceCents) : null,
    standardMarginBp: v.standardMarginBp,
    vatBp: v.vatBp,
    paymentPlan: (v.paymentPlan as unknown as PaymentStep[]) ?? [],
    validityDays: v.validityDays,
    deliveryWeeks: v.deliveryWeeks,
    deliveryNote: v.deliveryNote,
    workmanshipWarrantyYears: v.workmanshipWarrantyYears,
    inclusions: v.inclusions,
    exclusions: v.exclusions,
    conditions: v.conditions,
  };
}

/** Commercial checks a role without cost access sees as pass / fail only. */
const COST_CHECK = (c: CheckOutcome) =>
  c.family === 'A' || c.key === 'B1_cost_groups';

/** A-12: what a role without seeCost may receive of a run. */
export function checksFor(checks: CheckOutcome[], seeCost: boolean) {
  if (seeCost) return checks;
  return checks.map((c) =>
    COST_CHECK(c)
      ? { ...c, valueText: '', limitText: '', message: '', fix: null }
      : c,
  );
}

/** A-12: the draft without any cost, price or margin. */
function draftFor(d: OfferDraft, seeCost: boolean): OfferDraft {
  if (seeCost) return d;
  return {
    ...d,
    lines: d.lines.map((l) => ({
      ...l,
      unitCostCents: null,
      costSource: null,
      costDate: null,
    })),
    targetMarginBp: 0,
    typedPriceCents: null,
    standardMarginBp: 0,
    reserveBp: 0,
  };
}

/** A-12: the limits without the commercial ones. */
export function limitsFor(l: GuardLimits, seeCost: boolean): GuardLimits {
  if (seeCost) return l;
  return {
    ...l,
    wpMinEur: null,
    wpMaxEur: null,
    marginMinBp: null,
    marginFloorBp: null,
    discountMaxBp: null,
    valueLevel1Cents: null,
    valueLevel2Cents: null,
    reserveMinBp: null,
  };
}

/** "Të gjitha kalojnë", "1 dështon · 1 mungon", "1 bllokon" (8.1). */
export function rojaText(e: Evaluation): string {
  const s = e.summary;
  if (s.block) return `${s.block} bllokon`;
  const parts: string[] = [];
  if (s.fail) parts.push(`${s.fail} dështon`);
  if (s.missing) parts.push(`${s.missing} mungon`);
  if (s.overValue) parts.push('mbi kufi');
  if (!parts.length)
    return s.warning
      ? `Të gjitha kalojnë · ${s.warning} vërejtje`
      : 'Të gjitha kalojnë';
  return parts.join(' · ');
}

/** The guard's line in the trail: "18 kalojnë, 1 mungon, 1 vërejtje" (8.9). */
export function runText(e: Evaluation): string {
  const s = e.summary;
  return [
    `${s.pass} kalojnë`,
    s.fail ? `${s.fail} dështon` : null,
    s.missing ? `${s.missing} mungon` : null,
    s.block ? `${s.block} bllokon` : null,
    s.overValue ? 'mbi kufirin e vlerës' : null,
    s.warning ? `${s.warning} vërejtje` : null,
  ]
    .filter(Boolean)
    .join(', ');
}

/** What a stored run is compared by: the route and each check's result. */
const runPrint = (
  route: string,
  results: { checkKey: string; result: string }[],
) =>
  `${route}|${results
    .map((r) => `${r.checkKey}:${r.result}`)
    .sort()
    .join(',')}`;

/** Statuses whose current version may be edited (7.1, 7.2). */
export const EDITABLE: OfferStatus[] = [
  OfferStatus.DRAFT,
  OfferStatus.E_KTHYER,
];

const toJson = (v: unknown) =>
  JSON.parse(JSON.stringify(v)) as Prisma.InputJsonObject;

// ---------------------------------------------------------------- checks

const bad = (message: string) => new BadRequestException(message);

const intIn = (raw: unknown, min: number, max: number, what: string) => {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max)
    throw bad(`${what}: duhet të jetë numër i plotë ${min}–${max}.`);
  return n;
};

const decOrNull = (
  raw: unknown,
  what: string,
  opts: { signed?: boolean; max?: number } = {},
) => {
  if (raw === null || raw === undefined || String(raw).trim() === '')
    return null;
  const text = String(raw).trim().replace(',', '.');
  const re = opts.signed ? /^-?\d+(\.\d{1,6})?$/ : /^\d+(\.\d{1,6})?$/;
  if (!re.test(text)) throw bad(`${what}: «${String(raw)}» nuk është numër.`);
  if (opts.max !== undefined && Number(text) > opts.max)
    throw bad(`${what}: vlera kalon ${opts.max}.`);
  return text;
};

const text = (raw: unknown, max: number, what: string, required = false) => {
  const t = String(raw ?? '').trim();
  if (required && !t) throw bad(`Shkruaj ${what}.`);
  if (t.length > max) throw bad(`${what}: më së shumti ${max} shkronja.`);
  return t;
};

const textList = (raw: unknown, what: string) => {
  if (!Array.isArray(raw)) throw bad(`${what}: lista nuk vlen.`);
  if (raw.length > 30) throw bad(`${what}: më së shumti 30 rreshta.`);
  return raw.map((x) => text(x, 300, what)).filter(Boolean);
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

// ---------------------------------------------------------------- service

/** One row of the list (8.1). */
export interface ListRow {
  id: number;
  number: string;
  year: number;
  versionNo: number;
  date: string | null;
  siteName: string;
  clientName: string;
  projectType: OfferProjectType;
  typeLabel: string;
  kwpText: string;
  priceCents: number | null;
  priceText: string | null;
  perWpText: string | null;
  marginText: string | null;
  route: string;
  roja: string;
  status: ListStatus;
  statusLabel: string;
  contextLine: string;
  validUntil: string | null;
  mine: boolean;
  preparedBy: string;
  cancelled: boolean;
}

// Ofertë e re (spec 8.1–8.5), phase 2: the list, how an offer opens (three
// starts), the working page's data and its autosave, and the documents of
// an offer. The engine (shared/) gives every number; the server's result
// is the one that counts, the page recalculates the same way (4.3). Guard
// runs are stored from phase 3; the list evaluates on read.
@Injectable()
export class OfertatOffersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly limitsService: OfertatLimitsService,
    private readonly catalog: OfertatCatalogService,
    private readonly recipes: OfertatRecipesService,
    private readonly files: ProjectFilesStorage,
    private readonly signer: UrlSigner,
  ) {}

  // ---------- shared pieces ----------

  async costGroups(type: ProjectType, tx: Tx = this.prisma) {
    const rows = await tx.costGroup.findMany({
      where: { active: true },
      orderBy: [{ sort: 'asc' }, { id: 'asc' }],
    });
    return rows.map((g): CostGroupDef & { sort: number } => ({
      key: g.key,
      label: g.label,
      required: (type === 'kulm'
        ? g.requiredKulm
        : g.requiredToke
      ).toLowerCase() as Requirement,
      bucket: g.bucket as CostGroupDef['bucket'],
      sort: g.sort,
    }));
  }

  async products(ids: (number | null)[], tx: Tx = this.prisma) {
    const wanted = [...new Set(ids.filter((x): x is number => x !== null))];
    const rows = wanted.length
      ? await tx.product.findMany({
          where: { id: { in: wanted } },
          select: catalogProductSelect,
        })
      : [];
    return new Map(rows.map((p) => [p.id, p]));
  }

  /** Everything an offer is judged against, besides its draft. */
  async contextOf(
    offerId: number | null,
    d: OfferDraft,
    tx: Tx = this.prisma,
    cache?: { limits?: Map<ProjectType, GuardLimits> },
  ): Promise<OfferContext> {
    const limits =
      cache?.limits?.get(d.projectType) ??
      (await this.limitsService.limits(d.projectType, tx));
    const [groups, matrix, products, docs] = await Promise.all([
      this.costGroups(d.projectType, tx),
      tx.mountRoofMatrix.findMany(),
      this.products([d.panelProductId, d.inverterProductId], tx),
      offerId
        ? tx.offerDocument.findMany({
            where: { offerId, cancelledAt: null },
            select: { kind: true },
          })
        : Promise.resolve([]),
    ]);
    const documents: Partial<Record<DocumentKind, boolean>> = {};
    for (const doc of docs) {
      const k = DOC_KIND[doc.kind];
      if (k) documents[k] = true;
    }
    const panel = d.panelProductId ? products.get(d.panelProductId) : null;
    const inverter = d.inverterProductId
      ? products.get(d.inverterProductId)
      : null;
    return {
      limits,
      panel: panel ? panelSpecOf(panel) : null,
      inverter: inverter ? inverterSpecOf(inverter) : null,
      documents,
      mountRoofMatrix: matrix.map((m) => ({
        mountType: m.mountType,
        roofType: m.roofType,
        allowed: m.allowed,
      })),
      costGroups: groups,
      today: todayIso(),
    };
  }

  /** Free stock, goods on the way to the depot and the next arrival (6.8). */
  async stockFor(ids: number[]): Promise<Record<number, StockInfo>> {
    const wanted = [...new Set(ids)];
    if (!wanted.length) return {};
    const [products, held, shipments] = await Promise.all([
      this.prisma.product.findMany({
        where: { id: { in: wanted } },
        select: { id: true, stockQuantity: true },
      }),
      heldQuantities(this.prisma, wanted),
      this.prisma.shipment.findMany({
        where: {
          status: ShipmentStatus.IN_TRANSIT,
          projectId: null,
          lines: { some: { productId: { in: wanted } } },
        },
        orderBy: [{ expectedAt: 'asc' }, { id: 'asc' }],
        select: {
          expectedAt: true,
          lines: {
            where: { productId: { in: wanted } },
            select: { productId: true, quantity: true },
          },
        },
      }),
    ]);
    const out: Record<number, StockInfo> = {};
    for (const p of products) {
      out[p.id] = {
        free: freeQuantity(p.stockQuantity, held(p.id)),
        arriving: 0,
        nextArrival: null,
      };
    }
    for (const s of shipments) {
      for (const l of s.lines) {
        const e = out[l.productId];
        if (!e) continue;
        e.arriving += l.quantity;
        e.nextArrival ??= day(s.expectedAt);
      }
    }
    return out;
  }

  async names(ids: (number | null | undefined)[]) {
    const wanted = [...new Set(ids.filter((x): x is number => !!x))];
    const users = wanted.length
      ? await this.prisma.user.findMany({
          where: { id: { in: wanted } },
          select: { id: true, fullName: true },
        })
      : [];
    return new Map(users.map((u) => [u.id, u.fullName]));
  }

  async owners() {
    const users = await this.prisma.user.findMany({
      where: { active: true },
      select: ofertatUserSelect,
    });
    return users
      .filter((u) => isOwner(u))
      .map((u) => ({ id: u.id, fullName: u.fullName }));
  }

  async loadOffer(id: number, tx: Tx = this.prisma) {
    const offer = await tx.offer.findUnique({ where: { id } });
    if (!offer) throw new NotFoundException('Oferta nuk u gjet.');
    const version = offer.currentVersionId
      ? await tx.offerVersion.findUnique({
          where: { id: offer.currentVersionId },
          include: versionInclude,
        })
      : null;
    if (!version) throw new NotFoundException('Oferta nuk ka version.');
    return { offer, version };
  }

  canOpen(ctx: OfertatContext, status: OfferStatus) {
    // Logistics sees only the quantities of accepted offers (spec 9).
    if (ctx.access === 'LOGJISTIKA' && status !== OfferStatus.E_PRANUAR) {
      throw new ForbiddenException(
        'Logjistika sheh vetëm sasitë e ofertave të pranuara.',
      );
    }
  }

  /** Derived status of the list (7.1). */
  listStatus(status: OfferStatus, e: Evaluation | null): ListStatus {
    if (status !== OfferStatus.DRAFT || !e) return status;
    if (e.summary.route === 'bllokuar') return 'E_BLLOKUAR';
    if (e.summary.route === 'shkalla_0') return 'GATI_PER_PDF';
    return status;
  }

  // ---------- the list (8.1) ----------

  async list(ctx: OfertatContext) {
    const seeCost = ctx.can.seeCost;
    const offers = await this.prisma.offer.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    const versions = await this.prisma.offerVersion.findMany({
      where: {
        id: {
          in: offers
            .map((o) => o.currentVersionId)
            .filter((x): x is number => x !== null),
        },
      },
      include: versionInclude,
    });
    const byId = new Map(versions.map((v) => [v.id, v]));
    // A locked version is shown as it was judged (its last stored run).
    const runs = await this.prisma.guardRun.findMany({
      where: {
        versionId: { in: versions.filter((v) => v.lockedAt).map((v) => v.id) },
      },
      orderBy: [{ ranAt: 'desc' }, { id: 'desc' }],
    });
    const lastRun = new Map<number, (typeof runs)[number]>();
    for (const r of runs)
      if (!lastRun.has(r.versionId)) lastRun.set(r.versionId, r);
    const limits = new Map<ProjectType, GuardLimits>([
      ['kulm', await this.limitsService.limits('kulm')],
      ['toke', await this.limitsService.limits('toke')],
    ]);
    const people = await this.names(offers.map((o) => o.preparedById));
    const today = todayIso();
    const year = Number(today.slice(0, 4));

    const rows: ListRow[] = [];
    for (const o of offers) {
      const v = o.currentVersionId ? byId.get(o.currentVersionId) : undefined;
      if (!v) continue;
      const d = draftOf(o, v);
      const e = evaluateDraft(
        d,
        await this.contextOf(o.id, d, this.prisma, { limits }),
      );
      const status = this.listStatus(o.status, e);
      const run = lastRun.get(v.id);
      const route = run
        ? (run.route.toLowerCase() as Evaluation['summary']['route'])
        : e.summary.route;
      const roja = run
        ? run.nBlock
          ? `${run.nBlock} bllokon`
          : [
              run.nFail ? `${run.nFail} dështon` : null,
              run.nMissing ? `${run.nMissing} mungon` : null,
              run.overValue ? 'mbi kufi' : null,
            ]
              .filter(Boolean)
              .join(' · ') ||
            (run.nWarning
              ? `Të gjitha kalojnë · ${run.nWarning} vërejtje`
              : 'Të gjitha kalojnë')
        : rojaText(e);
      const mine = o.preparedById === ctx.user.id;
      const firstBlock = e.checks.find((c) => c.result === 'bllokon');
      const daysLeft =
        o.validUntil !== null
          ? Math.round(
              (o.validUntil.getTime() - Date.parse(`${today}T00:00:00Z`)) /
                86_400_000,
            )
          : null;
      const who = people.get(o.preparedById) ?? '—';
      const contextLine =
        status === 'GATI_PER_PDF'
          ? 'nuk kërkon miratim'
          : status === 'E_BLLOKUAR'
            ? `${(firstBlock ? CHECK_TITLES[firstBlock.key] : 'kontroll teknik').toLowerCase()} mbi kufi`
            : status === OfferStatus.PRET_MIRATIM
              ? 'te pronarët'
              : status === OfferStatus.E_KTHYER
                ? mine
                  ? 'te ti, me komentin e pronarit'
                  : `te ${who.split(' ')[0]}`
                : status === OfferStatus.DRAFT
                  ? mine
                    ? "te ti, për t'u dërguar"
                    : `te ${who.split(' ')[0]}`
                  : status === OfferStatus.E_DERGUAR && daysLeft !== null
                    ? `vlen edhe ${daysLeft} ditë`
                    : '';
      rows.push({
        id: o.id,
        number: o.number,
        year: o.year,
        versionNo: v.versionNo,
        date: day(v.updatedAt),
        siteName: o.siteName,
        clientName: o.clientName,
        projectType: o.projectType,
        typeLabel: TYPE_LABELS[o.projectType],
        kwpText: e.system.kwp ? `${fmtNum(e.system.kwp, 2)} kWp` : '— kWp',
        priceCents: seeCost ? e.price.priceCents : null,
        priceText: seeCost ? fmtEur(e.price.priceCents, 2) : null,
        perWpText:
          seeCost && e.price.pricePerWp
            ? fmtEurPerWp(e.price.pricePerWp)
            : null,
        marginText: seeCost && e.price.margin ? fmtShare(e.price.margin) : null,
        route,
        roja,
        status,
        statusLabel: STATUS_LABELS[status],
        contextLine,
        validUntil: day(o.validUntil),
        mine,
        preparedBy: who,
        cancelled: o.cancelledAt !== null,
      });
    }

    const sum = (list: ListRow[]) =>
      seeCost ? list.reduce((a, r) => a + (r.priceCents ?? 0), 0) : null;
    const card = (list: ListRow[], note: string) => ({
      count: list.length,
      valueText: seeCost ? fmtEur(sum(list) ?? 0, 2) : null,
      note,
    });
    const inWork = rows.filter((r) =>
      ['DRAFT', 'E_KTHYER', 'E_BLLOKUAR'].includes(r.status),
    );
    const waiting = rows.filter((r) => r.status === 'PRET_MIRATIM');
    const ready = rows.filter(
      (r) => r.status === 'GATI_PER_PDF' || r.status === 'E_MIRATUAR',
    );
    const atClient = rows.filter((r) => r.status === 'E_DERGUAR');
    const nearest = atClient
      .map((r) => r.validUntil)
      .filter((x): x is string => !!x)
      .sort()[0];
    const nearestDays = nearest
      ? Math.round(
          (Date.parse(`${nearest}T00:00:00Z`) -
            Date.parse(`${today}T00:00:00Z`)) /
            86_400_000,
        )
      : null;
    const n = (k: number, one: string, many: string) =>
      `${k} ${k === 1 ? one : many}`;

    const strip = (Object.keys(STATUS_LABELS) as ListStatus[])
      .map((s) => ({
        status: s,
        label: STATUS_LABELS[s],
        count: rows.filter((r) => r.status === s).length,
      }))
      .filter((s) => s.count > 0);

    return {
      year,
      yearTotal: rows.filter((r) => r.year === year).length,
      cards: {
        inWork: card(
          inWork,
          `${n(inWork.length, 'ofertë', 'oferta')} · draft, e kthyer, e bllokuar`,
        ),
        waiting: card(
          waiting,
          `${n(waiting.length, 'ofertë', 'oferta')} te pronarët`,
        ),
        ready: card(
          ready,
          `${n(ready.length, 'ofertë', 'oferta')} · roja kalon, pa miratim`,
        ),
        atClient: card(
          atClient,
          `${n(atClient.length, 'ofertë', 'oferta')}${nearestDays !== null ? ` · vlen edhe ${nearestDays} ditë` : ''}`,
        ),
      },
      strip,
      rows,
      can: { seeCost, prepare: ctx.can.prepare },
    };
  }

  // ---------- how an offer opens (8.2) ----------

  async startOptions() {
    const [projects, recipes, offers, settings] = await Promise.all([
      this.prisma.project.findMany({
        where: {
          stage: { in: [ProjectStage.REQUEST, ProjectStage.OFFER] },
          outcome: DealOutcome.OPEN,
        },
        orderBy: [{ stage: 'asc' }, { updatedAt: 'desc' }],
        take: 100,
        select: {
          id: true,
          code: true,
          title: true,
          stage: true,
          location: true,
          mountType: true,
          roofKind: true,
          visitPanelCount: true,
          gridConsentKw: true,
          partner: { select: { name: true } },
          events: {
            where: { kind: ProjectEventKind.VISIT },
            orderBy: { date: 'desc' },
            take: 1,
            select: { date: true },
          },
          offers: {
            where: { cancelledAt: null },
            select: { number: true },
            orderBy: { id: 'desc' },
            take: 1,
          },
        },
      }),
      this.prisma.offerRecipe.findMany({
        where: { active: true, confirmedAt: { not: null } },
        select: { projectType: true, roofType: true, name: true },
      }),
      this.prisma.offer.findMany({
        where: { cancelledAt: null },
        orderBy: { id: 'desc' },
        take: 200,
        select: {
          id: true,
          number: true,
          clientName: true,
          siteName: true,
          projectType: true,
          roofType: true,
          status: true,
        },
      }),
      this.limitsService.settings(),
    ]);
    const roofLabel = (k: string | null) =>
      k ? (settings.roofTypes.find((r) => r.key === k)?.label ?? k) : null;
    return {
      projects: projects.map((p) => {
        const type =
          p.mountType === 'TOKE'
            ? OfferProjectType.TOKE
            : OfferProjectType.KULM;
        return {
          id: p.id,
          code: p.code,
          title: p.title,
          stage: p.stage,
          client: p.partner.name,
          location: p.location,
          visitDate: day(p.events[0]?.date),
          projectType: type,
          roofType: type === OfferProjectType.KULM ? p.roofKind : null,
          roofLabel:
            type === OfferProjectType.KULM ? roofLabel(p.roofKind) : null,
          panelCount: p.visitPanelCount,
          gridConsentKw: dec(p.gridConsentKw),
          offerNumber: p.offers[0]?.number ?? null,
        };
      }),
      recipes: recipes.map((r) => ({
        projectType: r.projectType,
        roofType: r.roofType,
        name: r.name,
      })),
      offers: offers.map((o) => ({
        ...o,
        typeLabel: TYPE_LABELS[o.projectType],
        roofLabel: roofLabel(o.roofType),
        statusLabel: STATUS_LABELS[o.status],
      })),
      roofTypes: settings.roofTypes,
      standardMarginBp: settings.standardMarginBp,
    };
  }

  /** "Hap ofertën": a number, version 1, lines from the recipe, today's costs. */
  async create(
    ctx: OfertatContext,
    body: {
      start: OfferStartKind;
      projectId?: number;
      similarOfferId?: number;
      projectType?: OfferProjectType;
      roofType?: string | null;
      panelCount?: number;
    },
  ) {
    const settings = await this.limitsService.settings();
    const costs = await this.catalog.currentCostMap();
    const today = todayIso();

    let projectId: number | null = null;
    let client = '';
    let site = '';
    let municipality: string | null = null;
    let type: OfferProjectType | undefined = body.projectType;
    let roofType: string | null = body.roofType?.trim() || null;
    let gridConsentKw: string | null = null;
    let sketch: number | null = null;
    let copiedFrom: number | null = null;
    let recipeId: number | null = null;
    let draft: OfferDraft;

    const costOf = (productId: number | null, serviceKey: string | null) => {
      const c = productId
        ? costs.get(`p${productId}`)
        : serviceKey
          ? costs.get(`s${serviceKey}`)
          : undefined;
      return c
        ? {
            unitCostCents: c.unitCostCents,
            costSource: COST_TO_ENGINE[c.source],
            costDate: c.costDate,
          }
        : { unitCostCents: null, costSource: null, costDate: null };
    };

    const terms = (t: ProjectType) => {
      const plan =
        settings.paymentPlans.find((p) => p.default) ??
        settings.paymentPlans[0];
      return {
        standardMarginBp: settings.standardMarginBp,
        targetMarginBp: settings.standardMarginBp,
        typedPriceCents: null,
        vatBp: settings.vatBp,
        paymentPlan: (plan?.shares ?? [10_000]).map(
          (shareBp, i): PaymentStep => ({
            shareBp,
            label: i === 0 ? 'Kësti 1, avans' : `Kësti ${i + 1}`,
            trigger: settings.paymentTriggers[i] ?? '',
          }),
        ),
        validityDays: settings.validityDays,
        deliveryWeeks: settings.deliveryWeeks.weeks,
        deliveryNote: settings.deliveryWeeks.note || null,
        workmanshipWarrantyYears: settings.workmanshipWarrantyYears,
        inclusions: [...settings.defaultInclusions],
        exclusions: [
          ...(t === 'kulm'
            ? settings.defaultExclusionsKulm
            : settings.defaultExclusionsToke),
        ],
        conditions: [] as string[],
      };
    };

    if (body.start === 'SIMILAR') {
      if (!body.similarOfferId) throw bad('Zgjidh ofertën e ngjashme.');
      const src = await this.loadOffer(body.similarOfferId);
      const old = draftOf(src.offer, src.version);
      copiedFrom = src.offer.id;
      recipeId = src.version.recipeId;
      type = src.offer.projectType;
      roofType = src.offer.roofType;
      // The system, the lines' structure and the terms; costs are today's.
      draft = {
        ...old,
        clientName: '',
        siteName: '',
        municipality: null,
        sketchPanelCount: null,
        gridConsentKw: null,
        gridConsentSource: null,
        typedPriceCents: null,
        conditions: [],
        standardMarginBp: settings.standardMarginBp,
        vatBp: settings.vatBp,
        lines: old.lines.map((l) => ({
          ...l,
          ...(l.productId || l.serviceKey
            ? costOf(l.productId, l.serviceKey)
            : { unitCostCents: null, costSource: null, costDate: null }),
        })),
      };
    } else {
      if (body.start === 'PROJECT') {
        if (!body.projectId) throw bad('Zgjidh projektin.');
        const p = await this.prisma.project.findUnique({
          where: { id: body.projectId },
          include: { partner: { select: { name: true } } },
        });
        if (!p) throw new NotFoundException('Projekti nuk u gjet.');
        if (
          p.stage !== ProjectStage.REQUEST &&
          p.stage !== ProjectStage.OFFER
        ) {
          throw bad('Oferta hapet vetëm për projekte në fazën 1 ose 2.');
        }
        projectId = p.id;
        client = p.partner.name;
        site = p.title;
        municipality = p.location;
        type =
          p.mountType === 'TOKE'
            ? OfferProjectType.TOKE
            : OfferProjectType.KULM;
        roofType =
          type === OfferProjectType.KULM ? (roofType ?? p.roofKind) : null;
        gridConsentKw = dec(p.gridConsentKw);
        sketch = p.visitPanelCount;
      }
      if (!type) throw bad('Zgjidh llojin e projektit.');
      if (type === OfferProjectType.TOKE) roofType = null;
      if (roofType && !settings.roofTypes.some((r) => r.key === roofType)) {
        throw bad('Lloji i kulmit nuk njihet.');
      }
      const count = intIn(
        body.panelCount ?? sketch,
        1,
        200_000,
        'Numri i paneleve',
      );
      const recipe = await this.recipes.activeFor(type, roofType);
      if (!recipe) {
        throw bad(
          `Nuk ka recetë për ${TYPE_LABELS[type].toLowerCase()}. E shton inxhinieri kryesor te Kufijtë e rojës › Recetat.`,
        );
      }
      const panelLine = recipe.lines.find(
        (l) => l.costGroupKey === 'panele' && l.productId,
      );
      const inverterLine = recipe.lines.find(
        (l) => l.costGroupKey === 'invertore' && l.productId,
      );
      const products = await this.products([
        panelLine?.productId ?? null,
        inverterLine?.productId ?? null,
      ]);
      const pp = panelLine?.productId
        ? products.get(panelLine.productId)
        : null;
      const ip = inverterLine?.productId
        ? products.get(inverterLine.productId)
        : null;
      const et = engineType(type);
      const limits = await this.limitsService.limits(et);
      const range = settings.panelsPerStringRange;
      const layout = layoutFromPanelCount(
        count,
        pp ? panelSpecOf(pp) : null,
        ip ? inverterSpecOf(ip) : null,
        limits,
      );
      const pps = Math.min(
        range.max,
        Math.max(range.min, layout?.panelsPerString ?? range.max - 1),
      );
      draft = {
        clientName: client,
        siteName: site,
        municipality,
        projectType: et,
        roofType,
        mountType: recipe.mountType,
        panelProductId: pp?.id ?? null,
        inverterProductId: ip?.id ?? null,
        strings: Math.max(1, Math.floor(count / pps)),
        panelsPerString: pps,
        inverters: layout?.inverters ?? 1,
        sketchPanelCount: sketch,
        tminC: null,
        tcellMaxC: null,
        gridConsentKw,
        gridConsentSource: gridConsentKw ? 'projekti' : null,
        pvgisKwhKwp: null,
        promisedKwhKwp: null,
        lines: recipe.lines.map((l): DraftLine => ({
          key: l.key,
          groupKey: l.costGroupKey,
          label: l.label,
          productId: l.productId,
          serviceKey: l.serviceKey,
          unit: l.unit,
          qtySource: 'recipe',
          basis: engineBasis(l.basis),
          factor: l.factor.toString(),
          qtyHand: null,
          ...costOf(l.productId, l.serviceKey),
          leadTimeWeeks: l.leadTimeWeeks,
          excluded: false,
          exclusionNote: null,
        })),
        reserveBp: recipe.reserveBp,
        ...terms(et),
      };
      recipeId = recipe.id;
    }

    const year = Number(today.slice(0, 4));
    const created = await this.prisma.$transaction(async (tx) => {
      const [{ last }] = await tx.$queryRaw<{ last: number }[]>`
        INSERT INTO "OfferCounter" ("year", "last") VALUES (${year}, 1)
        ON CONFLICT ("year") DO UPDATE SET "last" = "OfferCounter"."last" + 1
        RETURNING "last"`;
      const number = settings.offerNumberFormat
        .replace('{YYYY}', String(year))
        .replace('{NNN}', String(last).padStart(3, '0'));
      const offer = await tx.offer.create({
        data: {
          number,
          year,
          projectId,
          clientName: draft.clientName,
          siteName: draft.siteName,
          municipality: draft.municipality,
          projectType: type!,
          roofType: draft.roofType,
          preparedById: ctx.user.id,
          startKind: body.start,
          copiedFromOfferId: copiedFrom,
          createdById: ctx.user.id,
        },
      });
      const version = await tx.offerVersion.create({
        data: {
          offerId: offer.id,
          versionNo: 1,
          priceCents: 0n,
          priceSource: OfferPriceSource.MARGIN,
          targetMarginBp: draft.targetMarginBp,
          standardPriceCents: 0n,
          standardMarginBp: draft.standardMarginBp,
          vatBp: draft.vatBp,
          paymentPlan: draft.paymentPlan as unknown as Prisma.InputJsonArray,
          validityDays: draft.validityDays,
          deliveryWeeks: draft.deliveryWeeks,
          workmanshipWarrantyYears: draft.workmanshipWarrantyYears,
          reserveBp: draft.reserveBp,
          recipeId,
          createdById: ctx.user.id,
        },
      });
      await tx.offer.update({
        where: { id: offer.id },
        data: { currentVersionId: version.id },
      });
      const fresh = await tx.offerVersion.findUniqueOrThrow({
        where: { id: version.id },
        include: versionInclude,
      });
      const { e, c } = await this.write(tx, offer, fresh, draft, ctx.user.id);
      await tx.offerEvent.create({
        data: {
          offerId: offer.id,
          versionId: version.id,
          actorId: ctx.user.id,
          kind: 'created',
          // The price stays in data: the trail shows it only with cost access.
          text: `e hapi ofertën ${START_TEXT[body.start]} · v1`,
          data: {
            start: body.start,
            projectId,
            copiedFrom,
            priceCents: e.price.priceCents,
          },
        },
      });
      await this.storeRun(
        tx,
        version.id,
        GuardTrigger.SAVE,
        draft,
        c,
        e,
        ctx.user.id,
      );
      await this.event(tx, offer.id, version.id, null, 'roja', runText(e));
      return offer;
    }, OFERTAT_TX);
    return { id: created.id, number: created.number };
  }

  /** Writes a draft on an unlocked version, with the engine's numbers. */
  async write(
    tx: Prisma.TransactionClient,
    offer: OfferRow,
    version: VersionRow,
    d: OfferDraft,
    userId: number,
  ) {
    if (version.lockedAt) throw new ConflictException(LOCKED);
    const c = await this.contextOf(offer.id, d, tx);
    const e = evaluateDraft(d, c);
    await tx.offer.update({
      where: { id: offer.id },
      data: {
        clientName: d.clientName,
        siteName: d.siteName,
        municipality: d.municipality,
        roofType: d.roofType,
        updatedById: userId,
      },
    });
    await tx.offerVersion.update({
      where: { id: version.id },
      data: {
        priceCents: BigInt(e.price.priceCents),
        priceSource:
          d.typedPriceCents !== null
            ? OfferPriceSource.TYPED
            : OfferPriceSource.MARGIN,
        targetMarginBp: d.targetMarginBp,
        standardPriceCents: BigInt(e.price.standardPriceCents),
        standardMarginBp: d.standardMarginBp,
        vatBp: d.vatBp,
        paymentPlan: d.paymentPlan as unknown as Prisma.InputJsonArray,
        validityDays: d.validityDays,
        deliveryWeeks: d.deliveryWeeks,
        deliveryNote: d.deliveryNote,
        workmanshipWarrantyYears: d.workmanshipWarrantyYears,
        inclusions: d.inclusions,
        exclusions: d.exclusions,
        conditions: d.conditions,
        promisedYieldKwhKwp: d.promisedKwhKwp,
        reserveBp: d.reserveBp,
        updatedById: userId,
      },
    });
    const sheet = {
      panelProductId: d.panelProductId,
      panelsPerString: d.panelsPerString,
      strings: d.strings,
      inverterProductId: d.inverterProductId,
      inverters: d.inverters,
      panelSnapshot: c.panel
        ? (JSON.parse(JSON.stringify(c.panel)) as Prisma.InputJsonObject)
        : Prisma.JsonNull,
      inverterSnapshot: c.inverter
        ? (JSON.parse(JSON.stringify(c.inverter)) as Prisma.InputJsonObject)
        : Prisma.JsonNull,
      tminC: d.tminC,
      tcellMaxC: d.tcellMaxC,
      gridConsentKw: d.gridConsentKw,
      gridConsentSource: d.gridConsentSource,
      mountType: d.mountType,
      pvgisKwhKwp: d.pvgisKwhKwp,
      sketchPanelCount: d.sketchPanelCount,
    };
    await tx.offerTechSheet.upsert({
      where: { versionId: version.id },
      create: { versionId: version.id, ...sheet, createdById: userId },
      update: { ...sheet, updatedById: userId },
    });
    const keys = d.lines.map((l) => l.key);
    await tx.offerLine.deleteMany({
      where: { versionId: version.id, key: { notIn: keys } },
    });
    const computed = new Map(e.cost.lines.map((l) => [l.key, l]));
    for (const [i, l] of d.lines.entries()) {
      const v = computed.get(l.key);
      const data = {
        sort: (i + 1) * 10,
        costGroupKey: l.groupKey,
        label: l.label,
        productId: l.productId,
        serviceKey: l.serviceKey,
        qty: v?.qty ? v.qty.toFixed(6) : '0',
        unit: l.unit,
        qtySource:
          l.qtyHand !== null ? OfferQtySource.HAND : OfferQtySource.RECIPE,
        qtyRecipe: v?.qtyRecipe ? v.qtyRecipe.toFixed(6) : null,
        basis: l.basis ? BASIS_FROM_ENGINE[l.basis] : null,
        factor: l.factor,
        unitCostCents:
          l.unitCostCents === null ? null : BigInt(l.unitCostCents),
        costSource: l.costSource ? COST_FROM_ENGINE[l.costSource] : null,
        costDate: l.costDate ? new Date(`${l.costDate}T00:00:00Z`) : null,
        leadTimeWeeks: l.leadTimeWeeks,
        excluded: l.excluded,
        exclusionNote: l.exclusionNote,
      };
      await tx.offerLine.upsert({
        where: { versionId_key: { versionId: version.id, key: l.key } },
        create: {
          versionId: version.id,
          key: l.key,
          ...data,
          createdById: userId,
        },
        update: { ...data, updatedById: userId },
      });
    }
    return { e, c };
  }

  // ---------- stored runs of the guard (A-9, 5.2) ----------

  /** Stores one run with what went in and the limits in force. */
  async storeRun(
    tx: Tx,
    versionId: number,
    trigger: GuardTrigger,
    d: OfferDraft,
    c: OfferContext,
    e: Evaluation,
    userId: number | null,
  ) {
    const s = e.summary;
    return tx.guardRun.create({
      data: {
        versionId,
        ranById: userId,
        trigger,
        rulesSnapshot: toJson(c.limits),
        inputsSnapshot: toJson({
          draft: d,
          panel: c.panel,
          inverter: c.inverter,
          documents: c.documents,
          mountRoofMatrix: c.mountRoofMatrix,
          costGroups: c.costGroups,
          today: c.today,
        }),
        route: s.route.toUpperCase() as GuardRoute,
        nTotal: s.total,
        nPass: s.pass,
        nFail: s.fail,
        nMissing: s.missing,
        nWarning: s.warning,
        nBlock: s.block,
        overValue: s.overValue,
        results: {
          create: e.checks.map((ch) => ({
            checkKey: ch.key,
            value: ch.valueText,
            limitText: ch.limitText,
            result: ch.result.toUpperCase() as GuardResultKind,
            message: ch.message,
            fixKind: ch.fix?.kind ?? null,
            fixValue: ch.fix ? String(ch.fix.value) : null,
          })),
        },
      },
    });
  }

  /**
   * A save point (7.5): the run is stored when its result differs from the
   * version's last stored run, with the guard's line in the trail. Typing
   * that changes nothing the guard says stores nothing.
   */
  async saveRunIfChanged(
    tx: Prisma.TransactionClient,
    offerId: number,
    versionId: number,
    d: OfferDraft,
    c: OfferContext,
    e: Evaluation,
    userId: number,
  ) {
    const last = await tx.guardRun.findFirst({
      where: { versionId },
      orderBy: [{ ranAt: 'desc' }, { id: 'desc' }],
      select: {
        route: true,
        results: { select: { checkKey: true, result: true } },
      },
    });
    const now = runPrint(
      e.summary.route.toUpperCase(),
      e.checks.map((ch) => ({
        checkKey: ch.key,
        result: ch.result.toUpperCase(),
      })),
    );
    if (last && runPrint(last.route, last.results) === now) return;
    await this.storeRun(tx, versionId, GuardTrigger.SAVE, d, c, e, userId);
    await this.event(tx, offerId, versionId, null, 'roja', runText(e));
  }

  /** One line of the offer's trail (append-only). */
  async event(
    tx: Tx,
    offerId: number,
    versionId: number | null,
    actorId: number | null,
    kind: string,
    text: string,
    data?: Record<string, unknown>,
  ) {
    await tx.offerEvent.create({
      data: {
        offerId,
        versionId,
        actorId,
        kind,
        text,
        data: data ? toJson(data) : undefined,
      },
    });
  }

  /**
   * Who wrote a version (7.3: "created or edited that version"): its
   * creator and everyone with an "edited" line on it.
   */
  async editorsOf(tx: Tx, versionId: number) {
    const [v, edits] = await Promise.all([
      tx.offerVersion.findUniqueOrThrow({
        where: { id: versionId },
        select: { createdById: true },
      }),
      tx.offerEvent.findMany({
        where: { versionId, kind: 'edited' },
        select: { actorId: true },
      }),
    ]);
    return new Set(
      [v.createdById, ...edits.map((x) => x.actorId)].filter(
        (x): x is number => x !== null,
      ),
    );
  }

  // ---------- the working page (8.3) ----------

  async get(ctx: OfertatContext, id: number) {
    const { offer, version } = await this.loadOffer(id);
    this.canOpen(ctx, offer.status);
    const seeCost = ctx.can.seeCost;
    const d = draftOf(offer, version);
    const c = await this.contextOf(offer.id, d);
    const e = evaluateDraft(d, c);
    const settings = await this.limitsService.settings();

    const [panels, inverters, project, recipe, docs, people, owners, copied] =
      await Promise.all([
        this.prisma.product.findMany({
          where: { category: ProductCategory.PANEL, archivedAt: null },
          select: catalogProductSelect,
          orderBy: { name: 'asc' },
        }),
        this.prisma.product.findMany({
          where: { category: ProductCategory.INVERTER, archivedAt: null },
          select: catalogProductSelect,
          orderBy: { name: 'asc' },
        }),
        offer.projectId
          ? this.prisma.project.findUnique({
              where: { id: offer.projectId },
              select: {
                id: true,
                code: true,
                title: true,
                events: {
                  where: { kind: ProjectEventKind.VISIT },
                  orderBy: { date: 'desc' },
                  take: 1,
                  select: { date: true },
                },
              },
            })
          : null,
        version.recipeId
          ? this.prisma.offerRecipe.findUnique({
              where: { id: version.recipeId },
              select: { id: true, name: true, isDemo: true },
            })
          : null,
        this.prisma.offerDocument.findMany({
          where: { offerId: offer.id, cancelledAt: null },
          orderBy: { id: 'desc' },
        }),
        this.names([offer.preparedById]),
        this.owners(),
        offer.copiedFromOfferId
          ? this.prisma.offer.findUnique({
              where: { id: offer.copiedFromOfferId },
              select: { id: true, number: true },
            })
          : null,
      ]);
    // Stock of every product a line or the dropdowns can use (6.8).
    const stock = await this.stockFor([
      ...panels.map((p) => p.id),
      ...inverters.map((p) => p.id),
      ...d.lines.map((l) => l.productId).filter((x): x is number => !!x),
    ]);
    const option = (
      p: (typeof panels)[number],
      kind: 'panel' | 'inverter',
    ) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      confirmed: Boolean(p.offerSpec?.confirmedAt),
      panel: kind === 'panel' ? panelSpecOf(p) : null,
      inverter: kind === 'inverter' ? inverterSpecOf(p) : null,
    });

    // Today's catalogue cost of each line ("Përditëso koston", A6).
    const currentCosts: Record<
      string,
      { unitCostCents: number; costSource: CostSource; costDate: string }
    > = {};
    if (seeCost) {
      const costs = await this.catalog.currentCostMap();
      for (const l of d.lines) {
        const k = l.productId
          ? `p${l.productId}`
          : l.serviceKey
            ? `s${l.serviceKey}`
            : null;
        const cur = k ? costs.get(k) : undefined;
        if (cur)
          currentCosts[l.key] = {
            unitCostCents: cur.unitCostCents,
            costSource: COST_TO_ENGINE[cur.source],
            costDate: cur.costDate,
          };
      }
    }

    const editable =
      ctx.can.prepare &&
      !version.lockedAt &&
      EDITABLE.includes(offer.status) &&
      offer.cancelledAt === null;

    return {
      offer: {
        id: offer.id,
        number: offer.number,
        status: this.listStatus(offer.status, e),
        statusLabel: STATUS_LABELS[this.listStatus(offer.status, e)],
        startKind: offer.startKind,
        startText: START_TEXT[offer.startKind],
        project: project
          ? {
              id: project.id,
              code: project.code,
              title: project.title,
              visitDate: day(project.events[0]?.date),
            }
          : null,
        copiedFrom: copied,
        validUntil: day(offer.validUntil),
        preparedBy: {
          id: offer.preparedById,
          fullName: people.get(offer.preparedById) ?? '—',
        },
        typeLabel: TYPE_LABELS[offer.projectType],
      },
      version: {
        id: version.id,
        versionNo: version.versionNo,
        lockedAt: version.lockedAt,
        updatedAt: version.updatedAt,
      },
      draft: draftFor(d, seeCost),
      context: { ...c, limits: limitsFor(c.limits, seeCost) },
      server: {
        summary: e.summary,
        checks: checksFor(e.checks, seeCost),
      },
      recipe,
      options: {
        panels: panels.map((p) => option(p, 'panel')),
        inverters: inverters.map((p) => option(p, 'inverter')),
        roofTypes: settings.roofTypes,
        mountTypes: settings.mountTypes,
        paymentPlans: settings.paymentPlans,
        paymentTriggers: settings.paymentTriggers,
        panelsPerStringRange: settings.panelsPerStringRange,
        costGroups: c.costGroups,
      },
      stock,
      currentCosts,
      documents: docs.map((doc) => ({
        id: doc.id,
        kind: doc.kind,
        kindLabel: DOC_LABELS[doc.kind],
        name: doc.name,
        createdAt: doc.createdAt,
        url: this.documentUrl(doc.id),
      })),
      owners,
      can: {
        edit: editable,
        price: editable && ctx.can.price,
        seeCost,
        temperatures: editable && ctx.can.editTechnicalLimits,
      },
    };
  }

  /** Autosave: the whole draft of the current, unlocked version. */
  async save(
    ctx: OfertatContext,
    id: number,
    body: {
      versionId: number;
      draft: Record<string, unknown>;
      /** The version's updatedAt the page last loaded or saved (13.12). */
      baseUpdatedAt?: string;
    },
  ) {
    const settings = await this.limitsService.settings();
    return this.prisma.$transaction(async (tx) => {
      const { offer, version } = await this.loadOffer(id, tx);
      if (version.id !== body.versionId) {
        throw new ConflictException(
          'Oferta ka një version më të ri. Rifresko faqen.',
        );
      }
      if (
        version.lockedAt ||
        !EDITABLE.includes(offer.status) ||
        offer.cancelledAt
      ) {
        throw new ConflictException(LOCKED);
      }
      // Two tabs on one draft: the older one is told, not overwritten.
      if (
        body.baseUpdatedAt &&
        new Date(body.baseUpdatedAt).getTime() !== version.updatedAt.getTime()
      ) {
        throw new ConflictException(
          'Oferta u ndryshua në një dritare tjetër. Rifresko faqen.',
        );
      }
      const stored = draftOf(offer, version);
      const d = await this.checked(ctx, body.draft, stored, settings, tx);
      const { e, c } = await this.write(tx, offer, version, d, ctx.user.id);
      const edited = await tx.offerEvent.findFirst({
        where: { versionId: version.id, kind: 'edited', actorId: ctx.user.id },
        select: { id: true },
      });
      if (!edited && version.createdById !== ctx.user.id) {
        await this.event(
          tx,
          offer.id,
          version.id,
          ctx.user.id,
          'edited',
          `punoi në v${version.versionNo}`,
        );
      }
      await this.saveRunIfChanged(
        tx,
        offer.id,
        version.id,
        d,
        c,
        e,
        ctx.user.id,
      );
      const after = await tx.offerVersion.findUniqueOrThrow({
        where: { id: version.id },
        select: { id: true, updatedAt: true },
      });
      return {
        version: after,
        status: this.listStatus(offer.status, e),
        server: {
          summary: e.summary,
          checks: checksFor(e.checks, ctx.can.seeCost),
        },
      };
    }, OFERTAT_TX);
  }

  /**
   * The draft as it may be saved: shapes and ranges checked, and what this
   * login may not change (prices and costs without `price`, temperatures
   * without technical rights, recipe factors, the project type) kept as
   * stored.
   */
  private async checked(
    ctx: OfertatContext,
    raw: Record<string, unknown>,
    stored: OfferDraft,
    settings: OfertatSettings,
    tx: Tx,
  ): Promise<OfferDraft> {
    const canPrice = ctx.can.price;
    const canTemp = ctx.can.editTechnicalLimits;
    const range = settings.panelsPerStringRange;

    const roofType = raw.roofType ? String(raw.roofType) : null;
    if (
      stored.projectType === 'kulm' &&
      roofType &&
      !settings.roofTypes.some((r) => r.key === roofType)
    )
      throw bad('Lloji i kulmit nuk njihet.');
    const mountType = raw.mountType ? String(raw.mountType) : null;
    if (mountType && !settings.mountTypes.some((m) => m.key === mountType))
      throw bad('Lloji i montimit nuk njihet.');

    const productOf = async (
      raw: unknown,
      category: ProductCategory,
      what: string,
    ) => {
      if (raw === null || raw === undefined) return null;
      const pid = intIn(raw, 1, 2 ** 31 - 1, what);
      const p = await tx.product.findUnique({
        where: { id: pid },
        select: { category: true },
      });
      if (!p || p.category !== category) throw bad(`${what} nuk vlen.`);
      return pid;
    };

    // Lines: recipe lines keep their identity; hand lines may come and go.
    if (!Array.isArray(raw.lines)) throw bad('Artikujt mungojnë.');
    if (raw.lines.length > 200) throw bad('Shumë artikuj.');
    const groups = new Set(
      (await this.costGroups(stored.projectType, tx)).map((g) => g.key),
    );
    const old = new Map(stored.lines.map((l) => [l.key, l]));
    const seen = new Set<string>();
    const lines: DraftLine[] = [];
    for (const item of raw.lines as Record<string, unknown>[]) {
      const key = String(item?.key ?? '');
      if (!key || seen.has(key)) throw bad('Artikujt nuk vlejnë.');
      seen.add(key);
      const prev = old.get(key);
      const excluded = Boolean(item.excluded);
      const exclusionNote = excluded
        ? text(item.exclusionNote, 300, 'shënimin e përjashtimit', true)
        : null;
      const label =
        prev && prev.qtySource !== 'hand'
          ? prev.label
          : text(item.label, 200, 'emrin e artikullit', true);
      const qtyHand = decOrNull(item.qtyHand, label, { max: 1e9 });
      let cost = prev
        ? {
            unitCostCents: prev.unitCostCents,
            costSource: prev.costSource,
            costDate: prev.costDate,
          }
        : { unitCostCents: null, costSource: null, costDate: null };
      if (canPrice) {
        const cents =
          item.unitCostCents === null || item.unitCostCents === undefined
            ? null
            : intIn(item.unitCostCents, 0, 1e12, `Kostoja e «${label}»`);
        const source = (item.costSource ?? null) as CostSource | null;
        if (source !== null && !(source in COST_FROM_ENGINE))
          throw bad(`Burimi i kostos së «${label}» nuk vlen.`);
        const costDate = item.costDate ? String(item.costDate) : null;
        if (costDate && (!ISO.test(costDate) || costDate > todayIso()))
          throw bad(`Data e kostos së «${label}» nuk vlen.`);
        if (cents !== null && !source)
          throw bad(`Zgjidh burimin e kostos për «${label}».`);
        cost = { unitCostCents: cents, costSource: source, costDate };
      }
      if (prev && prev.qtySource !== 'hand') {
        lines.push({
          ...prev,
          qtyHand,
          ...cost,
          excluded,
          exclusionNote,
        });
      } else {
        const groupKey = String(item.groupKey ?? '');
        if (!groups.has(groupKey))
          throw bad(`Zgjidh grupin e kostos për «${label}».`);
        if (!prev && !key.startsWith('hand-'))
          throw bad('Artikujt nuk vlejnë.');
        if (qtyHand === null) throw bad(`Shkruaj sasinë e «${label}».`);
        lines.push({
          key,
          groupKey,
          label,
          productId: null,
          serviceKey: null,
          unit: text(item.unit ?? 'copë', 20, 'njësinë', true),
          qtySource: 'hand',
          basis: null,
          factor: null,
          qtyHand,
          ...cost,
          leadTimeWeeks: null,
          excluded,
          exclusionNote,
        });
      }
    }
    // A recipe line can be excluded with a note, never removed.
    for (const prev of stored.lines) {
      if (prev.qtySource !== 'hand' && !seen.has(prev.key)) lines.push(prev);
    }

    const plan = raw.paymentPlan;
    if (!Array.isArray(plan) || plan.length < 1 || plan.length > 6)
      throw bad('Plani i pagesave nuk vlen.');
    const paymentPlan = (plan as Record<string, unknown>[]).map((s, i) => ({
      shareBp: intIn(s?.shareBp, 0, 10_000, `Kësti ${i + 1}`),
      label: text(s?.label, 60, `Kësti ${i + 1}`),
      trigger: text(s?.trigger, 120, `Kësti ${i + 1}`),
    }));
    if (paymentPlan.reduce((a, s) => a + s.shareBp, 0) !== 10_000)
      throw bad('Këstet duhet të bëjnë 100%.');

    const target = canPrice
      ? intIn(raw.targetMarginBp, 500, 4000, 'Marzha e synuar')
      : stored.targetMarginBp;
    if (target % 50 !== 0) throw bad('Marzha ndryshon me hapa 0.5%.');
    const typed = !canPrice
      ? stored.typedPriceCents
      : raw.typedPriceCents === null || raw.typedPriceCents === undefined
        ? null
        : intIn(raw.typedPriceCents, 0, 1e12, 'Çmimi');

    const gridConsentKw = decOrNull(raw.gridConsentKw, 'Pëlqimi për kyçje', {
      max: 1e6,
    });

    return {
      clientName: text(raw.clientName, 200, 'klientin'),
      siteName: text(raw.siteName, 200, 'vendin'),
      municipality: text(raw.municipality, 100, 'komunën') || null,
      projectType: stored.projectType,
      roofType: stored.projectType === 'kulm' ? roofType : null,
      mountType,
      panelProductId: await productOf(
        raw.panelProductId,
        ProductCategory.PANEL,
        'Paneli',
      ),
      inverterProductId: await productOf(
        raw.inverterProductId,
        ProductCategory.INVERTER,
        'Invertori',
      ),
      strings: intIn(raw.strings, 1, 100_000, 'Vargjet'),
      panelsPerString: intIn(
        raw.panelsPerString,
        range.min,
        range.max,
        'Panele për varg',
      ),
      inverters: intIn(raw.inverters, 1, 10_000, 'Invertorët'),
      sketchPanelCount: stored.sketchPanelCount,
      tminC: canTemp
        ? decOrNull(raw.tminC, 'Temperatura më e ulët', { signed: true })
        : stored.tminC,
      tcellMaxC: canTemp
        ? decOrNull(raw.tcellMaxC, 'Temperatura e qelizës', { signed: true })
        : stored.tcellMaxC,
      gridConsentKw,
      gridConsentSource:
        gridConsentKw === null
          ? null
          : gridConsentKw === stored.gridConsentKw
            ? stored.gridConsentSource
            : 'typed',
      pvgisKwhKwp: decOrNull(raw.pvgisKwhKwp, 'PVGIS', { max: 5000 }),
      promisedKwhKwp: decOrNull(raw.promisedKwhKwp, 'Prodhimi i premtuar', {
        max: 5000,
      }),
      lines,
      reserveBp: canPrice
        ? intIn(raw.reserveBp, 0, 5000, 'Rezerva')
        : stored.reserveBp,
      targetMarginBp: target,
      typedPriceCents: typed,
      standardMarginBp: stored.standardMarginBp,
      vatBp: stored.vatBp,
      paymentPlan,
      validityDays: intIn(raw.validityDays, 1, 365, 'Vlefshmëria'),
      deliveryWeeks: intIn(raw.deliveryWeeks, 1, 104, 'Afati i realizimit'),
      deliveryNote: text(raw.deliveryNote, 120, 'afatin') || null,
      workmanshipWarrantyYears: intIn(
        raw.workmanshipWarrantyYears,
        0,
        30,
        'Garancia e punimeve',
      ),
      inclusions: textList(raw.inclusions, 'Përfshihet'),
      exclusions: textList(raw.exclusions, 'Nuk përfshihet'),
      conditions: stored.conditions,
    };
  }

  // ---------- documents (B3 fix) ----------

  documentUrl(docId: number) {
    const exp = this.signer.expiry(URL_TTL_SECONDS);
    return `/ofertat/dokumentet/${docId}/content?${this.signer.query(URL_PURPOSE, docId, exp)}`;
  }

  async uploadDocument(
    ctx: OfertatContext,
    id: number,
    kind: OfferDocumentKind,
    file: Express.Multer.File,
  ) {
    const offer = await this.prisma.offer.findUnique({ where: { id } });
    if (!offer) {
      await this.files.discardUploads([file]);
      throw new NotFoundException('Oferta nuk u gjet.');
    }
    if (!ctx.can.prepare) {
      await this.files.discardUploads([file]);
      throw new ForbiddenException(OFERTAT_NO_PERMISSION);
    }
    const stored = await this.files.storeIn(
      `offers/${offer.id}/docs`,
      file,
      'document',
    );
    try {
      const doc = await this.prisma.$transaction(async (tx) => {
        const created = await tx.offerDocument.create({
          data: {
            offerId: offer.id,
            versionId: offer.currentVersionId,
            kind,
            name: stored.name,
            mimeType: stored.mimeType,
            size: stored.size,
            storagePath: stored.storagePath,
            uploadedById: ctx.user.id,
          },
        });
        await tx.offerEvent.create({
          data: {
            offerId: offer.id,
            versionId: offer.currentVersionId,
            actorId: ctx.user.id,
            kind: 'document',
            text: `${DOC_LABELS[kind]} u ngarkua: ${stored.name}.`,
            data: { documentId: created.id, kind },
          },
        });
        return created;
      }, OFERTAT_TX);
      return {
        id: doc.id,
        kind: doc.kind,
        kindLabel: DOC_LABELS[doc.kind],
        name: doc.name,
        createdAt: doc.createdAt,
        url: this.documentUrl(doc.id),
      };
    } catch (error) {
      await this.files.remove(stored.storagePath).catch(() => undefined);
      throw error;
    }
  }

  verifyDocument(docId: number, exp?: string, sig?: string) {
    return this.signer.verify(URL_PURPOSE, docId, exp, sig);
  }

  async documentContent(docId: number) {
    const doc = await this.prisma.offerDocument.findUnique({
      where: { id: docId },
      select: { storagePath: true, mimeType: true, name: true },
    });
    if (!doc) throw new NotFoundException('Dokumenti nuk u gjet.');
    const { stream, size } = await this.files.open(doc.storagePath);
    const inline = /^(application\/pdf|image\/(jpeg|png|webp))$/.test(
      doc.mimeType,
    );
    const ascii = doc.name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '');
    return {
      stream,
      size,
      mimeType: doc.mimeType,
      disposition: `${inline ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(doc.name)}`,
    };
  }
}
