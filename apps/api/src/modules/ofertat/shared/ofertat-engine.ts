// The offer engine (docs/ofertat/OFERTAT-SPEC.md section 6): every formula
// of the system, the cost, the price, the 20 checks of "Roja e ofertës"
// and the route they lead to.
//
// Pure functions on plain objects: no database, no clock, no AI (rules A-3,
// 4.3). The same file runs on the server, where its result is the one that
// counts, and in the browser, so the page answers while the user steps a
// value. Everything is computed exactly (ofertat-exact.ts) and checked on
// unrounded values; rounding is only for money (cents, €100, €1) and for
// display. Tested against docs/ofertat/fixtures.json.
//
// Shared file: canonical in the API, copied into the web app.

import { DecInput, Q } from './ofertat-exact';
import {
  daysBetween,
  fmtBpLimit,
  fmtDate,
  fmtEur,
  fmtEurPerWp,
  fmtNum,
  fmtShare,
} from './ofertat-format';

// ---------------------------------------------------------------- types

export type ProjectType = 'kulm' | 'toke';

export const CHECK_KEYS = [
  'A1_price_per_wp',
  'A2_margin',
  'A3_discount',
  'A4_value',
  'A5_full_cost',
  'A6_cost_age',
  'A7_advance',
  'A8_validity',
  'A9_reserve',
  'B1_cost_groups',
  'B2_quantities',
  'B3_documents',
  'C1_dcac',
  'C2_voc_cold',
  'C3_mppt',
  'C4_current',
  'C5_inputs',
  'C6_grid',
  'C7_yield',
  'C8_mount',
] as const;
export type CheckKey = (typeof CHECK_KEYS)[number];
export type CheckFamily = 'A' | 'B' | 'C';

export const familyOf = (key: CheckKey): CheckFamily => key[0] as CheckFamily;

/** Albanian titles of the checks, as on the screens. */
export const CHECK_TITLES: Record<CheckKey, string> = {
  A1_price_per_wp: 'Çmimi për Wp',
  A2_margin: 'Marzha',
  A3_discount: 'Zbritja',
  A4_value: 'Vlera e ofertës',
  A5_full_cost: 'Kosto e plotë',
  A6_cost_age: 'Freskia e kostos',
  A7_advance: 'Avansi',
  A8_validity: 'Vlefshmëria',
  A9_reserve: 'Rezerva për rreziqe',
  B1_cost_groups: 'Grupet e kostos',
  B2_quantities: 'Sasitë',
  B3_documents: 'Dokumentet',
  C1_dcac: 'Raporti DC/AC',
  C2_voc_cold: 'Tensioni i vargut në të ftohtë',
  C3_mppt: 'Dritarja MPPT',
  C4_current: 'Rryma për MPPT',
  C5_inputs: 'Hyrjet e invertorit',
  C6_grid: 'Fuqia AC dhe kyçja',
  C7_yield: 'Prodhimi i premtuar',
  C8_mount: 'Montimi dhe kulmi',
};

/** Short chip labels of the technical checks (offer page, part 2). */
export const TECH_CHIP_LABELS: Partial<Record<CheckKey, string>> = {
  C1_dcac: 'DC/AC',
  C2_voc_cold: 'Tensioni i vargut',
  C3_mppt: 'Dritarja MPPT',
  C4_current: 'Rryma',
  C5_inputs: 'Hyrjet',
  C6_grid: 'Kyçja',
  C7_yield: 'Prodhimi',
  C8_mount: 'Montimi',
};

export type CheckResult =
  | 'kalon'
  | 'verejtje'
  | 'deshton'
  | 'mungon'
  | 'bllokon'
  | 'mbi_kufi'
  | 'pa_kufi';

export const RESULT_LABELS: Record<CheckResult, string> = {
  kalon: 'Kalon',
  verejtje: 'Vërejtje',
  deshton: 'Dështon',
  mungon: 'Mungon',
  bllokon: 'Bllokon',
  mbi_kufi: 'Mbi kufi',
  pa_kufi: 'pa kufi',
};

/** The order of the rows under the guard (8.3): worst first. */
export const RESULT_ORDER: CheckResult[] = [
  'bllokon',
  'deshton',
  'mungon',
  'mbi_kufi',
  'verejtje',
  'pa_kufi',
  'kalon',
];

/** What a failed check does, as set in Kufijtë (guard_rules.effect). */
export type Effect = 'warn' | 'approve' | 'block';

export type Route = 'shkalla_0' | 'shkalla_1' | 'shkalla_2' | 'bllokuar';

export type CostSource =
  'purchase' | 'supplier_quote' | 'contract' | 'estimate';
export type Basis = 'per_panel' | 'per_inverter' | 'per_kwp' | 'fixed';
export type Requirement = 'duhet' | 'sipas_rastit' | 'jo';
export type DocumentKind = 'statics_report' | 'grid_consent' | 'soil_study';

export type FixKind =
  | 'set_price'
  | 'update_cost'
  | 'reset_qty'
  | 'upload_document'
  | 'set_inverters'
  | 'set_panels_per_string';

export interface Fix {
  kind: FixKind;
  /** Cents for set_price, a count for set_*, a document kind or line keys. */
  value: number | string;
  /** The button text. */
  label: string;
}

/** The four groups of the cost card (6.2). */
export type CostBucket = 'pajisjet' | 'konstruksioni' | 'punet' | 'rezerva';

export const BUCKET_LABELS: Record<CostBucket, string> = {
  pajisjet: 'Pajisjet kryesore',
  konstruksioni: 'Konstruksioni dhe elektrika',
  punet: 'Punët dhe shërbimet',
  rezerva: 'Rezerva për rreziqe',
};

const DEFAULT_BUCKET: Record<string, CostBucket> = {
  panele: 'pajisjet',
  invertore: 'pajisjet',
  konstruksion: 'konstruksioni',
  kabllo_dc: 'konstruksioni',
  kabllo_ac: 'konstruksioni',
  mbrojtje_tokezim: 'konstruksioni',
  monitorim: 'konstruksioni',
};

/** Cost groups whose lines are panels / inverters (A6, stock pills). */
export const PANEL_GROUP = 'panele';
export const INVERTER_GROUP = 'invertore';

export const DOCUMENT_LABELS: Record<DocumentKind, string> = {
  statics_report: 'Raporti statik i kulmit',
  grid_consent: 'Pëlqimi për kyçje',
  soil_study: 'Studimi gjeoteknik',
};

/** The condition added to a version sent without the document (6.5 B3). */
export const DOCUMENT_CONDITIONS: Partial<Record<DocumentKind, string>> = {
  statics_report:
    'Çmimi vlen nëse raporti statik e konfirmon mbajtjen e kulmit.',
  soil_study: 'Çmimi i themeleve vlen sipas studimit gjeoteknik.',
};

/**
 * The limits in force for one project type, read from guard_rules and
 * guard_settings by the server (rule A-2). A null limit is "pa kufi": the
 * check is not run (A-5). A key in `off` is switched off: not counted.
 */
