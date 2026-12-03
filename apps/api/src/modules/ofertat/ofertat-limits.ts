import { GuardEffect, GuardRule, GuardScope } from '@prisma/client';
import {
  CheckKey,
  DocumentKind,
  Effect,
  GuardLimits,
  ProjectType,
} from './shared/ofertat-engine';
import { Q } from './shared/ofertat-exact';

// Every limit of the guard (rule A-2): one row per key and project type in
// GuardRule, the latest validFrom wins. This file says what each key means
// and how the rows become the engine's GuardLimits. Pure: no database.

export type LimitTab = 'commercial' | 'technical';
export type LimitFields = 'range' | 'min' | 'max' | 'value' | 'none';

export interface LimitDef {
  key: string;
  /** The check this row switches on/off and gives an effect to. */
  check: CheckKey | null;
  label: string;
  /** Text shown in place of number fields ("nën tensionin maksimal…"). */
  note?: string;
  tab: LimitTab;
  /** One value for kulm and one for tokë, or one for both. */
  perType: boolean;
  fields: LimitFields;
  unit: string;
  /** Effects that may be chosen for the check (empty: fixed or none). */
  effects: GuardEffect[];
}

const ALL_EFFECTS: GuardEffect[] = ['WARN', 'APPROVE', 'BLOCK'];

