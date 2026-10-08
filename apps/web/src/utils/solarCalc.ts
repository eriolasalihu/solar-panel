import {
  StockUnit,
  type CalcWarning,
  type ICalcInverter,
  type ICalcParams,
  type ICalcPanel,
  type ISolarCalcInput,
  type ISolarCalcResult,
  type ISolarCatalog,
  type IStockNeed,
} from '@/interfaces';

// The engineer's 13 formulas (the client's PDF, p.5) as plain functions:
// no React, no formatting, so each step can be shown and unit-tested
// through `calculateSystem`, which returns every intermediate value.
// Numbers stay unrounded here; the screens round what they show.

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/**
 * Up to the next whole number, ignoring float noise: 25 × 2 × 1.1 is
 * 55.00000000000001 and must give 55, not 56. nestjs-api rounds the same
 * way (wholeUp), so the phone and the offer agree.
 */
const wholeUp = (value: number) => Math.ceil(Number(value.toFixed(6)));

/** 1 · kWp needed = annual kWh ÷ specific yield. */
const kwpNeeded = (annualKwh: number, specificYield: number) =>
  specificYield > 0 ? annualKwh / specificYield : 0;

/** 2 · panels = ceil(kWp × 1000 ÷ panel W). */
const panelCount = (kwp: number, panelWatts: number) =>
  panelWatts > 0 ? wholeUp((kwp * 1000) / panelWatts) : 0;

/** 5 · the smallest inverter at least `kw`; else the largest (too small). */
const pickInverter = (inverters: ICalcInverter[], kw: number) => {
  const bySize = [...inverters].sort((a, b) => a.kw - b.kw);
  return bySize.find((i) => i.kw >= kw) ?? bySize.at(-1) ?? null;
};

/** 6 · max panels per string = floor(inverter Vmax ÷ (panel Voc × cold factor)). */
const maxPanelsPerString = (vmax: number, voc: number, coldFactor: number) =>
  voc > 0 ? Math.floor(vmax / (voc * coldFactor)) : 0;

/** 10 · offer price = (materials + labour + transport) × (1 + margin), to €10. */
const offerPrice = (costs: number, marginPct: number, roundTo = 10) =>
  Math.round((costs * (1 + marginPct / 100)) / roundTo) * roundTo;

/** 13 · progress = phases done ÷ all phases, in %. */
export const phaseProgress = (done: number, total: number) =>
  total > 0 ? Math.round((done / total) * 100) : 0;

const stockNeed = (
  line: { id: number; name: string; unit: StockUnit; free: number },
  need: number,
): IStockNeed => ({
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
  input: ISolarCalcInput,
  params: ICalcParams,
  catalog: ISolarCatalog,
): ISolarCalcResult | null {
  const panel: ICalcPanel | undefined =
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
  // 6 needs both voltages; without them the check is skipped (and said).
  const perString =
    inverter && inverter.vmax !== null && panel.voc !== null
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
  ].filter((line): line is IStockNeed => Boolean(line));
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
  [panel.voc === null && panel, inverter?.vmax === null && inverter]
    .filter((item): item is ICalcPanel | ICalcInverter => Boolean(item))
    .forEach((item) =>
      warnings.push({ kind: 'SPECS', productId: item.id, name: item.name }),
    );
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