export interface GuardLimits {
  wpMinEur: DecInput | null;
  wpMaxEur: DecInput | null;
  marginMinBp: number | null;
  marginFloorBp: number | null;
  discountMaxBp: number | null;
  /** Above this an owner decides (A4, "Mbi kufi"). */
  valueLevel1Cents: number | null;
  /** Above this both owners decide. */
  valueLevel2Cents: number | null;
  advanceMinBp: number | null;
  validityMaxDays: number | null;
  reserveMinBp: number | null;
  costAgeMaxDays: number | null;
  qtyToleranceBp: number | null;
  dcacMin: DecInput | null;
  dcacMax: DecInput | null;
  dcacTarget: DecInput;
  tminC: DecInput;
  tcellMaxC: DecInput;
  iscSafety: DecInput;
  bifacialGainPct: DecInput;
  pvgisToleranceBp: number | null;
  /** The documents wanted before a firm offer (B3). */
  requiredDocuments: DocumentKind[];
  /** Mount types that count as ground mounts (C8 for tokë). */
  groundMountTypes: string[];
  /** Estimated costs: no warning (none) or a Vërejtje on A5 (warn). */
  estimateEffect: 'none' | 'warn';
  /** Checks switched off in Kufijtë. */
  off: CheckKey[];
  /** Effect overrides from Kufijtë; the rest use DEFAULT_EFFECTS. */
  effects: Partial<Record<CheckKey, Effect>>;
}

/** What a failing check does by default (6.5). */
export const DEFAULT_EFFECTS: Record<CheckKey, Effect> = {
  A1_price_per_wp: 'approve',
  A2_margin: 'approve',
  A3_discount: 'approve',
  A4_value: 'approve',
  A5_full_cost: 'approve',
  A6_cost_age: 'warn',
  A7_advance: 'approve',
  A8_validity: 'approve',
  A9_reserve: 'approve',
  B1_cost_groups: 'approve',
  B2_quantities: 'warn',
  B3_documents: 'approve',
  C1_dcac: 'approve',
  C2_voc_cold: 'block',
  C3_mppt: 'block',
  C4_current: 'block',
  C5_inputs: 'block',
  C6_grid: 'approve',
  C7_yield: 'approve',
  C8_mount: 'block',
};

/** Datasheet values of a panel (product_specs). Null = not entered. */
export interface PanelSpec {
  label: string;
  pmaxW: DecInput | null;
  vocV: DecInput | null;
  vmpV: DecInput | null;
  iscA: DecInput | null;
  betaVocPctC: DecInput | null;
  gammaPmaxPctC: DecInput | null;
  bifacial: boolean | null;
}

export interface InverterSpec {
  label: string;
  pacKw: DecInput | null;
  vdcMaxV: DecInput | null;
  mpptMinV: DecInput | null;
  mpptMaxV: DecInput | null;
  mpptCount: number | null;
  inputsPerMppt: number | null;
  imaxPerMpptA: DecInput | null;
}

export interface CostGroupDef {
  key: string;
  label: string;
  required: Requirement;
  bucket?: CostBucket;
}

/** One line of the offer (offer_lines), as the engine needs it. */
export interface LineInput {
  key: string;
  groupKey: string;
  label: string;
  /** From the recipe; null on a line added by hand. */
  basis: Basis | null;
  factor: DecInput | null;
  /** A quantity typed by hand; null = the recipe's. */
  qtyHand: DecInput | null;
  unitCostCents: number | null;
  costSource: CostSource | null;
  /** ISO day of the unit cost. */
  costDate: string | null;
  excluded?: boolean;
  exclusionNote?: string | null;
}

export interface MountRoofRow {
  mountType: string;
  roofType: string;
  allowed: boolean;
}

export interface OfferInput {
  projectType: ProjectType;
  strings: number;
  panelsPerString: number;
  inverters: number;
  panel: PanelSpec | null;
  inverter: InverterSpec | null;
  /** Per-offer design temperatures (lead engineer); else the limits'. */
  tminC?: DecInput | null;
  tcellMaxC?: DecInput | null;
  lines: LineInput[];
  reserveBp: number;
  targetMarginBp: number;
  /** A price typed by hand (cents); null = from the target margin. */
  typedPriceCents: number | null;
  standardMarginBp: number;
  vatBp: number;
  /** Shares of the instalments, in basis points, first = advance. */
  paymentPlanBp: number[];
  validityDays: number;
  promisedKwhKwp: DecInput | null;
  pvgisKwhKwp: DecInput | null;
  gridConsentKw: DecInput | null;
  documents: Partial<Record<DocumentKind, boolean>>;
  mountType: string | null;
  roofType: string | null;
  mountRoofMatrix: MountRoofRow[];
  costGroups: CostGroupDef[];
  /** ISO day the costs are judged on (the server's today). */
  today: string;
}

// ---------------------------------------------------------------- system

export interface SystemValues {
  panels: number;
  wp: Q | null;
  kwp: Q | null;
  acKw: Q | null;
  dcac: Q | null;
  tminC: Q;
  tcellMaxC: Q;
  vocModuleCold: Q | null;
  vocStringCold: Q | null;
  vmpStringHot: Q | null;
  vmpStringCold: Q | null;
  maxPanelsPerString: number | null;
  stringsPerInverter: number | null;
  stringsPerMppt: number | null;
  currentPerMppt: Q | null;
  suggestedInverters: number | null;
  yieldMwh: Q | null;
}

const pct = (x: DecInput) => Q.of(x).div(100);
const bp = (x: number) => Q.frac(x, 10_000);

/** Temperature-corrected value: v × [1 + coeff%/100 × (t − 25)]. */
const atTemp = (v: Q, coeffPct: Q, t: Q) =>
  v.mul(Q.ONE.add(coeffPct.div(100).mul(t.sub(25))));

