import { StockUnit } from '@prisma/client';
import { wholeUp } from './engineer.format';

// The engineer's 13 formulas (the client's PDF, p.5), ported from the
// frontend's src/utils/solarCalc.ts: same rules, same order, same shapes,
// so the server's result matches what the phone showed. Plain functions,
// no Nest, no database; numbers stay unrounded (screens and the PDF round).

// ---------- Shapes (the frontend's src/interfaces/engineer.ts) ----------

export interface CalcPanel {
  /** The stock item it comes from. */
  id: number;
  name: string;
  watts: number;
  /** Open-circuit voltage, V; null = not filled in (no string check). */
  voc: number | null;
  price: number;
  free: number;
  /** Photo link and credit: only in GET /engineer/catalog, never stored. */
  imageUrl?: string | null;
  imageCredit?: string | null;
}

export interface CalcInverter {
  id: number;
  name: string;
  kw: number;
  /** Max DC input voltage, V; null = not filled in (no string check). */
  vmax: number | null;
  price: number;
  free: number;
  /** Photo link and credit: only in GET /engineer/catalog, never stored. */
  imageUrl?: string | null;
  imageCredit?: string | null;
}

/** Cable and mounting as the stock has them, for the free-stock check. */
export interface CalcStockLine {
  id: number;
  name: string;
  unit: StockUnit;
  free: number;
  /** Photo link and credit: only in GET /engineer/catalog, never stored. */
  imageUrl?: string | null;
  imageCredit?: string | null;
}

export interface SolarCatalog {
  panels: CalcPanel[];
  inverters: CalcInverter[];
  cable: CalcStockLine | null;
  mounting: CalcStockLine | null;
}

/** The numbers the engineer sets once ("Cilësimet"). */
export interface CalcParams {
  /** kWh per kWp a year; null = the city's value. */
  specificYieldOverride: number | null;
  dcAcRatio: number;
  panelAreaM2: number;
  spaceFactor: number;
  coldFactor: number;
  cableReserve: number;
  electricityPrice: number;
  marginPct: number;
  labourPerKwp: number;
  transportEur: number;
  mountingPerPanel: number;
  cablePerM: number;
}

export interface SolarCalcInput {
  annualKwh: number;
  /** The city's specific yield, kWh/kWp a year. */
  cityYield: number;
  roofAreaM2: number;
  distanceM: number;
  /** Null = the first panel of the catalog. */
  panelId: number | null;
  /** Null = the smallest inverter that is big enough. */
  inverterId: number | null;
}

export interface StockNeed {
  id: number;
  name: string;
  unit: StockUnit;
  need: number;
  free: number;
  short: boolean;
}

export type CalcWarning =
  | { kind: 'ROOF'; neededM2: number; roofM2: number }
  | { kind: 'STRING'; maxPerString: number; strings: number }
  | { kind: 'INVERTER_SMALL'; neededKw: number; inverterKw: number }
  | { kind: 'NO_INVERTER' }
  | { kind: 'STOCK'; names: string[] };

/** Every step of the 13 formulas, so each can be shown and checked. */
export interface SolarCalcResult {
  specificYield: number;
  /** 1 */
  kwpNeeded: number;
  panel: CalcPanel;
  /** 2 */
  panelCount: number;
  /** 3 */
  realKwp: number;
  /** 4 */
  roofNeededM2: number;
  /** 5 */
  inverterKwNeeded: number;
  inverter: CalcInverter | null;
  /** 6 */
  maxPanelsPerString: number;
  strings: number;
  /** 7 */
  cableM: number;
  /** 8 */
  annualProductionKwh: number;
  coveragePct: number;
  /** 9 */
  annualSavingEur: number;
  materials: {
    panels: number;
    inverter: number;
    cable: number;
    mounting: number;
    total: number;
  };
  labourEur: number;
  /** 10, rounded to €10 */
  offerPrice: number;
  /** 11 */
  paybackYears: number | null;
  /** 12 */
  stock: StockNeed[];
  stockOk: boolean;
  warnings: CalcWarning[];
}

// ---------- The formulas ----------

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/** 1 · kWp needed = annual kWh ÷ specific yield. */
const kwpNeeded = (annualKwh: number, specificYield: number) =>
  specificYield > 0 ? annualKwh / specificYield : 0;

/** 2 · panels = ceil(kWp × 1000 ÷ panel W). */
const panelCount = (kwp: number, panelWatts: number) =>
  panelWatts > 0 ? wholeUp((kwp * 1000) / panelWatts) : 0;

/** 5 · the smallest inverter at least `kw`; else the largest (too small). */
const pickInverter = (inverters: CalcInverter[], kw: number) => {
  const bySize = [...inverters].sort((a, b) => a.kw - b.kw);
  return bySize.find((i) => i.kw >= kw) ?? bySize.at(-1) ?? null;
};

/**
 * 6 · max panels per string = floor(inverter Vmax ÷ (panel Voc × cold
 * factor)). 0 (no string check) when either voltage is missing.
 */
const maxPanelsPerString = (
  vmax: number | null,
  voc: number | null,
  coldFactor: number,
) =>
  vmax != null && voc != null && voc > 0
    ? Math.floor(vmax / (voc * coldFactor))
    : 0;

/** 10 · offer price = (materials + labour + transport) × (1 + margin), to €10. */
const offerPrice = (costs: number, marginPct: number, roundTo = 10) =>
  Math.round((costs * (1 + marginPct / 100)) / roundTo) * roundTo;

const stockNeed = (line: CalcStockLine, need: number): StockNeed => ({
  id: line.id,
  name: line.name,
  unit: line.unit,
  free: line.free,
  need,
  short: line.free < need,
});