/** In the order of the screens (Kufijte.dc.html, Katalogu.dc.html). */
export const LIMIT_DEFS: LimitDef[] = [
  {
    key: 'A1_price_per_wp',
    check: 'A1_price_per_wp',
    label: 'Çmimi për Wp në €, nga – deri',
    tab: 'commercial',
    perType: true,
    fields: 'range',
    unit: 'EUR/Wp',
    effects: ['WARN', 'APPROVE'],
  },
  {
    key: 'A2_margin',
    check: 'A2_margin',
    label: 'Marzha më e ulët',
    tab: 'commercial',
    perType: true,
    fields: 'min',
    unit: '%',
    effects: ['WARN', 'APPROVE'],
  },
  {
    key: 'A2_margin_floor',
    check: null,
    label: 'Dyshemeja e marzhës',
    note: 'Të dy pronarët',
    tab: 'commercial',
    perType: true,
    fields: 'min',
    unit: '%',
    effects: [],
  },
  {
    key: 'A3_discount',
    check: 'A3_discount',
    label: 'Zbritja më e lartë',
    tab: 'commercial',
    perType: true,
    fields: 'max',
    unit: '%',
    effects: ['WARN', 'APPROVE'],
  },
  {
    key: 'A7_advance',
    check: 'A7_advance',
    label: 'Avansi më i ulët',
    tab: 'commercial',
    perType: true,
    fields: 'min',
    unit: '%',
    effects: ['WARN', 'APPROVE'],
  },
  {
    key: 'A8_validity',
    check: 'A8_validity',
    label: 'Vlefshmëria më e gjatë',
    tab: 'commercial',
    perType: true,
    fields: 'max',
    unit: 'ditë',
    effects: ['WARN', 'APPROVE'],
  },
  {
    key: 'A9_reserve',
    check: 'A9_reserve',
    label: 'Rezerva për rreziqe, së paku',
    tab: 'commercial',
    perType: true,
    fields: 'min',
    unit: '%',
    effects: ['WARN', 'APPROVE'],
  },
  {
    key: 'A6_cost_age',
    check: 'A6_cost_age',
    label: 'Mosha e kostos, panele dhe invertorë',
    tab: 'commercial',
    perType: true,
    fields: 'max',
    unit: 'ditë',
    effects: ['WARN', 'APPROVE'],
  },
  {
    key: 'A4_value',
    check: 'A4_value',
    label: 'Vlera e ofertës',
    note: 'Kufijtë e vlerës janë te shkallët e miratimit',
    tab: 'commercial',
    perType: false,
    fields: 'none',
    unit: 'EUR',
    effects: [],
  },
  {
    key: 'A5_full_cost',
    check: 'A5_full_cost',
    label: 'Kosto e plotë',
    note: 'Çdo rresht me kosto',
    tab: 'commercial',
    perType: false,
    fields: 'none',
    unit: '',
    effects: [],
  },

  {
    key: 'C1_dcac',
    check: 'C1_dcac',
    label: 'Raporti DC/AC',
    tab: 'technical',
    perType: false,
    fields: 'range',
    unit: '',
    effects: ALL_EFFECTS,
  },
  {
    key: 'C1_dcac_target',
    check: null,
    label: 'Raporti DC/AC i synuar',
    note: 'Për invertorët e sugjeruar',
    tab: 'technical',
    perType: false,
    fields: 'value',
    unit: '',
    effects: [],
  },
  {
    key: 'C2_voc_cold',
    check: 'C2_voc_cold',
    label: 'Tensioni i vargut në të ftohtë',
    note: 'nën tensionin maksimal të invertorit',
    tab: 'technical',
    perType: false,
    fields: 'none',
    unit: 'V',
    effects: ALL_EFFECTS,
  },
  {
    key: 'C3_mppt',
    check: 'C3_mppt',
    label: 'Dritarja MPPT',
    note: 'brenda dritares në 70 °C dhe në të ftohtë',
    tab: 'technical',
    perType: false,
    fields: 'none',
    unit: 'V',
    effects: ALL_EFFECTS,
  },
  {
    key: 'C4_current',
    check: 'C4_current',
    label: 'Rryma për MPPT',
    note: 'sipas fletës teknike të invertorit',
    tab: 'technical',
    perType: false,
    fields: 'none',
    unit: 'A',
    effects: ALL_EFFECTS,
  },
  {
    key: 'C4_isc_safety',
    check: null,
    label: 'Faktori i sigurisë për rrymën',
    tab: 'technical',
    perType: false,
    fields: 'value',
    unit: '×',
    effects: [],
  },
  {
    key: 'C4_bifacial_gain',
    check: null,
    label: 'Fitimi i anës së pasme (bifacial)',
    tab: 'technical',
    perType: false,
    fields: 'value',
    unit: '%',
    effects: [],
  },
  {
    key: 'C5_inputs',
    check: 'C5_inputs',
    label: 'Hyrjet e invertorit',
    note: 'sipas fletës teknike të invertorit',
    tab: 'technical',
    perType: false,
    fields: 'none',
    unit: '',
    effects: ALL_EFFECTS,
  },
  {
    key: 'C6_grid',
    check: 'C6_grid',
    label: 'Fuqia AC dhe kyçja',
    note: 'deri te fuqia në pëlqimin për kyçje',
    tab: 'technical',
    perType: false,
    fields: 'none',
    unit: 'kW',
    effects: ALL_EFFECTS,
  },
  {
    key: 'C7_yield',
    check: 'C7_yield',
    label: 'Prodhimi i premtuar',
    note: 'mbi PVGIS',
    tab: 'technical',
    perType: false,
    fields: 'max',
    unit: '%',
    effects: ALL_EFFECTS,
  },
  {
    key: 'C8_mount',
    check: 'C8_mount',
    label: 'Montimi dhe kulmi',
    note: 'sipas tabelës së përputhjes montim – kulm',
    tab: 'technical',
    perType: false,
    fields: 'none',
    unit: '',
    effects: ALL_EFFECTS,
  },
  {
    key: 'B2_quantities',
    check: 'B2_quantities',
    label: 'Sasitë kundrejt recetës',
    note: 'dallim mbi',
    tab: 'technical',
    perType: false,
    fields: 'max',
    unit: '%',
    effects: ['WARN', 'APPROVE'],
  },
  {
    key: 'B1_cost_groups',
    check: 'B1_cost_groups',
    label: 'Grupet e kostos',
    note: 'sipas tabelës së grupeve',
    tab: 'technical',
    perType: false,
    fields: 'none',
    unit: '',
    effects: [],
  },
  {
    key: 'B3_documents',
    check: 'B3_documents',
    label: 'Dokumentet',
    note: 'sipas listës së dokumenteve',
    tab: 'technical',
    perType: false,
    fields: 'none',
    unit: '',
    effects: [],
  },
  {
    key: 'C_tmin',
    check: null,
    label: 'Temperatura më e ulët',
    tab: 'technical',
    perType: false,
    fields: 'value',
    unit: '°C',
    effects: [],
  },
  {
    key: 'C_tcell_max',
    check: null,
    label: 'Më e larta e qelizës',
    tab: 'technical',
    perType: false,
    fields: 'value',
    unit: '°C',
    effects: [],
  },
];