export function computeSystem(
  input: Pick<
    OfferInput,
    | 'strings'
    | 'panelsPerString'
    | 'inverters'
    | 'panel'
    | 'inverter'
    | 'tminC'
    | 'tcellMaxC'
    | 'promisedKwhKwp'
  >,
  limits: Pick<
    GuardLimits,
    'tminC' | 'tcellMaxC' | 'iscSafety' | 'bifacialGainPct' | 'dcacTarget'
  >,
): SystemValues {
  const p = input.panel;
  const inv = input.inverter;
  const tminC = Q.of(input.tminC ?? limits.tminC);
  const tcellMaxC = Q.of(input.tcellMaxC ?? limits.tcellMaxC);
  const n = input.panelsPerString;

  const panels = input.strings * n;
  const pmax = Q.maybe(p?.pmaxW);
  const wp = pmax ? pmax.mul(panels) : null;
  const kwp = wp ? wp.div(1000) : null;
  const pac = Q.maybe(inv?.pacKw);
  const acKw = pac ? pac.mul(input.inverters) : null;
  const dcac = kwp && acKw && !acKw.isZero() ? kwp.div(acKw) : null;

  const voc = Q.maybe(p?.vocV);
  const beta = Q.maybe(p?.betaVocPctC);
  const vocModuleCold = voc && beta ? atTemp(voc, beta, tminC) : null;
  const vocStringCold = vocModuleCold ? vocModuleCold.mul(n) : null;

  const vmp = Q.maybe(p?.vmpV);
  const gamma = Q.maybe(p?.gammaPmaxPctC);
  const vmpStringHot =
    vmp && gamma ? atTemp(vmp, gamma, tcellMaxC).mul(n) : null;
  const vmpStringCold = vmp && gamma ? atTemp(vmp, gamma, tminC).mul(n) : null;

  const vdcMax = Q.maybe(inv?.vdcMaxV);
  const maxPanelsPerString =
    vdcMax && vocModuleCold && vocModuleCold.gt(0)
      ? vdcMax.div(vocModuleCold).floorInt()
      : null;

  const stringsPerInverter =
    input.inverters > 0
      ? Q.frac(input.strings, input.inverters).ceilInt()
      : null;
  const mpptCount = inv?.mpptCount ?? null;
  const stringsPerMppt =
    stringsPerInverter !== null && mpptCount
      ? Q.frac(stringsPerInverter, mpptCount).ceilInt()
      : null;

  const isc = Q.maybe(p?.iscA);
  const bifacialKnown = p?.bifacial !== null && p?.bifacial !== undefined;
  const gain = p?.bifacial ? Q.ONE.add(pct(limits.bifacialGainPct)) : Q.ONE;
  const currentPerMppt =
    stringsPerMppt !== null && isc && bifacialKnown
      ? isc.mul(stringsPerMppt).mul(gain).mul(Q.of(limits.iscSafety))
      : null;

  const target = Q.of(limits.dcacTarget);
  const suggestedInverters =
    kwp && pac && pac.gt(0) && target.gt(0)
      ? Math.max(1, kwp.div(target).div(pac).roundInt())
      : null;

  const promised = Q.maybe(input.promisedKwhKwp);
  const yieldMwh = kwp && promised ? kwp.mul(promised).div(1000) : null;

  return {
    panels,
    wp,
    kwp,
    acKw,
    dcac,
    tminC,
    tcellMaxC,
    vocModuleCold,
    vocStringCold,
    vmpStringHot,
    vmpStringCold,
    maxPanelsPerString,
    stringsPerInverter,
    stringsPerMppt,
    currentPerMppt,
    suggestedInverters,
    yieldMwh,
  };
}

/**
 * Opening an offer from a panel count (6.1, D-9, D-10): panels per string =
 * the most that fit − 1, full strings only, the rest left out; inverters as
 * suggested. Null when the datasheets cannot give the string length.
 */
export function layoutFromPanelCount(
  panelCount: number,
  panel: PanelSpec | null,
  inverter: InverterSpec | null,
  limits: Pick<
    GuardLimits,
    'tminC' | 'tcellMaxC' | 'iscSafety' | 'bifacialGainPct' | 'dcacTarget'
  >,
): {
  strings: number;
  panelsPerString: number;
  inverters: number;
  leftOut: number;
} | null {
  const probe = computeSystem(
    {
      strings: 1,
      panelsPerString: 1,
      inverters: 1,
      panel,
      inverter,
      promisedKwhKwp: null,
    },
    limits,
  );
  if (probe.maxPanelsPerString === null || probe.maxPanelsPerString < 2) {
    return null;
  }
  const panelsPerString = probe.maxPanelsPerString - 1;
  const strings = Math.floor(panelCount / panelsPerString);
  const sys = computeSystem(
    {
      strings,
      panelsPerString,
      inverters: 1,
      panel,
      inverter,
      promisedKwhKwp: null,
    },
    limits,
  );
  return {
    strings,
    panelsPerString,
    inverters: sys.suggestedInverters ?? 1,
    leftOut: panelCount - strings * panelsPerString,
  };
}

// ---------------------------------------------------------------- cost

export interface LineValues extends LineInput {
  /** What the recipe gives for the current system; null without a basis. */
  qtyRecipe: Q | null;
  /** The quantity used: by hand when typed, else the recipe's. */
  qty: Q | null;
  handEdited: boolean;
  /** qty × unit cost, rounded to the cent; null without a cost. */
  costCents: number | null;
}

export interface BucketValues {
  key: CostBucket;
  label: string;
  cents: number;
  /** Share of the total cost. */
  share: Q | null;
}

export interface CostValues {
  lines: LineValues[];
  costBeforeReserveCents: number;
  reserveCents: number;
  costCents: number;
  costPerWp: Q | null;
  byGroup: Record<string, number>;
  buckets: BucketValues[];
}

const basisValue = (basis: Basis, sys: SystemValues): Q | null => {
  switch (basis) {
    case 'per_panel':
      return Q.of(sys.panels);
    case 'per_inverter':
      return null; // filled by the caller (needs the inverter count)
    case 'per_kwp':
      return sys.kwp;
    case 'fixed':
      return Q.ONE;
    default:
      return null;
  }
};

/** qty × unit cost, rounded to the cent (halves away from zero). */
export const lineCostCents = (qty: Q, unitCostCents: number) =>
  qty.mul(unitCostCents).roundInt();

export function computeCost(
  input: Pick<OfferInput, 'lines' | 'reserveBp' | 'costGroups' | 'inverters'>,
  sys: SystemValues,
): CostValues {
  const lines: LineValues[] = input.lines.map((l) => {
    let qtyRecipe: Q | null = null;
    if (l.basis && l.factor !== null && l.factor !== undefined) {
      const base =
        l.basis === 'per_inverter'
          ? Q.of(input.inverters)
          : basisValue(l.basis, sys);
      qtyRecipe = base ? base.mul(Q.of(l.factor)) : null;
    }
    const hand = Q.maybe(l.qtyHand);
    const qty = hand ?? qtyRecipe;
    const costCents =
      qty && l.unitCostCents !== null
        ? lineCostCents(qty, l.unitCostCents)
        : null;
    return { ...l, qtyRecipe, qty, handEdited: hand !== null, costCents };
  });

  const byGroup: Record<string, number> = {};
  let before = 0;
  for (const l of lines) {
    if (l.excluded || l.costCents === null) continue;
    before += l.costCents;
    byGroup[l.groupKey] = (byGroup[l.groupKey] ?? 0) + l.costCents;
  }
  const reserveCents = Q.of(before).mul(bp(input.reserveBp)).roundInt();
  const costCents = before + reserveCents;
  const costPerWp =
    sys.wp && sys.wp.gt(0) ? Q.frac(costCents, 100).div(sys.wp) : null;

  const bucketOfGroup = (key: string) =>
    input.costGroups.find((g) => g.key === key)?.bucket ??
    DEFAULT_BUCKET[key] ??
    'punet';
  const sums: Record<CostBucket, number> = {
    pajisjet: 0,
    konstruksioni: 0,
    punet: 0,
    rezerva: reserveCents,
  };
  for (const [key, cents] of Object.entries(byGroup)) {
    sums[bucketOfGroup(key)] += cents;
  }
  const buckets = (Object.keys(sums) as CostBucket[]).map((key) => ({
    key,
    label: BUCKET_LABELS[key],
    cents: sums[key],
    share: costCents > 0 ? Q.frac(sums[key], costCents) : null,
  }));

  return {
    lines,
    costBeforeReserveCents: before,
    reserveCents,
    costCents,
    costPerWp,
    byGroup,
    buckets,
  };
}

