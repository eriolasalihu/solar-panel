import {
  CheckKey,
  CheckResult,
  evaluate,
  GuardLimits,
  layoutFromPanelCount,
  OfferInput,
  priceForMarginDown1,
  priceForMarginUp100,
  roundTo1000,
  stockSplit,
} from './ofertat-engine';
import { Q } from './ofertat-exact';
import { addDays } from './ofertat-format';
import {
  FIXTURES,
  fixtureInput,
  fixtureLimits,
  TODAY,
} from '../testing/ofertat-fixtures';

// Spec 13.2–13.4: rounding and exact boundaries, every check passing,
// failing and missing, "pa kufi", switched-off checks, and the routes.

/* eslint-disable @typescript-eslint/no-explicit-any */
const scenario = (name: string) =>
  FIXTURES.scenarios.find((s: any) => s.name === name);

/** 032 with the statics report loaded: all 20 pass (shkalla_0). */
const base = (): OfferInput => fixtureInput(scenario('032_statics_loaded'));

const run = (
  change: (i: OfferInput, l: GuardLimits) => void = () => undefined,
) => {
  const input = base();
  const limits = fixtureLimits();
  change(input, limits);
  return evaluate(input, limits);
};

const resultOf = (r: ReturnType<typeof run>, key: CheckKey) =>
  r.checks.find((c) => c.key === key)?.result;

const lineOf = (i: OfferInput, key: string) =>
  i.lines.find((l) => l.key === key)!;

describe('ofertat engine · rounding (13.2)', () => {
  it('standard and passing price round up to €100, floor down to €1', () => {
    expect(priceForMarginUp100(34046088, 2300)).toBe(44220000);
    expect(priceForMarginUp100(34046088, 2000)).toBe(42560000);
    expect(priceForMarginDown1(34046088, 1200)).toBe(38688700);
    // Already a whole €100: stays.
    expect(priceForMarginUp100(8000000, 2000)).toBe(10000000);
  });

  it('rounds a price to €1,000', () => {
    expect(roundTo1000(44220000)).toBe(44200000);
    expect(roundTo1000(44250000)).toBe(44300000);
  });

  it('a margin of exactly 20.0% passes', () => {
    // cost €340,460.88 ÷ 0.8 = €425,576.10 exactly.
    const r = run((i) => (i.typedPriceCents = 42557610));
    expect(r.price.margin!.eq(Q.frac(1, 5))).toBe(true);
    expect(resultOf(r, 'A2_margin')).toBe('kalon');
    // One cent less fails.
    const r2 = run((i) => (i.typedPriceCents = 42557609));
    expect(resultOf(r2, 'A2_margin')).toBe('deshton');
  });

  it.each([
    [550, '1.10'],
    [650, '1.30'],
  ])('DC/AC of exactly %s W → %s passes', (pmax, dcac) => {
    const r = run((i) => {
      i.strings = 20;
      i.panelsPerString = 10;
      i.panel!.pmaxW = pmax;
      i.inverter!.pacKw = 100;
      i.inverters = 1;
    });
    expect(r.system.dcac!.eq(dcac)).toBe(true);
    expect(resultOf(r, 'C1_dcac')).toBe('kalon');
  });

  it('a string Voc exactly at the inverter maximum passes', () => {
    const at = run((i) => (i.inverter!.vdcMaxV = '1029.6'));
    expect(resultOf(at, 'C2_voc_cold')).toBe('kalon');
    const over = run((i) => (i.inverter!.vdcMaxV = '1029.5'));
    expect(resultOf(over, 'C2_voc_cold')).toBe('bllokon');
  });

  it('the instalments always add up to the price', () => {
    const r = run((i) => (i.typedPriceCents = 33333333));
    const sum = r.price.instalmentsCents.reduce((a, b) => a + b, 0);
    expect(sum).toBe(33333333);
  });
});

type Case = [
  CheckKey,
  string,
  (i: OfferInput, l: GuardLimits) => void,
  CheckResult,
];

