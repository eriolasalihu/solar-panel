import { CHECK_KEYS, evaluate } from './ofertat-engine';
import { Q } from './ofertat-exact';
import {
  cents,
  FIXTURES,
  fixtureInput,
  fixtureLimits,
} from '../testing/ofertat-fixtures';

// Spec 13.1: the engine against docs/ofertat/fixtures.json, to the cent and
// to the result, for all 10 scenarios.

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Decimals written in a fixture number ("35.5" → 1, "17.75" → 2). */
const decimalsOf = (x: number) => (String(x).split('.')[1] ?? '').length;

/** The value rounded as the fixture writes it equals the fixture. */
const expectShown = (actual: Q | number | null, expected: number) => {
  expect(actual).not.toBeNull();
  const q = actual instanceof Q ? actual : Q.of(actual as number);
  const dp = decimalsOf(expected);
  expect(Number(q.toFixed(dp))).toBe(expected);
};

const SCENARIOS: any[] = FIXTURES.scenarios;

describe('ofertat engine · fixtures.json', () => {
  it('has the 10 scenarios', () => {
    expect(SCENARIOS).toHaveLength(10);
  });

  describe.each(SCENARIOS.map((s) => [s.name, s]))('%s', (_name, s) => {
    const result = evaluate(fixtureInput(s), fixtureLimits());
    const e = s.expected;

    it('system', () => {
      const sys = result.system;
      const x = e.system;
      expect(sys.panels).toBe(x.modules);
      expectShown(sys.kwp, x.kwp);
      expectShown(sys.acKw, x.ac_kw);
      expectShown(sys.dcac, x.dcac);
      expectShown(sys.vocStringCold, x.voc_string_cold_v);
      expectShown(sys.vmpStringHot, x.vmp_hot_v);
      expectShown(sys.vmpStringCold, x.vmp_cold_v);
      expect(sys.maxPanelsPerString).toBe(x.max_panels_per_string);
      expect(sys.stringsPerInverter).toBe(x.strings_per_inverter);
      expectShown(sys.currentPerMppt, x.current_per_mppt_a);
      expect(sys.suggestedInverters).toBe(x.suggested_inverters);
      expectShown(sys.yieldMwh, x.yield_mwh);
    });

    if (e.lines) {
      it('lines, to the cent', () => {
        for (const line of e.lines) {
          const got = result.cost.lines.find((l) => l.key === line.key)!;
          expectShown(got.qty, line.qty);
          expect(got.costCents).toBe(cents(line.cost));
        }
      });
    }

    it('money, to the cent', () => {
      const m = e.money;
      const c = result.cost;
      const p = result.price;
      expect(c.costBeforeReserveCents).toBe(cents(m.cost_before_reserve));
      expect(c.reserveCents).toBe(cents(m.reserve));
      expect(c.costCents).toBe(cents(m.cost));
      expectShown(c.costPerWp, m.cost_per_wp);
      expect(p.standardPriceCents).toBe(cents(m.standard_price));
      expect(p.priceCents).toBe(cents(m.price));
      expectShown(p.pricePerWp, m.price_per_wp);
      expectShown(p.margin!.mul(100), m.margin_pct);
      expect(p.profitCents).toBe(cents(m.profit));
      expectShown(p.discount.mul(100), m.discount_pct);
      expect(p.passingPriceCents).toBe(cents(m.price_that_passes));
      expect(p.floorPriceCents).toBe(cents(m.floor_price));
      expectShown(
        Q.frac(c.reserveCents, c.costBeforeReserveCents).mul(100),
        m.reserve_pct_of_cost_before_reserve,
      );
      expect(p.instalmentsCents).toEqual(m.instalments.map(cents));
      expect(p.vatCents).toBe(cents(m.vat_18));
      expect(p.totalWithVatCents).toBe(cents(m.total_with_vat));
    });

    it('the 20 checks', () => {
      const got = Object.fromEntries(
        result.checks.map((c) => [c.key, c.result]),
      );
      expect(Object.keys(got).sort()).toEqual([...CHECK_KEYS].sort());
      expect(got).toEqual(e.results);
    });

    it('route and counts', () => {
      const d = e.decision;
      const sum = result.summary;
      expect(sum.route).toBe(d.route);
      expect(sum.pass).toBe(d.pass);
      expect(sum.fail).toBe(d.fail);
      expect(sum.missing).toBe(d.missing);
      expect(sum.warning).toBe(d.warning);
      expect(sum.block).toBe(d.blocked);
      expect(sum.overValue).toBe(d.over_value);
      expect(sum.pdfUnlocked).toBe(d.pdf_unlocked);
      expect(sum.total).toBe(20);
    });
  });
});