// ---------------------------------------------------------------- price

const EUR100 = 10_000; // cents
const EUR1 = 100;

/** cost ÷ (1 − margin), rounded up to €100, in cents. */
export const priceForMarginUp100 = (costCents: number, marginBp: number) => {
  const raw = Q.of(costCents).div(Q.ONE.sub(bp(marginBp)));
  return raw.div(EUR100).ceilInt() * EUR100;
};

/** cost ÷ (1 − margin), rounded down to €1, in cents. */
export const priceForMarginDown1 = (costCents: number, marginBp: number) => {
  const raw = Q.of(costCents).div(Q.ONE.sub(bp(marginBp)));
  return raw.div(EUR1).floorInt() * EUR1;
};

/** "Rrumbullakos në €1,000": round(price ÷ 1000) × 1000. */
export const roundTo1000 = (priceCents: number) =>
  Q.frac(priceCents, 100_000).roundInt() * 100_000;

export interface PriceValues {
  standardPriceCents: number;
  priceCents: number;
  priceSource: 'margin' | 'typed';
  /** (price − cost) ÷ price; null when the price is not positive. */
  margin: Q | null;
  profitCents: number;
  pricePerWp: Q | null;
  /** max(0, 1 − price ÷ standard). */
  discount: Q;
  /** The lowest price that passes A2, up to €100; null without a limit. */
  passingPriceCents: number | null;
  /** The floor price, down to €1; null without a floor. */
  floorPriceCents: number | null;
  /** The cost cut that would make this price pass; null when not needed. */
  costReductionCents: number | null;
  instalmentsCents: number[];
  vatCents: number;
  totalWithVatCents: number;
  /** "Ku qëndron çmimi": cost … standard × 1.15. */
  ruler: {
    fromCents: number;
    toCents: number;
    floorCents: number | null;
    passingCents: number | null;
    priceCents: number;
    standardCents: number;
  };
}

export function computePrice(
  input: Pick<
    OfferInput,
    | 'targetMarginBp'
    | 'typedPriceCents'
    | 'standardMarginBp'
    | 'vatBp'
    | 'paymentPlanBp'
  >,
  costCents: number,
  wp: Q | null,
  limits: Pick<GuardLimits, 'marginMinBp' | 'marginFloorBp'>,
): PriceValues {
  const standardPriceCents = priceForMarginUp100(
    costCents,
    input.standardMarginBp,
  );
  const typed = input.typedPriceCents;
  const priceCents =
    typed !== null && typed !== undefined
      ? typed
      : priceForMarginUp100(costCents, input.targetMarginBp);
  const price = Q.of(priceCents);
  const margin = priceCents > 0 ? price.sub(costCents).div(price) : null;
  const profitCents = priceCents - costCents;
  const pricePerWp = wp && wp.gt(0) ? Q.frac(priceCents, 100).div(wp) : null;
  const discount =
    standardPriceCents > 0
      ? Q.max(Q.ZERO, Q.ONE.sub(price.div(standardPriceCents)))
      : Q.ZERO;

  const passingPriceCents =
    limits.marginMinBp !== null
      ? priceForMarginUp100(costCents, limits.marginMinBp)
      : null;
  const floorPriceCents =
    limits.marginFloorBp !== null
      ? priceForMarginDown1(costCents, limits.marginFloorBp)
      : null;
  let costReductionCents: number | null = null;
  if (limits.marginMinBp !== null) {
    const cut = Q.of(costCents).sub(
      price.mul(Q.ONE.sub(bp(limits.marginMinBp))),
    );
    if (cut.gt(0)) costReductionCents = cut.ceilInt();
  }

  // Each instalment is price × share, to the cent; the last one takes the
  // rounding rest, so the plan always adds up to the price.
  const instalmentsCents: number[] = [];
  let given = 0;
  input.paymentPlanBp.forEach((share, i) => {
    const last = i === input.paymentPlanBp.length - 1;
    const total = Q.of(input.paymentPlanBp.reduce((a, b) => a + b, 0));
    const amount =
      last && total.eq(10_000)
        ? priceCents - given
        : price.mul(bp(share)).roundInt();
    instalmentsCents.push(amount);
    given += amount;
  });
  const vatCents = price.mul(bp(input.vatBp)).roundInt();

  return {
    standardPriceCents,
    priceCents,
    priceSource: typed !== null && typed !== undefined ? 'typed' : 'margin',
    margin,
    profitCents,
    pricePerWp,
    discount,
    passingPriceCents,
    floorPriceCents,
    costReductionCents,
    instalmentsCents,
    vatCents,
    totalWithVatCents: priceCents + vatCents,
    ruler: {
      fromCents: costCents,
      toCents: Q.of(standardPriceCents).mul(Q.frac(115, 100)).roundInt(),
      floorCents: floorPriceCents,
      passingCents: passingPriceCents,
      priceCents,
      standardCents: standardPriceCents,
    },
  };
}

// ---------------------------------------------------------------- checks

export interface CheckOutcome {
  key: CheckKey;
  family: CheckFamily;
  title: string;
  result: CheckResult;
  /** "Tani: …" */
  valueText: string;
  /** "Kërkohet: …" */
  limitText: string;
  /** The message shown when the check does not pass ('' when it does). */
  message: string;
  fix: Fix | null;
}

const resultFor = (key: CheckKey, limits: GuardLimits): CheckResult => {
  const effect = limits.effects[key] ?? DEFAULT_EFFECTS[key];
  if (key === 'A4_value' && effect === 'approve') return 'mbi_kufi';
  return effect === 'block'
    ? 'bllokon'
    : effect === 'warn'
      ? 'verejtje'
      : 'deshton';
};

const missingSpec = (value: string, product: string) =>
  `Mungon ${value} në fletën teknike të ${product}.`;

const v1 = (x: Q) => fmtNum(x, 1);
const v2 = (x: Q) => fmtNum(x, 2);

/** The first datasheet value a technical check needs and does not have. */
const firstMissing = (needs: [unknown, string, string][]): string | null => {
  for (const [value, name, product] of needs) {
    if (value === null || value === undefined) {
      return missingSpec(name, product);
    }
  }
  return null;
};

export interface Evaluation {
  system: SystemValues;
  cost: CostValues;
  price: PriceValues;
  checks: CheckOutcome[];
  summary: GuardSummary;
}