export const limitDef = (key: string) => LIMIT_DEFS.find((d) => d.key === key);

/** The effect labels of the screens. */
export const EFFECT_LABELS: Record<GuardEffect, string> = {
  WARN: 'Vetëm vërejtje',
  APPROVE: 'Kërkon miratim',
  BLOCK: 'Bllokon',
};

export const scopeOf = (type: ProjectType): GuardScope =>
  type === 'kulm' ? 'KULM' : 'TOKE';

/**
 * The rows in force now: per (key, scope) the latest validFrom that has
 * started (ties: the later row).
 */
export function currentRules(rows: GuardRule[], at = new Date()): GuardRule[] {
  const best = new Map<string, GuardRule>();
  for (const r of rows) {
    if (r.validFrom > at) continue;
    const k = `${r.checkKey}|${r.scope}`;
    const prev = best.get(k);
    if (
      !prev ||
      r.validFrom > prev.validFrom ||
      (r.validFrom.getTime() === prev.validFrom.getTime() && r.id > prev.id)
    ) {
      best.set(k, r);
    }
  }
  return [...best.values()];
}

/** The row for a key and project type: its own scope, else ALL. */
export const ruleFor = (
  rules: GuardRule[],
  key: string,
  type: ProjectType,
): GuardRule | undefined =>
  rules.find((r) => r.checkKey === key && r.scope === scopeOf(type)) ??
  rules.find((r) => r.checkKey === key && r.scope === 'ALL');

/** The settings the engine needs (GuardSetting values, typed). */
export interface OfertatSettings {
  standardMarginBp: number;
  level1AboveCents: number;
  level2AboveCents: number;
  answerWorkingDays: number;
  costMoveToleranceBp: number;
  estimateEffect: 'none' | 'warn';
  vatBp: number;
  paymentPlans: { key: string; default?: boolean; shares: number[] }[];
  paymentTriggers: string[];
  validityDays: number;
  deliveryWeeks: { weeks: number; note: string };
  workmanshipWarrantyYears: number;
  defaultInclusions: string[];
  defaultExclusionsKulm: string[];
  defaultExclusionsToke: string[];
  offerNumberFormat: string;
  requiredDocuments: Record<ProjectType, DocumentKind[]>;
  panelsPerStringRange: { min: number; max: number };
  roofTypes: { key: string; label: string }[];
  mountTypes: { key: string; label: string; ground: boolean }[];
}

/** Spec section 11 defaults, used for any key missing in the table. */
export const DEFAULT_SETTINGS: OfertatSettings = {
  standardMarginBp: 2300,
  level1AboveCents: 50_000_000,
  level2AboveCents: 200_000_000,
  answerWorkingDays: 1,
  costMoveToleranceBp: 200,
  estimateEffect: 'none',
  vatBp: 1800,
  paymentPlans: [
    { key: '15-55-30', default: true, shares: [1500, 5500, 3000] },
    { key: '20-50-30', shares: [2000, 5000, 3000] },
    { key: '30-40-30', shares: [3000, 4000, 3000] },
  ],
  paymentTriggers: [
    'para fillimit',
    'kur materiali arrin në objekt',
    'pas përfundimit dhe dorëzimit',
  ],
  validityDays: 30,
  deliveryWeeks: { weeks: 10, note: 'nga avansi' },
  workmanshipWarrantyYears: 2,
  defaultInclusions: [],
  defaultExclusionsKulm: [],
  defaultExclusionsToke: [],
  offerNumberFormat: 'OF-{YYYY}-{NNN}',
  requiredDocuments: {
    kulm: ['statics_report', 'grid_consent'],
    toke: ['grid_consent', 'soil_study'],
  },
  panelsPerStringRange: { min: 12, max: 24 },
  roofTypes: [],
  mountTypes: [],
};

