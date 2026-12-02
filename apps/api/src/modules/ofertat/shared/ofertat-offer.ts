// The offer as the page edits it and the server stores it (spec 5.1), and
// the one way it becomes the engine's input. The server and the browser
// both call toOfferInput(), so the live recalculation on the page and the
// server's result are the same numbers (spec 4.3).
//
// Shared file: canonical in the API, copied into the web app.

import {
  Basis,
  CostGroupDef,
  CostSource,
  DocumentKind,
  evaluate,
  Evaluation,
  GuardLimits,
  InverterSpec,
  MountRoofRow,
  OfferInput,
  PanelSpec,
  ProjectType,
  stockSplit,
} from './ofertat-engine';
import { fmtDate, fmtNum } from './ofertat-format';
import { Q } from './ofertat-exact';

/** One instalment of the payment plan; the first is the advance. */
export interface PaymentStep {
  shareBp: number;
  label: string;
  trigger: string;
}

export type QtySource = 'recipe' | 'material_list' | 'hand';

/** One cost line (offer_lines). */
export interface DraftLine {
  /** Stable within the version: the recipe line's key, or "hand-…". */
  key: string;
  groupKey: string;
  label: string;
  productId: number | null;
  serviceKey: string | null;
  unit: string;
  /** recipe: follows the panel count; hand: a line added on the offer. */
  qtySource: QtySource;
  basis: Basis | null;
  factor: string | null;
  /** A quantity typed by hand (on a recipe line), or a hand line's quantity. */
  qtyHand: string | null;
  unitCostCents: number | null;
  costSource: CostSource | null;
  /** ISO day of the unit cost. */
  costDate: string | null;
  leadTimeWeeks: number | null;
  excluded: boolean;
  exclusionNote: string | null;
}

/** Everything the page changes on one version of an offer. */
export interface OfferDraft {
  clientName: string;
  siteName: string;
  municipality: string | null;
  projectType: ProjectType;
  roofType: string | null;
  mountType: string | null;
  panelProductId: number | null;
  inverterProductId: number | null;
  strings: number;
  panelsPerString: number;
  inverters: number;
  /** The panel count of the visit sketch (shown under "Panele"). */
  sketchPanelCount: number | null;
  /** Per-offer design temperatures (lead engineer, owners); null = limits. */
  tminC: string | null;
  tcellMaxC: string | null;
  gridConsentKw: string | null;
  /** "projekti" (from the project), "typed" (typed on the offer). */
  gridConsentSource: string | null;
  pvgisKwhKwp: string | null;
  promisedKwhKwp: string | null;
  lines: DraftLine[];
  reserveBp: number;
  targetMarginBp: number;
  /** A price typed by hand, in cents; null = from the target margin. */
  typedPriceCents: number | null;
  standardMarginBp: number;
  vatBp: number;
  paymentPlan: PaymentStep[];
  validityDays: number;
  deliveryWeeks: number;
  deliveryNote: string | null;
  workmanshipWarrantyYears: number;
  inclusions: string[];
  exclusions: string[];
  conditions: string[];
}

/** What the offer is judged against, besides the draft itself. */
export interface OfferContext {
  limits: GuardLimits;
  panel: PanelSpec | null;
  inverter: InverterSpec | null;
  /** The documents on file for this offer. */
  documents: Partial<Record<DocumentKind, boolean>>;
  mountRoofMatrix: MountRoofRow[];
  costGroups: CostGroupDef[];
  /** ISO day the costs are judged on. */
  today: string;
}