export interface GuardSummary {
  route: Route;
  /** Checks counted (switched-off ones are not). */
  total: number;
  pass: number;
  fail: number;
  missing: number;
  warning: number;
  block: number;
  noLimit: number;
  overValue: boolean;
  /** Shkalla 0: the PDF may be created without an approval. */
  pdfUnlocked: boolean;
}

export function evaluate(input: OfferInput, limits: GuardLimits): Evaluation {
  const system = computeSystem(input, limits);
  const cost = computeCost(input, system);
  const price = computePrice(input, cost.costCents, system.wp, limits);
  const checks = runChecks(input, limits, system, cost, price);
  const summary = summarize(checks, price, limits);
  return { system, cost, price, checks, summary };
}

export function runChecks(
  input: OfferInput,
  limits: GuardLimits,
  sys: SystemValues,
  cost: CostValues,
  price: PriceValues,
): CheckOutcome[] {
  const out: CheckOutcome[] = [];
  const add = (
    key: CheckKey,
    result: CheckResult,
    valueText: string,
    limitText: string,
    message = '',
    fix: Fix | null = null,
  ) => {
    if (limits.off.includes(key)) return;
    out.push({
      key,
      family: familyOf(key),
      title: CHECK_TITLES[key],
      result,
      valueText,
      limitText,
      message: result === 'kalon' ? '' : message,
      fix: result === 'kalon' ? null : fix,
    });
  };
  const fail = (key: CheckKey) => resultFor(key, limits);
  const typeWord = input.projectType === 'kulm' ? 'kulm' : 'tokë';
  const panelName = input.panel?.label ?? 'panelit';
  const inverterName = input.inverter?.label ?? 'invertorit';

  // ---- A · Çmimi dhe fitimi

  // A5 first: A2 depends on it.
  const live = cost.lines.filter((l) => !l.excluded);
  const unpriced = live.filter((l) => l.costCents === null);
  const estimates = live.filter(
    (l) => l.costCents !== null && l.costSource === 'estimate',
  );
  const priced = live.length - unpriced.length;
  const a5Value = `${priced} nga ${live.length} rreshta${
    estimates.length
      ? ` · ${estimates.length} ${estimates.length === 1 ? 'vlerësim' : 'vlerësime'}`
      : ''
  }`;
  const a5Missing = unpriced.length > 0 || live.length === 0;

  {
    const lo = Q.maybe(limits.wpMinEur);
    const hi = Q.maybe(limits.wpMaxEur);
    const limitText =
      lo && hi
        ? `${fmtEurPerWp(lo)} deri ${fmtEurPerWp(hi)}`
        : lo
          ? `së paku ${fmtEurPerWp(lo)}`
          : hi
            ? `deri ${fmtEurPerWp(hi)}`
            : 'pa kufi';
    const band = `${lo ? fmtNum(lo, 3) : '…'}–${hi ? fmtNum(hi, 3) : '…'}`;
    if (!lo && !hi) {
      add(
        'A1_price_per_wp',
        'pa_kufi',
        price.pricePerWp ? fmtEurPerWp(price.pricePerWp) : '—',
        limitText,
      );
    } else if (!price.pricePerWp) {
      add(
        'A1_price_per_wp',
        'mungon',
        '—',
        limitText,
        missingSpec('fuqia (W)', panelName),
      );
    } else {
      const w = price.pricePerWp;
      const ok = (!lo || w.gte(lo)) && (!hi || w.lte(hi));
      const typo = lo && w.lt(lo.div(2)) ? ' Duket si gabim shtypi.' : '';
      add(
        'A1_price_per_wp',
        ok ? 'kalon' : fail('A1_price_per_wp'),
        fmtEurPerWp(w),
        limitText,
        `Çmimi ${fmtEurPerWp(w)} është jashtë brezit ${band}.${typo}`,
      );
    }
  }

  {
    const min = limits.marginMinBp;
    const limitText = min === null ? 'pa kufi' : `së paku ${fmtBpLimit(min)}`;
    const now = price.margin ? fmtShare(price.margin) : '—';
    if (min === null) {
      add('A2_margin', 'pa_kufi', now, limitText);
    } else if (a5Missing || !price.margin) {
      add(
        'A2_margin',
        'mungon',
        now,
        limitText,
        'Marzha nuk llogaritet pa koston e plotë.',
      );
    } else {
      const ok = price.margin.gte(bp(min));
      add(
        'A2_margin',
        ok ? 'kalon' : fail('A2_margin'),
        now,
        limitText,
        `Marzha ${now} është nën ${fmtBpLimit(min)}.`,
        price.passingPriceCents !== null
          ? {
              kind: 'set_price',
              value: price.passingPriceCents,
              label: `Vendos çmimin ${fmtEur(price.passingPriceCents, 0)}`,
            }
          : null,
      );
    }
  }

  {
    const max = limits.discountMaxBp;
    const now = fmtShare(price.discount);
    const limitText = max === null ? 'pa kufi' : `deri ${fmtBpLimit(max)}`;
    if (max === null) add('A3_discount', 'pa_kufi', now, limitText);
    else {
      const ok = price.discount.lte(bp(max));
      add(
        'A3_discount',
        ok ? 'kalon' : fail('A3_discount'),
        now,
        limitText,
        `Zbritja ${now} kalon ${fmtBpLimit(max)}.`,
      );
    }
  }

  {
    const l1 = limits.valueLevel1Cents;
    const now = fmtEur(price.priceCents, 0);
    const limitText =
      l1 === null ? 'pa kufi' : `deri ${fmtEur(l1, 0)} pa pronar`;
    if (l1 === null) add('A4_value', 'pa_kufi', now, limitText);
    else {
      const ok = price.priceCents <= l1;
      add(
        'A4_value',
        ok ? 'kalon' : fail('A4_value'),
        now,
        limitText,
        `Vlera kalon ${fmtEur(l1, 0)}: vendos pronari.`,
      );
    }
  }

  {
    const warn = limits.estimateEffect === 'warn' && estimates.length > 0;
    add(
      'A5_full_cost',
      a5Missing ? 'mungon' : warn ? 'verejtje' : 'kalon',
      a5Value,
      'çdo rresht me kosto',
      a5Missing
        ? live.length === 0
          ? 'Oferta nuk ka asnjë rresht kostoje.'
          : `${unpriced.length} ${unpriced.length === 1 ? 'rresht' : 'rreshta'} pa kosto.`
        : `${estimates.length} ${estimates.length === 1 ? 'kosto është vlerësim' : 'kosto janë vlerësime'}.`,
    );
  }

  {
    const max = limits.costAgeMaxDays;
    const limitText =
      max === null ? 'pa kufi' : `deri ${max} ditë për panele dhe invertorë`;
    const watched = live.filter(
      (l) =>
        (l.groupKey === PANEL_GROUP || l.groupKey === INVERTER_GROUP) &&
        l.unitCostCents !== null,
    );
    const undated = watched.filter((l) => !l.costDate);
    const dated = watched
      .filter((l) => l.costDate)
      .map((l) => ({ l, age: daysBetween(l.costDate!, input.today) }))
      .sort((a, b) => b.age - a.age);
    const oldest = dated[0];
    const who = (g: string) => (g === PANEL_GROUP ? 'Panelet' : 'Invertorët');
    const now = oldest
      ? `${who(oldest.l.groupKey)} ${oldest.age} ditë, nga ${fmtDate(oldest.l.costDate!)}`
      : '—';
    if (max === null) add('A6_cost_age', 'pa_kufi', now, limitText);
    else if (undated.length > 0) {
      add(
        'A6_cost_age',
        'mungon',
        now,
        limitText,
        `${undated[0]?.label ?? 'Kostoja'}: kostoja nuk ka datë.`,
        {
          kind: 'update_cost',
          value: undated.map((l) => l.key).join(','),
          label: 'Përditëso koston',
        },
      );
    } else if (!oldest) {
      add('A6_cost_age', 'kalon', now, limitText);
    } else {
      const stale = dated.filter((d) => d.age > max);
      add(
        'A6_cost_age',
        stale.length ? fail('A6_cost_age') : 'kalon',
        now,
        limitText,
        `${now}.`,
        {
          kind: 'update_cost',
          value: stale.map((d) => d.l.key).join(','),
          label: 'Përditëso koston',
        },
      );
    }
  }

  {
    const min = limits.advanceMinBp;
    const first = input.paymentPlanBp[0];
    const now =
      first === undefined ? '—' : `${fmtBpLimit(first)}, kësti i parë`;
    const limitText = min === null ? 'pa kufi' : `së paku ${fmtBpLimit(min)}`;
    if (min === null) add('A7_advance', 'pa_kufi', now, limitText);
    else if (first === undefined) {
      add('A7_advance', 'mungon', now, limitText, 'Plani i pagesave mungon.');
    } else {
      add(
        'A7_advance',
        first >= min ? 'kalon' : fail('A7_advance'),
        now,
        limitText,
        `Avansi ${fmtBpLimit(first)} është nën ${fmtBpLimit(min)}.`,
      );
    }
  }

  {
    const max = limits.validityMaxDays;
    const now = `${input.validityDays} ditë`;
    const limitText = max === null ? 'pa kufi' : `deri ${max} ditë`;
    if (max === null) add('A8_validity', 'pa_kufi', now, limitText);
    else {
      add(
        'A8_validity',
        input.validityDays <= max ? 'kalon' : fail('A8_validity'),
        now,
        limitText,
        `Vlefshmëria ${input.validityDays} ditë kalon ${max}.`,
      );
    }
  }

  {
    const min = limits.reserveMinBp;
    const limitText =
      min === null ? 'pa kufi' : `së paku ${fmtBpLimit(min)} për ${typeWord}`;
    // On the unrounded reserve (cost before reserve × share), as every
    // check: the cent rounding of the reserve must not fail its own limit.
    const share =
      cost.costBeforeReserveCents > 0
        ? Q.of(cost.costBeforeReserveCents)
            .mul(bp(input.reserveBp))
            .div(cost.costBeforeReserveCents)
        : null;
    const now = share ? fmtShare(share) : '—';
    if (min === null) add('A9_reserve', 'pa_kufi', now, limitText);
    else if (!share) {
      add(
        'A9_reserve',
        'mungon',
        now,
        limitText,
        'Rezerva nuk llogaritet pa kosto.',
      );
    } else {
      add(
        'A9_reserve',
        share.gte(bp(min)) ? 'kalon' : fail('A9_reserve'),
        now,
        limitText,
        `Rezerva ${now} është nën ${fmtBpLimit(min)}.`,
      );
    }
  }

  // ---- B · Plotësia

  {
    const required = input.costGroups.filter((g) => g.required === 'duhet');
    const pricedIn = (key: string) =>
      cost.lines.some(
        (l) =>
          l.groupKey === key &&
          !l.excluded &&
          l.costCents !== null &&
          l.qty?.gt(0),
      );
    const excludedIn = (key: string) =>
      cost.lines.some(
        (l) =>
          l.groupKey === key &&
          l.excluded &&
          (l.exclusionNote ?? '').trim() !== '',
      );
    const withPrice = required.filter((g) => pricedIn(g.key));
    const withNote = required.filter(
      (g) => !pricedIn(g.key) && excludedIn(g.key),
    );
    const missing = required.filter(
      (g) => !pricedIn(g.key) && !excludedIn(g.key),
    );
    add(
      'B1_cost_groups',
      missing.length ? 'mungon' : 'kalon',
      `${withPrice.length} me çmim · ${withNote.length} të përjashtuara`,
      `${required.length} grupe të detyrueshme për ${typeWord}`,
      `Mungon grupi: ${missing.map((g) => g.label).join(', ')}. Vendos çmim ose shkruaj përjashtimin.`,
    );
  }

  {
    const tol = limits.qtyToleranceBp;
    const fromRecipe = cost.lines.filter((l) => l.qtyRecipe && !l.handEdited);
    const hand = cost.lines.filter((l) => l.handEdited && !l.excluded);
    const off = hand.filter((l) => {
      if (!l.qtyRecipe || !l.qty || tol === null) return false;
      if (l.qtyRecipe.isZero()) return !l.qty.isZero();
      return l.qty.sub(l.qtyRecipe).abs().div(l.qtyRecipe).gt(bp(tol));
    });
    const now = `${fromRecipe.length} nga receta · ${hand.length} me dorë${
      off.length ? `, ${off.length} me dallim` : ', pa dallim'
    }`;
    const limitText =
      tol === null ? 'pa kufi' : `si në recetë, deri ${fmtBpLimit(tol)} dallim`;
    if (tol === null) add('B2_quantities', 'pa_kufi', now, limitText);
    else {
      const first = off[0];
      add(
        'B2_quantities',
        off.length ? fail('B2_quantities') : 'kalon',
        now,
        limitText,
        first
          ? `${first.label}: ${fmtNum(first.qty!, 2).replace(/\.00$/, '')} me dorë, receta jep ${fmtNum(first.qtyRecipe!, 2).replace(/\.00$/, '')}.`
          : '',
        {
          kind: 'reset_qty',
          value: off.map((l) => l.key).join(','),
          label: 'Kthe sasinë e recetës',
        },
      );
    }
  }

  {
    const wanted = limits.requiredDocuments;
    const missing = wanted.filter((d) => !input.documents[d]);
    const limitText = wanted.length
      ? wanted.map((d) => DOCUMENT_LABELS[d].toLowerCase()).join(' dhe ')
      : 'asnjë dokument';
    const now = wanted.length
      ? missing.length
        ? `mungon: ${missing.map((d) => DOCUMENT_LABELS[d].toLowerCase()).join(', ')}`
        : 'të gjitha në dosje'
      : '—';
    const first = missing[0];
    add(
      'B3_documents',
      missing.length ? 'mungon' : 'kalon',
      now,
      limitText,
      first
        ? `${missing.map((d) => DOCUMENT_LABELS[d]).join(', ')} ${missing.length === 1 ? 'mungon' : 'mungojnë'}. Oferta mund të dalë me kusht, pas miratimit.`
        : '',
      first
        ? {
            kind: 'upload_document',
            value: first,
            label: `Ngarko ${DOCUMENT_LABELS[first].toLowerCase().replace(' i kulmit', '')}`,
          }
        : null,
    );
  }

  // ---- C · Teknika

  {
    const lo = Q.maybe(limits.dcacMin);
    const hi = Q.maybe(limits.dcacMax);
    const limitText =
      lo && hi
        ? `${v2(lo)} deri ${v2(hi)}`
        : lo
          ? `së paku ${v2(lo)}`
          : hi
            ? `deri ${v2(hi)}`
            : 'pa kufi';
    const miss = firstMissing([
      [input.panel?.pmaxW, 'fuqia (W)', panelName],
      [input.inverter?.pacKw, 'fuqia AC', inverterName],
    ]);
    const now =
      sys.dcac && sys.kwp && sys.acKw
        ? `${v2(sys.dcac)} · ${v2(sys.kwp)} kWp DC, ${fmtNum(sys.acKw, sys.acKw.d === 1n ? 0 : 2)} kW AC`
        : '—';
    if (!lo && !hi) {
      add('C1_dcac', 'pa_kufi', now, limitText);
    } else if (miss || !sys.dcac) {
      add('C1_dcac', 'mungon', now, limitText, miss ?? 'Invertorët mungojnë.');
    } else {
      const ok = (!lo || sys.dcac.gte(lo)) && (!hi || sys.dcac.lte(hi));
      const sug = sys.suggestedInverters;
      add(
        'C1_dcac',
        ok ? 'kalon' : fail('C1_dcac'),
        now,
        limitText,
        `Raporti DC/AC ${v2(sys.dcac)} është jashtë ${lo ? v2(lo) : '…'}–${hi ? v2(hi) : '…'}.`,
        sug !== null && sug !== input.inverters
          ? {
              kind: 'set_inverters',
              value: sug,
              label: `Vendos ${sug} invertorë`,
            }
          : null,
      );
    }
  }

  const vdcMax = Q.maybe(input.inverter?.vdcMaxV);
  const tminText = `${fmtNum(sys.tminC, 0)} °C`;

  {
    const miss = firstMissing([
      [input.panel?.vocV, 'Voc', panelName],
      [input.panel?.betaVocPctC, 'koeficienti i Voc', panelName],
      [input.inverter?.vdcMaxV, 'tensioni maksimal DC', inverterName],
    ]);
    const limitText = vdcMax
      ? `deri ${fmtNum(vdcMax, 0)} V në ${tminText}`
      : '—';
    const now =
      sys.vocStringCold && sys.vocModuleCold
        ? `${v1(sys.vocStringCold)} V · ${input.panelsPerString} panele × ${v2(sys.vocModuleCold)} V`
        : '—';
    if (miss || !sys.vocStringCold || !vdcMax) {
      add('C2_voc_cold', 'mungon', now, limitText, miss ?? '');
    } else {
      const ok = sys.vocStringCold.lte(vdcMax);
      const n = sys.maxPanelsPerString;
      add(
        'C2_voc_cold',
        ok ? 'kalon' : fail('C2_voc_cold'),
        now,
        limitText,
        `Tensioni i vargut ${fmtNum(sys.vocStringCold, 1)} V kalon ${fmtNum(vdcMax, 0)} V të invertorit.`,
        n !== null && n > 0
          ? {
              kind: 'set_panels_per_string',
              value: n,
              label: `Kthe në ${n} panele për varg`,
            }
          : null,
      );
    }
  }

  {
    const lo = Q.maybe(input.inverter?.mpptMinV);
    const hi = Q.maybe(input.inverter?.mpptMaxV);
    const miss = firstMissing([
      [input.panel?.vmpV, 'Vmp', panelName],
      [input.panel?.gammaPmaxPctC, 'koeficienti i fuqisë', panelName],
      [input.inverter?.mpptMinV, 'dritarja MPPT (min)', inverterName],
      [input.inverter?.mpptMaxV, 'dritarja MPPT (max)', inverterName],
    ]);
    const limitText =
      lo && hi ? `${fmtNum(lo, 0)} deri ${fmtNum(hi, 0)} V gjatë punës` : '—';
    const now =
      sys.vmpStringHot && sys.vmpStringCold
        ? `${v1(sys.vmpStringHot)} V në ${fmtNum(sys.tcellMaxC, 0)} °C · ${v1(sys.vmpStringCold)} V në ${tminText}`
        : '—';
    if (miss || !lo || !hi || !sys.vmpStringHot || !sys.vmpStringCold) {
      add('C3_mppt', 'mungon', now, limitText, miss ?? '');
    } else {
      const ok = sys.vmpStringHot.gte(lo) && sys.vmpStringCold.lte(hi);
      add(
        'C3_mppt',
        ok ? 'kalon' : fail('C3_mppt'),
        now,
        limitText,
        'Tensioni i punës del jashtë dritares MPPT.',
      );
    }
  }

  {
    const max = Q.maybe(input.inverter?.imaxPerMpptA);
    const miss = firstMissing([
      [input.panel?.iscA, 'Isc', panelName],
      [input.panel?.bifacial, 'bifacial (po/jo)', panelName],
      [input.inverter?.mpptCount, 'numri i MPPT', inverterName],
      [input.inverter?.imaxPerMpptA, 'rryma më e lartë për MPPT', inverterName],
    ]);
    const limitText = max ? `deri ${fmtNum(max, max.d === 1n ? 0 : 2)} A` : '—';
    const isc = Q.maybe(input.panel?.iscA);
    const now =
      sys.currentPerMppt && isc
        ? `${v2(sys.currentPerMppt)} A · ${sys.stringsPerMppt} ${sys.stringsPerMppt === 1 ? 'varg' : 'vargje'} × ${v2(isc)} A × ${v2(Q.of(limits.iscSafety))}`
        : '—';
    if (miss || !max || !sys.currentPerMppt) {
      add(
        'C4_current',
        'mungon',
        now,
        limitText,
        miss ?? 'Invertorët mungojnë.',
      );
    } else {
      add(
        'C4_current',
        sys.currentPerMppt.lte(max) ? 'kalon' : fail('C4_current'),
        now,
        limitText,
        `Rryma ${v2(sys.currentPerMppt)} A kalon ${fmtNum(max, max.d === 1n ? 0 : 2)} A për MPPT.`,
      );
    }
  }

  {
    const mppt = input.inverter?.mpptCount ?? null;
    const inputs = input.inverter?.inputsPerMppt ?? null;
    const miss = firstMissing([
      [mppt, 'numri i MPPT', inverterName],
      [inputs, 'hyrjet për MPPT', inverterName],
    ]);
    const cap = mppt && inputs ? mppt * inputs : null;
    const limitText = cap ? `deri ${cap} vargje për invertor` : '—';
    const per = sys.stringsPerInverter;
    const now = per !== null ? `${per} vargje për invertor` : '—';
    if (miss || !cap || per === null) {
      add(
        'C5_inputs',
        'mungon',
        now,
        limitText,
        miss ?? 'Invertorët mungojnë.',
      );
    } else {
      const need = Math.ceil(input.strings / cap);
      add(
        'C5_inputs',
        per <= cap ? 'kalon' : fail('C5_inputs'),
        now,
        limitText,
        `${per} vargje për invertor, por invertori ka ${cap} hyrje.`,
        {
          kind: 'set_inverters',
          value: need,
          label: `Vendos ${need} invertorë`,
        },
      );
    }
  }

  {
    const consent = Q.maybe(input.gridConsentKw);
    const kw = (x: Q) => fmtNum(x, x.d === 1n ? 0 : 2);
    const limitText = consent
      ? `deri ${kw(consent)} kW, sipas pëlqimit për kyçje`
      : 'pëlqimi për kyçje';
    const now = sys.acKw ? `${kw(sys.acKw)} kW AC` : '—';
    if (!consent) {
      add('C6_grid', 'mungon', now, limitText, 'Pëlqimi për kyçje mungon.');
    } else if (!sys.acKw) {
      add(
        'C6_grid',
        'mungon',
        now,
        limitText,
        missingSpec('fuqia AC', inverterName),
      );
    } else {
      add(
        'C6_grid',
        sys.acKw.lte(consent) ? 'kalon' : fail('C6_grid'),
        now,
        limitText,
        `Fuqia AC ${kw(sys.acKw)} kW kalon pëlqimin për kyçje ${kw(consent)} kW.`,
      );
    }
  }

  {
    const tol = limits.pvgisToleranceBp;
    const pvgis = Q.maybe(input.pvgisKwhKwp);
    const promised = Q.maybe(input.promisedKwhKwp);
    const limitText =
      tol === null
        ? 'pa kufi'
        : `deri +${fmtBpLimit(tol)} mbi PVGIS${pvgis ? ` (${fmtNum(pvgis, 0)} kWh/kWp)` : ''}`;
    const over =
      pvgis && promised && pvgis.gt(0) ? promised.div(pvgis).sub(1) : null;
    const now = promised
      ? `${fmtNum(promised, 0)} kWh/kWp${over ? ` · ${over.isNeg() ? '' : '+'}${fmtShare(over)}` : ''}`
      : '—';
    if (tol === null) add('C7_yield', 'pa_kufi', now, limitText);
    else if (!pvgis || !promised) {
      add(
        'C7_yield',
        'mungon',
        now,
        limitText,
        !pvgis
          ? 'Vlera PVGIS për vendin mungon.'
          : 'Prodhimi i premtuar mungon.',
      );
    } else {
      const ok = promised.lte(pvgis.mul(Q.ONE.add(bp(tol))));
      add(
        'C7_yield',
        ok ? 'kalon' : fail('C7_yield'),
        now,
        limitText,
        `Prodhimi ${fmtNum(promised, 0)} kWh/kWp është ${fmtShare(over!)} mbi PVGIS.`,
      );
    }
  }

  {
    const mount = input.mountType;
    const roof = input.roofType;
    const limitText =
      input.projectType === 'kulm'
        ? 'lloji i montimit përputhet me kulmin'
        : 'montim për tokë';
    const now =
      input.projectType === 'kulm'
        ? `${mount ?? '—'} · ${roof ?? '—'}`
        : (mount ?? '—');
    if (!mount || (input.projectType === 'kulm' && !roof)) {
      add(
        'C8_mount',
        'mungon',
        now,
        limitText,
        !mount ? 'Lloji i montimit mungon.' : 'Lloji i kulmit mungon.',
      );
    } else if (input.projectType === 'toke') {
      const ok = limits.groundMountTypes.includes(mount);
      add(
        'C8_mount',
        ok ? 'kalon' : fail('C8_mount'),
        now,
        limitText,
        `Montimi «${mount}» nuk është montim për tokë.`,
      );
    } else {
      const row = input.mountRoofMatrix.find(
        (r) => r.mountType === mount && r.roofType === roof,
      );
      if (!row) {
        add(
          'C8_mount',
          'mungon',
          now,
          limitText,
          `Tabela e montimit nuk e ka çiftin «${mount}» · «${roof}».`,
        );
      } else {
        add(
          'C8_mount',
          row.allowed ? 'kalon' : fail('C8_mount'),
          now,
          limitText,
          `Montimi «${mount}» nuk përputhet me kulmin «${roof}».`,
        );
      }
    }
  }

  return out;
}