/**
 * The whole system from the six inputs, the engineer's settings and what
 * the stock has. Returns null when the catalog has no panel.
 */
export function calculateSystem(
  input: SolarCalcInput,
  params: CalcParams,
  catalog: SolarCatalog,
): SolarCalcResult | null {
  const panel =
    catalog.panels.find((p) => p.id === input.panelId) ?? catalog.panels[0];
  if (!panel) return null;

  const specificYield = params.specificYieldOverride ?? input.cityYield;
  const needed = kwpNeeded(input.annualKwh, specificYield);
  const panels = panelCount(needed, panel.watts);
  // 3 · real kWp = panels × W ÷ 1000
  const realKwp = (panels * panel.watts) / 1000;
  // 4 · roof area = panels × panel area × space factor
  const roofNeededM2 = panels * params.panelAreaM2 * params.spaceFactor;
  // 5 · inverter kW AC = real kWp ÷ DC/AC ratio
  const inverterKwNeeded = realKwp / params.dcAcRatio;
  const inverter =
    catalog.inverters.find((i) => i.id === input.inverterId) ??
    pickInverter(catalog.inverters, inverterKwNeeded);
  const perString = inverter
    ? maxPanelsPerString(inverter.vmax, panel.voc, params.coldFactor)
    : 0;
  const strings = perString > 0 ? wholeUp(panels / perString) : 0;
  // 7 · cable = distance × 2 × reserve
  const cableM = input.distanceM * 2 * params.cableReserve;
  // 8 · annual production = real kWp × specific yield
  const annualProductionKwh = realKwp * specificYield;
  // 9 · saving = min(production, consumption) × electricity price
  const annualSavingEur =
    Math.min(annualProductionKwh, input.annualKwh) * params.electricityPrice;

  const materials = {
    panels: panels * panel.price,
    inverter: inverter?.price ?? 0,
    cable: cableM * params.cablePerM,
    mounting: panels * params.mountingPerPanel,
  };
  const materialsTotal = sum(Object.values(materials));
  const labourEur = realKwp * params.labourPerKwp;
  const price = offerPrice(
    materialsTotal + labourEur + params.transportEur,
    params.marginPct,
  );

  // 12 · free stock against what this system needs
  const stock = [
    stockNeed({ ...panel, unit: StockUnit.PIECE }, panels),
    inverter && stockNeed({ ...inverter, unit: StockUnit.PIECE }, 1),
    catalog.cable && stockNeed(catalog.cable, wholeUp(cableM)),
    catalog.mounting && stockNeed(catalog.mounting, panels),
  ].filter((line): line is StockNeed => Boolean(line));
  const short = stock.filter((line) => line.short);

  const warnings: CalcWarning[] = [];
  if (roofNeededM2 > input.roofAreaM2) {
    warnings.push({
      kind: 'ROOF',
      neededM2: roofNeededM2,
      roofM2: input.roofAreaM2,
    });
  }
  if (!inverter) {
    warnings.push({ kind: 'NO_INVERTER' });
  } else if (inverter.kw < inverterKwNeeded) {
    warnings.push({
      kind: 'INVERTER_SMALL',
      neededKw: inverterKwNeeded,
      inverterKw: inverter.kw,
    });
  }
  if (strings > 1) {
    warnings.push({ kind: 'STRING', maxPerString: perString, strings });
  }
  if (short.length > 0) {
    warnings.push({ kind: 'STOCK', names: short.map((line) => line.name) });
  }

  return {
    specificYield,
    kwpNeeded: needed,
    panel,
    panelCount: panels,
    realKwp,
    roofNeededM2,
    inverterKwNeeded,
    inverter,
    maxPanelsPerString: perString,
    strings,
    cableM,
    annualProductionKwh,
    coveragePct:
      input.annualKwh > 0 ? (annualProductionKwh / input.annualKwh) * 100 : 0,
    annualSavingEur,
    materials: { ...materials, total: materialsTotal },
    labourEur,
    offerPrice: price,
    // 11 · payback = price ÷ saving
    paybackYears: annualSavingEur > 0 ? price / annualSavingEur : null,
    stock,
    stockOk: short.length === 0,
    warnings,
  };
}

// ---------- Defaults (the frontend's src/config/engineer.ts) ----------

/** The settings until the engineer saves their own; prices are examples. */
export const DEFAULT_CALC_PARAMS: CalcParams = {
  specificYieldOverride: null,
  dcAcRatio: 1.2,
  panelAreaM2: 2.6,
  spaceFactor: 1,
  coldFactor: 1.15,
  cableReserve: 1.1,
  electricityPrice: 0.085,
  marginPct: 20,
  labourPerKwp: 150,
  transportEur: 300,
  mountingPerPanel: 38,
  cablePerM: 0.9,
};

/** kWh a year per kWp (demo values, in place of PVGIS). */
export const DEFAULT_CITY_YIELDS: { city: string; yield: number }[] = [
  { city: 'Prishtinë', yield: 1350 },
  { city: 'Prizren', yield: 1400 },
  { city: 'Pejë', yield: 1330 },
  { city: 'Gjakovë', yield: 1390 },
  { city: 'Gjilan', yield: 1360 },
  { city: 'Ferizaj', yield: 1350 },
  { city: 'Mitrovicë', yield: 1320 },
  { city: 'Podujevë', yield: 1340 },
  { city: 'Fushë Kosovë', yield: 1350 },
  { city: 'Lipjan', yield: 1350 },
];

/** Mounting sold in sets covers this many panels per set. */
export const PANELS_PER_MOUNTING_SET = 4;