// Every check: one failing case and, where data can be missing, a Mungon
// case. The passing case of each is the base itself (all 20 pass).
const CASES: Case[] = [
  [
    'A1_price_per_wp',
    'under the band',
    (i) => (i.typedPriceCents = 38000000),
    'deshton',
  ],
  [
    'A1_price_per_wp',
    'no panel power',
    (i) => (i.panel!.pmaxW = null),
    'mungon',
  ],
  ['A2_margin', 'under 20%', (i) => (i.targetMarginBp = 1900), 'deshton'],
  [
    'A2_margin',
    'a line without cost',
    (i) => (lineOf(i, 'design').unitCostCents = null),
    'mungon',
  ],
  ['A3_discount', 'above 8%', (i) => (i.typedPriceCents = 40000000), 'deshton'],
  [
    'A4_value',
    'above €500,000',
    (_i, l) => (l.valueLevel1Cents = 40000000),
    'mbi_kufi',
  ],
  [
    'A5_full_cost',
    'a line without cost',
    (i) => (lineOf(i, 'design').unitCostCents = null),
    'mungon',
  ],
  [
    'A5_full_cost',
    'estimates with effect warn',
    (_i, l) => (l.estimateEffect = 'warn'),
    'verejtje',
  ],
  [
    'A6_cost_age',
    'panels 46 days old',
    (i) => (lineOf(i, 'panels').costDate = addDays(TODAY, -46)),
    'verejtje',
  ],
  [
    'A6_cost_age',
    'panel cost without a date',
    (i) => (lineOf(i, 'panels').costDate = null),
    'mungon',
  ],
  [
    'A7_advance',
    'advance 10%',
    (i) => (i.paymentPlanBp = [1000, 6000, 3000]),
    'deshton',
  ],
  ['A7_advance', 'no payment plan', (i) => (i.paymentPlanBp = []), 'mungon'],
  ['A8_validity', '45 days', (i) => (i.validityDays = 45), 'deshton'],
  ['A9_reserve', 'reserve 2%', (i) => (i.reserveBp = 200), 'deshton'],
  [
    'B1_cost_groups',
    'montim removed',
    (i) => (i.lines = i.lines.filter((l) => l.groupKey !== 'montim')),
    'mungon',
  ],
  [
    'B1_cost_groups',
    'excluded without a note',
    (i) => (lineOf(i, 'installation').excluded = true),
    'mungon',
  ],
  [
    'B2_quantities',
    'cable 6% off the recipe',
    (i) => (lineOf(i, 'dc_cable').qtyHand = 16161),
    'verejtje',
  ],
  [
    'B3_documents',
    'statics report missing',
    (i) => (i.documents.statics_report = false),
    'mungon',
  ],
  ['C1_dcac', '8 inverters', (i) => (i.inverters = 8), 'deshton'],
  ['C1_dcac', 'no inverter power', (i) => (i.inverter!.pacKw = null), 'mungon'],
  ['C2_voc_cold', '20 per string', (i) => (i.panelsPerString = 20), 'bllokon'],
  ['C2_voc_cold', 'no Voc', (i) => (i.panel!.vocV = null), 'mungon'],
  ['C3_mppt', 'MPPT max 850 V', (i) => (i.inverter!.mpptMaxV = 850), 'bllokon'],
  ['C3_mppt', 'no Vmp', (i) => (i.panel!.vmpV = null), 'mungon'],
  [
    'C4_current',
    'Imax 30 A',
    (i) => (i.inverter!.imaxPerMpptA = 30),
    'bllokon',
  ],
  ['C4_current', 'no Isc', (i) => (i.panel!.iscA = null), 'mungon'],
  [
    'C5_inputs',
    '1 input per MPPT',
    (i) => (i.inverter!.inputsPerMppt = 1),
    'bllokon',
  ],
  [
    'C5_inputs',
    'no input count',
    (i) => (i.inverter!.inputsPerMppt = null),
    'mungon',
  ],
  ['C6_grid', 'consent 600 kW', (i) => (i.gridConsentKw = 600), 'deshton'],
  ['C6_grid', 'no consent', (i) => (i.gridConsentKw = null), 'mungon'],
  ['C7_yield', '4% over PVGIS', (i) => (i.promisedKwhKwp = 1352), 'deshton'],
  ['C7_yield', 'no PVGIS', (i) => (i.pvgisKwhKwp = null), 'mungon'],
  [
    'C8_mount',
    'sandwich clamps on trapezoidal',
    (i) => (i.roofType = 'llamarine_trapezoidale'),
    'bllokon',
  ],
  [
    'C8_mount',
    'pair not in the matrix',
    (i) => (i.mountRoofMatrix = []),
    'mungon',
  ],
];