/** GuardSetting key ↔ OfertatSettings field. */
export const SETTING_KEYS: Record<keyof OfertatSettings, string> = {
  standardMarginBp: 'standard_margin_bp',
  level1AboveCents: 'level1_above_cents',
  level2AboveCents: 'level2_above_cents',
  answerWorkingDays: 'answer_working_days',
  costMoveToleranceBp: 'cost_move_tolerance_bp',
  estimateEffect: 'estimate_effect',
  vatBp: 'vat_bp',
  paymentPlans: 'payment_plans',
  paymentTriggers: 'payment_triggers',
  validityDays: 'validity_days',
  deliveryWeeks: 'delivery_weeks',
  workmanshipWarrantyYears: 'workmanship_warranty_years',
  defaultInclusions: 'default_inclusions',
  defaultExclusionsKulm: 'default_exclusions_kulm',
  defaultExclusionsToke: 'default_exclusions_toke',
  offerNumberFormat: 'offer_number_format',
  requiredDocuments: 'required_documents',
  panelsPerStringRange: 'panels_per_string_range',
  roofTypes: 'roof_types',
  mountTypes: 'mount_types',
};

export function settingsFrom(
  rows: { key: string; value: unknown }[],
): OfertatSettings {
  const byKey = new Map(rows.map((r) => [r.key, r.value]));
  const out = { ...DEFAULT_SETTINGS } as Record<string, unknown>;
  for (const [field, key] of Object.entries(SETTING_KEYS)) {
    if (byKey.has(key)) out[field] = byKey.get(key);
  }
  return out as unknown as OfertatSettings;
}

const pctToBp = (x: unknown) =>
  x === null || x === undefined ? null : Q.of(String(x)).mul(100).roundInt();
const num = (x: unknown) =>
  x === null || x === undefined ? null : Q.of(String(x)).roundInt();
const dec = (x: unknown) => (x === null || x === undefined ? null : String(x));

const EFFECT_TO_ENGINE: Record<GuardEffect, Effect> = {
  WARN: 'warn',
  APPROVE: 'approve',
  BLOCK: 'block',
};

/** The engine's limits for one project type, from the rows in force. */
export function limitsFor(
  rules: GuardRule[],
  settings: OfertatSettings,
  type: ProjectType,
): GuardLimits {
  const r = (key: string) => ruleFor(rules, key, type);
  const min = (key: string) => r(key)?.limitMin ?? null;
  const max = (key: string) => r(key)?.limitMax ?? null;
  const off: CheckKey[] = [];
  const effects: Partial<Record<CheckKey, Effect>> = {};
  for (const def of LIMIT_DEFS) {
    if (!def.check) continue;
    const row = r(def.key);
    if (!row) continue;
    if (!row.active) off.push(def.check);
    if (row.effect) effects[def.check] = EFFECT_TO_ENGINE[row.effect];
  }
  return {
    wpMinEur: dec(min('A1_price_per_wp')),
    wpMaxEur: dec(max('A1_price_per_wp')),
    marginMinBp: pctToBp(min('A2_margin')),
    marginFloorBp: pctToBp(min('A2_margin_floor')),
    discountMaxBp: pctToBp(max('A3_discount')),
    valueLevel1Cents: settings.level1AboveCents,
    valueLevel2Cents: settings.level2AboveCents,
    advanceMinBp: pctToBp(min('A7_advance')),
    validityMaxDays: num(max('A8_validity')),
    reserveMinBp: pctToBp(min('A9_reserve')),
    costAgeMaxDays: num(max('A6_cost_age')),
    qtyToleranceBp: pctToBp(max('B2_quantities')),
    dcacMin: dec(min('C1_dcac')),
    dcacMax: dec(max('C1_dcac')),
    dcacTarget: dec(min('C1_dcac_target')) ?? '1.2',
    tminC: dec(min('C_tmin')) ?? '-15',
    tcellMaxC: dec(min('C_tcell_max')) ?? '70',
    iscSafety: dec(min('C4_isc_safety')) ?? '1.25',
    bifacialGainPct: dec(min('C4_bifacial_gain')) ?? '0',
    pvgisToleranceBp: pctToBp(max('C7_yield')),
    requiredDocuments: settings.requiredDocuments[type] ?? [],
    groundMountTypes: settings.mountTypes
      .filter((m) => m.ground)
      .map((m) => m.key),
    estimateEffect: settings.estimateEffect,
    off,
    effects,
  };
}