// ---------------------------------------------------------------- route

/** From the results to a route (6.7): blocked, then level 2, then level 1. */
export function summarize(
  checks: CheckOutcome[],
  price: PriceValues,
  limits: Pick<GuardLimits, 'marginFloorBp' | 'valueLevel2Cents'>,
): GuardSummary {
  const count = (r: CheckResult) => checks.filter((c) => c.result === r).length;
  const block = count('bllokon');
  const fail = count('deshton');
  const missing = count('mungon');
  const warning = count('verejtje');
  const overValue = count('mbi_kufi') > 0;
  const marginKnown = !checks.some(
    (c) => c.key === 'A2_margin' && c.result === 'mungon',
  );
  const underFloor =
    marginKnown &&
    limits.marginFloorBp !== null &&
    price.margin !== null &&
    price.margin.lt(bp(limits.marginFloorBp));
  const aboveLevel2 =
    limits.valueLevel2Cents !== null &&
    price.priceCents > limits.valueLevel2Cents;

  const route: Route = block
    ? 'bllokuar'
    : underFloor || aboveLevel2
      ? 'shkalla_2'
      : fail || missing || overValue
        ? 'shkalla_1'
        : 'shkalla_0';

  return {
    route,
    total: checks.length,
    pass: count('kalon'),
    fail,
    missing,
    warning,
    block,
    noLimit: count('pa_kufi'),
    overValue,
    pdfUnlocked: route === 'shkalla_0',
  };
}

/** The rows under the guard: every check that is not Kalon, worst first. */
export const openChecks = (checks: CheckOutcome[]) =>
  checks
    .filter((c) => c.result !== 'kalon')
    .sort(
      (a, b) => RESULT_ORDER.indexOf(a.result) - RESULT_ORDER.indexOf(b.result),
    );

// ---------------------------------------------------------------- stock

/** 6.8: how much of a line's need is in stock, on its way, to order. */
export function stockSplit(need: number, free: number, arriving: number) {
  const inStock = Math.max(0, Math.min(need, free));
  const fromShipment = Math.max(0, Math.min(need - inStock, arriving));
  const toOrder = Math.max(0, need - inStock - fromShipment);
  return { inStock, fromShipment, toOrder };
}