/** The engine's input for a draft (the only adapter; server and browser). */
export function toOfferInput(d: OfferDraft, c: OfferContext): OfferInput {
  return {
    projectType: d.projectType,
    strings: d.strings,
    panelsPerString: d.panelsPerString,
    inverters: d.inverters,
    panel: c.panel,
    inverter: c.inverter,
    tminC: d.tminC,
    tcellMaxC: d.tcellMaxC,
    lines: d.lines.map((l) => ({
      key: l.key,
      groupKey: l.groupKey,
      label: l.label,
      basis: l.qtySource === 'hand' ? null : l.basis,
      factor: l.qtySource === 'hand' ? null : l.factor,
      qtyHand: l.qtyHand,
      unitCostCents: l.unitCostCents,
      costSource: l.costSource,
      costDate: l.costDate,
      excluded: l.excluded,
      exclusionNote: l.exclusionNote,
    })),
    reserveBp: d.reserveBp,
    targetMarginBp: d.targetMarginBp,
    typedPriceCents: d.typedPriceCents,
    standardMarginBp: d.standardMarginBp,
    vatBp: d.vatBp,
    paymentPlanBp: d.paymentPlan.map((s) => s.shareBp),
    validityDays: d.validityDays,
    promisedKwhKwp: d.promisedKwhKwp,
    pvgisKwhKwp: d.pvgisKwhKwp,
    gridConsentKw: d.gridConsentKw,
    documents: {
      ...c.documents,
      // A grid consent typed on the offer or taken from the project counts
      // as the document on file (as on the reference: "500 kW · ngarkuar").
      grid_consent:
        Boolean(c.documents.grid_consent) ||
        (d.gridConsentKw !== null && d.gridConsentKw !== ''),
    },
    mountType: d.mountType,
    roofType: d.roofType,
    mountRoofMatrix: c.mountRoofMatrix,
    costGroups: c.costGroups,
    today: c.today,
  };
}

export const evaluateDraft = (d: OfferDraft, c: OfferContext): Evaluation =>
  evaluate(toOfferInput(d, c), c.limits);

// ---------------------------------------------------------------- stock

/** Stoku's numbers for one product (6.8). */
export interface StockInfo {
  free: number;
  arriving: number;
  /** ISO day of the next shipment. */
  nextArrival: string | null;
}

export type StockTone = 'ok' | 'partial' | 'order' | 'service' | 'lead';

export interface StockPill {
  tone: StockTone;
  /** The pill: "Në stok", "Pjesë nga dërgesa 12 Dhj", "Duhet porosi e re". */
  short: string;
  /** The line: "1,240 në stok · 146 nga dërgesa 12 Dhj". */
  text: string;
}

const n0 = (x: number) => fmtNum(x, 0);

/**
 * The stock text of one line (6.8): services say "Shërbim", a line bought
 * per project its lead time, a Stoku product how much is free, arriving
 * and missing. The page reserves nothing (A-13).
 */
export function stockPill(
  line: Pick<DraftLine, 'productId' | 'leadTimeWeeks'>,
  need: Q | null,
  stock: StockInfo | null | undefined,
): StockPill {
  if (line.productId === null) {
    if (line.leadTimeWeeks) {
      const t = `Porositet · ${line.leadTimeWeeks} javë`;
      return { tone: 'lead', short: t, text: t };
    }
    return { tone: 'service', short: 'Shërbim', text: 'Shërbim' };
  }
  const want = need ? need.ceilInt() : 0;
  const s = stock ?? { free: 0, arriving: 0, nextArrival: null };
  const split = stockSplit(want, s.free, s.arriving);
  const when = s.nextArrival ? ` ${fmtDate(s.nextArrival, false)}` : '';
  const parts: string[] = [];
  if (split.inStock > 0) {
    parts.push(`${n0(split.inStock)} në stok`);
  }
  if (split.fromShipment > 0) {
    parts.push(`${n0(split.fromShipment)} nga dërgesa${when}`);
  }
  if (split.toOrder > 0) {
    parts.push(`mungojnë ${n0(split.toOrder)} · porosi e re`);
    if (line.leadTimeWeeks) {
      parts.push(`${line.leadTimeWeeks} javë`);
    }
  }
  const text = parts.join(' · ') || 'Në stok';
  if (split.toOrder > 0) {
    return { tone: 'order', short: 'Duhet porosi e re', text };
  }
  if (split.fromShipment > 0) {
    return { tone: 'partial', short: `Pjesë nga dërgesa${when}`, text };
  }
  return { tone: 'ok', short: 'Në stok', text };
}

const TONE_RANK: Record<StockTone, number> = {
  service: 0,
  lead: 1,
  ok: 2,
  partial: 3,
  order: 4,
};

/** The worst pill of a group (the first cost card). */
export const worstPill = (pills: StockPill[]): StockPill | null =>
  pills
    .filter((p) => p.tone !== 'service')
    .reduce<StockPill | null>(
      (worst, p) =>
        !worst || TONE_RANK[p.tone] > TONE_RANK[worst.tone] ? p : worst,
      null,
    );
