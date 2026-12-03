import { readFileSync } from 'fs';
import { join } from 'path';
import {
  CostGroupDef,
  GuardLimits,
  LineInput,
  OfferInput,
} from '../shared/ofertat-engine';
import { Q } from '../shared/ofertat-exact';
import { addDays } from '../shared/ofertat-format';

// docs/ofertat/fixtures.json as engine input: the demo limits, panel,
// inverter and recipe, and each scenario as an OfferInput. Tests only.

/* eslint-disable @typescript-eslint/no-explicit-any */
export const FIXTURES = JSON.parse(
  readFileSync(
    join(__dirname, '../../../../../../docs/ofertat/fixtures.json'),
    'utf8',
  ),
);

export const TODAY = '2026-12-02';
export const cents = (eur: number) => Q.of(eur).mul(100).roundInt();
export const bp = (pctValue: number) => Q.of(pctValue).mul(100).roundInt();

/** Spec 6.6, kulm column. */
export const KULM_GROUPS: CostGroupDef[] = [
  ['panele', 'Panele', 'duhet'],
  ['invertore', 'Invertorë', 'duhet'],
  ['konstruksion', 'Konstruksion', 'duhet'],
  ['kabllo_dc', 'Kabllo DC', 'duhet'],
  ['kabllo_ac', 'Kabllo AC', 'duhet'],
  ['mbrojtje_tokezim', 'Mbrojtje dhe tokëzim', 'duhet'],
  ['monitorim', 'Monitorim', 'duhet'],
  ['montim', 'Montim', 'duhet'],
  ['transport_dogane', 'Transport dhe doganë', 'duhet'],
  ['projektim_leje', 'Projektim dhe leje', 'duhet'],
  ['trafostacion_tm', 'Trafostacion dhe linjë TM', 'sipas_rastit'],
  ['vinc_siguri', 'Vinç dhe siguri në lartësi', 'sipas_rastit'],
].map(([key, label, required]) => ({ key, label, required }) as CostGroupDef);

export function fixtureLimits(): GuardLimits {
  const k = FIXTURES.rules.kulm;
  const a = FIXTURES.rules.approval;
  return {
    wpMinEur: k.wp_min,
    wpMaxEur: k.wp_max,
    marginMinBp: bp(k.margin_min_pct),
    marginFloorBp: bp(k.margin_floor_pct),
    discountMaxBp: bp(k.discount_max_pct),
    valueLevel1Cents: cents(a.level1_above_eur),
    valueLevel2Cents: cents(a.level2_above_eur),
    advanceMinBp: bp(k.advance_min_pct),
    validityMaxDays: k.validity_max_days,
    reserveMinBp: bp(k.reserve_min_pct),
    costAgeMaxDays: k.cost_age_max_days,
    qtyToleranceBp: bp(k.qty_tolerance_pct),
    dcacMin: k.dcac_min,
    dcacMax: k.dcac_max,
    dcacTarget: k.dcac_target,
    tminC: k.tmin_c,
    tcellMaxC: k.tcell_max_c,
    iscSafety: k.isc_safety,
    bifacialGainPct: k.bifacial_gain_pct,
    pvgisToleranceBp: bp(k.pvgis_tolerance_pct),
    // The reference screens show the grid consent as uploaded ("ngarkuar
    // 12 Nën"); the fixtures vary only the statics report (see the build
    // report).
    requiredDocuments: ['statics_report', 'grid_consent'],
    groundMountTypes: [],
    estimateEffect: 'none',
    off: [],
    effects: {},
  };
}

export function fixtureInput(s: any): OfferInput {
  const i = s.input;
  const p = FIXTURES.panel;
  const v = FIXTURES.inverter;
  const recipe = FIXTURES.recipe;
  const lines: LineInput[] = i.lines
    ? i.lines.map((l: any) => ({
        key: l.key,
        groupKey: l.group,
        label: l.key,
        basis: null,
        factor: null,
        qtyHand: l.qty,
        unitCostCents: cents(l.unit_cost),
        costSource: l.cost_source ?? 'purchase',
        costDate:
          l.group === 'panele' && i.panel_cost_age_days
            ? addDays(TODAY, -i.panel_cost_age_days)
            : TODAY,
      }))
    : recipe.lines.map((l: any) => ({
        key: l.key,
        groupKey: l.group,
        label: l.key,
        basis: l.basis,
        factor: l.factor,
        qtyHand: null,
        unitCostCents: cents(l.unit_cost),
        costSource: l.cost_source ?? 'purchase',
        costDate: TODAY,
      }));
  return {
    projectType: 'kulm',
    strings: i.strings,
    panelsPerString: i.panels_per_string,
    inverters: i.inverters,
    panel: {
      label: p.code,
      pmaxW: p.pmax_w,
      vocV: p.voc_v,
      vmpV: p.vmp_v,
      iscA: p.isc_a,
      betaVocPctC: p.beta_voc_pct_c,
      gammaPmaxPctC: p.gamma_pmax_pct_c,
      bifacial: p.bifacial,
    },
    inverter: {
      label: v.code,
      pacKw: v.pac_kw,
      vdcMaxV: v.vdc_max_v,
      mpptMinV: v.mppt_min_v,
      mpptMaxV: v.mppt_max_v,
      mpptCount: v.mppt_count,
      inputsPerMppt: v.inputs_per_mppt,
      imaxPerMpptA: v.imax_per_mppt_a,
    },
    lines,
    reserveBp: bp(i.reserve_pct ?? recipe.reserve_pct),
    targetMarginBp: bp(
      i.target_margin_pct ?? FIXTURES.rules.approval.standard_margin_pct,
    ),
    typedPriceCents:
      i.typed_price === null || i.typed_price === undefined
        ? null
        : cents(i.typed_price),
    standardMarginBp: bp(FIXTURES.rules.approval.standard_margin_pct),
    vatBp: 1800,
    paymentPlanBp: i.payment_plan.map(bp),
    validityDays: i.validity_days,
    promisedKwhKwp: i.promised_kwh_kwp,
    pvgisKwhKwp: i.pvgis_kwh_kwp,
    gridConsentKw: i.grid_consent_kw,
    documents: { statics_report: i.statics_report_loaded, grid_consent: true },
    mountType: i.mount_type,
    roofType: i.roof_type,
    mountRoofMatrix: FIXTURES.mount_roof_matrix.map((r: any) => ({
      mountType: r.mount_type,
      roofType: r.roof_type,
      allowed: r.allowed,
    })),
    costGroups: KULM_GROUPS,
    today: TODAY,
  };
}