describe('ofertat engine · each check (13.3)', () => {
  it('the base passes all 20', () => {
    const r = run();
    expect(r.checks.every((c) => c.result === 'kalon')).toBe(true);
    expect(r.summary.route).toBe('shkalla_0');
  });

  it.each(CASES)('%s · %s → %s', (key, _what, change, expected) => {
    const r = run(change);
    const c = r.checks.find((x) => x.key === key)!;
    expect(c.result).toBe(expected);
    expect(c.message).not.toBe('');
  });

  it('a margin exactly 5% off the recipe passes B2', () => {
    // dc_cable recipe 15,246 m; +5% = 16,008.3.
    const r = run((i) => (lineOf(i, 'dc_cable').qtyHand = '16008.3'));
    expect(resultOf(r, 'B2_quantities')).toBe('kalon');
  });

  it('a group excluded in writing passes B1', () => {
    const r = run((i) => {
      lineOf(i, 'installation').excluded = true;
      lineOf(i, 'installation').exclusionNote = 'Montimin e bën klienti';
    });
    expect(resultOf(r, 'B1_cost_groups')).toBe('kalon');
  });

  it('A1 below half the band says it looks like a typo', () => {
    const r = run((i) => (i.typedPriceCents = 4422000));
    const a1 = r.checks.find((c) => c.key === 'A1_price_per_wp')!;
    expect(a1.message).toContain('Duket si gabim shtypi.');
  });

  it('A2 offers the passing price as its fix', () => {
    const r = run((i) => (i.targetMarginBp = 1900));
    const a2 = r.checks.find((c) => c.key === 'A2_margin')!;
    expect(a2.fix).toEqual({
      kind: 'set_price',
      value: 42560000,
      label: 'Vendos çmimin €425,600',
    });
  });

  it('C2 offers the longest string that fits', () => {
    const r = run((i) => (i.panelsPerString = 20));
    expect(r.checks.find((c) => c.key === 'C2_voc_cold')!.fix?.value).toBe(19);
  });

  it('a missing datasheet value names it', () => {
    const r = run((i) => (i.panel!.vocV = null));
    expect(r.checks.find((c) => c.key === 'C2_voc_cold')!.message).toBe(
      'Mungon Voc në fletën teknike të PNL-580N.',
    );
  });

  it('C8 on the ground passes only with a ground mount type', () => {
    const toke = (mount: string) =>
      run((i, l) => {
        i.projectType = 'toke';
        i.mountType = mount;
        i.roofType = null;
        l.groundMountTypes = ['struktura_toke'];
      });
    expect(resultOf(toke('struktura_toke'), 'C8_mount')).toBe('kalon');
    expect(resultOf(toke('kapese_panel_sandwich'), 'C8_mount')).toBe('bllokon');
  });

  it('an effect set in Kufijtë changes what a failure does', () => {
    const r = run((i, l) => {
      i.inverters = 8;
      l.effects.C1_dcac = 'block';
    });
    expect(resultOf(r, 'C1_dcac')).toBe('bllokon');
    expect(r.summary.route).toBe('bllokuar');
  });
});

describe('ofertat engine · empty and switched-off limits (A-5)', () => {
  it('an empty limit gives pa kufi and is not a pass', () => {
    const r = run((_i, l) => (l.marginMinBp = null));
    expect(resultOf(r, 'A2_margin')).toBe('pa_kufi');
    expect(r.summary.total).toBe(20);
    expect(r.summary.pass).toBe(19);
    expect(r.summary.noLimit).toBe(1);
    expect(r.summary.route).toBe('shkalla_0');
  });

  it('a switched-off check is not counted: 19 of 19', () => {
    const r = run((i, l) => {
      i.promisedKwhKwp = 1500;
      l.off = ['C7_yield'];
    });
    expect(resultOf(r, 'C7_yield')).toBeUndefined();
    expect(r.summary.total).toBe(19);
    expect(r.summary.pass).toBe(19);
    expect(r.summary.route).toBe('shkalla_0');
  });
});

describe('ofertat engine · routes (13.4)', () => {
  it('blocked beats level 2', () => {
    const r = run((i) => {
      i.panelsPerString = 20;
      i.typedPriceCents = 30000000;
    });
    expect(r.summary.route).toBe('bllokuar');
  });

  it('level 2 beats level 1', () => {
    const r = run((i) => {
      i.typedPriceCents = 38000000;
      i.gridConsentKw = null;
    });
    expect(r.summary.route).toBe('shkalla_2');
  });

  it('a price above the level-2 value needs both owners', () => {
    const r = run((_i, l) => {
      l.valueLevel1Cents = 30000000;
      l.valueLevel2Cents = 40000000;
    });
    expect(r.summary.route).toBe('shkalla_2');
  });

  it('a Vërejtje alone gives shkalla_0', () => {
    const r = run((i) => (lineOf(i, 'panels').costDate = addDays(TODAY, -60)));
    expect(r.summary.warning).toBe(1);
    expect(r.summary.route).toBe('shkalla_0');
    expect(r.summary.pdfUnlocked).toBe(true);
  });

  it('A4 above the value limit alone gives shkalla_1', () => {
    const r = run((_i, l) => (l.valueLevel1Cents = 40000000));
    expect(r.summary.overValue).toBe(true);
    expect(r.summary.fail + r.summary.missing + r.summary.block).toBe(0);
    expect(r.summary.route).toBe('shkalla_1');
  });

  it('a margin under the floor is not level 2 when the cost is incomplete', () => {
    const r = run((i) => {
      i.typedPriceCents = 38000000;
      lineOf(i, 'design').unitCostCents = null;
    });
    expect(resultOf(r, 'A2_margin')).toBe('mungon');
    expect(r.summary.route).toBe('shkalla_1');
  });
});

describe('ofertat engine · opening from a panel count (6.1)', () => {
  const limits = fixtureLimits();
  const i = base();

  it('1,386 panels → 77 strings of 18, 7 inverters', () => {
    expect(layoutFromPanelCount(1386, i.panel, i.inverter, limits)).toEqual({
      strings: 77,
      panelsPerString: 18,
      inverters: 7,
      leftOut: 0,
    });
  });

  it('a count that does not divide leaves panels out', () => {
    expect(
      layoutFromPanelCount(1390, i.panel, i.inverter, limits)?.leftOut,
    ).toBe(4);
  });

  it('without the datasheet values it cannot propose', () => {
    expect(
      layoutFromPanelCount(
        1386,
        { ...i.panel!, vocV: null },
        i.inverter,
        limits,
      ),
    ).toBeNull();
  });
});

describe('ofertat engine · stock (6.8)', () => {
  it('splits a need into stock, shipment and order', () => {
    expect(stockSplit(1386, 1240, 146)).toEqual({
      inStock: 1240,
      fromShipment: 146,
      toOrder: 0,
    });
    expect(stockSplit(1386, 1000, 86)).toEqual({
      inStock: 1000,
      fromShipment: 86,
      toOrder: 300,
    });
    expect(stockSplit(10, 0, 0)).toEqual({
      inStock: 0,
      fromShipment: 0,
      toOrder: 10,
    });
  });
});
