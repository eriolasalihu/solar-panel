/*
 * The engineer's blueprint (docs/terreni-toke/blueprint-toke.json) as
 * TypeScript: its JSON shape, the engine template built from it, and the
 * Albanian labels both apps show. No imports but the engine types.
 *
 * Canonical copy: apps/api/src/modules/terreni/shared/terreni-blueprint.ts
 * Identical copy:  apps/web/src/features/terreni/shared/terreni-blueprint.ts
 */

import type {
  EngineTemplate,
  PhaseStatus,
  ProposalStatus,
  Section,
  StepKind,
} from './terreni-progress';

// ---------- The JSON file, field by field ----------

export interface BlueprintUnit {
  code: string; // "tabela", "m", "pila", "inverterë", "panele", "copë"
  label?: string; // phases only: "tabela të përfunduara"
  quantityKey: string; // key in the project's quantities
}

export interface BlueprintOption {
  key: string; // "kontejneri" | "rrethoja" | "trafostacioni"
  label: string;
  documentNote: string;
}

export interface BlueprintSection {
  key: Section;
  label: string;
  subtitle: string;
  description: string;
}

export interface BlueprintStep {
  code: string;
  nr: string;
  ref: string;
  sort: number;
  title: string;
  shortTitle: string | null;
  description: string | null;
  kind: StepKind;
  unit: Pick<BlueprintUnit, 'code' | 'quantityKey'> | null;
  isEngineerCheck: boolean;
  isEditableSlot: boolean;
  documentNote: string | null;
  optionKey: string | null;
  descriptionIsProposal: boolean;
}

export interface BlueprintCheck {
  sort: number;
  text: string;
  isProposal: boolean;
}

export interface BlueprintResult {
  name: string;
  isProposal: boolean;
}

export interface BlueprintPhase {
  code: string;
  section: Section;
  nr: string;
  ref: string;
  sort: number;
  title: string;
  shortTitle: string;
  subtitle: string | null;
  documentNote: string | null;
  optionKey: string | null;
  responsibleDefault: string | null;
  responsibleIsProposal: boolean;
  unit: BlueprintUnit | null;
  sequential: boolean;
  isGate: boolean;
  steps: BlueprintStep[];
  engineerChecks: BlueprintCheck[];
  results: BlueprintResult[];
  risks: string[];
  dependsOn: string[];
  enables: string[];
  documentRemark: string | null;
}

export interface BlueprintJson {
  schemaVersion: number;
  template: {
    code: string; // "toke-v1"
    projectType: 'toke';
    name: string;
    source: string;
    createdFrom: string;
  };
  options: BlueprintOption[];
  sections: BlueprintSection[];
  quantityKeys: string[];
  phases: BlueprintPhase[];
}

// ---------- Counts the pack promises (checked by the seed and the tests) ----------

export const BLUEPRINT_COUNTS = { phases: 19, steps: 51, checks: 51 } as const;

/** A stable id for a template check when there is no database row (mock, tests). */
export const syntheticCheckId = (phaseSort: number, checkSort: number) =>
  phaseSort * 100 + checkSort;

/**
 * The engine template from the JSON. `checkId` maps a check to the id its
 * project rows use (the database id on the server); default: synthetic.
 * `checkStatus` is the decided status of each check (default: the JSON's
 * isProposal -> propozim).
 */
export function templateFromBlueprint(
  json: BlueprintJson,
  checkId: (
    phaseCode: string,
    phaseSort: number,
    checkSort: number,
  ) => number = (_c, p, s) => syntheticCheckId(p, s),
  checkStatus: (phaseCode: string, checkSort: number) => ProposalStatus = () =>
    'propozim',
): EngineTemplate {
  return {
    quantityKeys: [...json.quantityKeys],
    optionKeys: json.options.map((o) => o.key),
    phases: json.phases.map((p) => ({
      code: p.code,
      section: p.section,
      sort: p.sort,
      nr: p.nr,
      shortTitle: p.shortTitle,
      unitCode: p.unit?.code ?? null,
      unitLabel: p.unit?.label ?? null,
      unitQuantityKey: p.unit?.quantityKey ?? null,
      isSequential: p.sequential,
      isGate: p.isGate,
      optionKey: p.optionKey,
      steps: p.steps.map((s) => ({
        code: s.code,
        sort: s.sort,
        kind: s.kind,
        unitCode: s.unit?.code ?? null,
        unitQuantityKey: s.unit?.quantityKey ?? null,
        optionKey: s.optionKey,
      })),
      checks: p.engineerChecks.map((c) => ({
        id: checkId(p.code, p.sort, c.sort),
        sort: c.sort,
        status: checkStatus(p.code, c.sort),
      })),
    })),
  };
}

/** The phase a step code belongs to: "F3.1" -> "F3". */
export const phaseCodeOf = (stepCode: string) =>
  stepCode.split('.')[0] ?? stepCode;

// ---------- Labels (Albanian, as in the prototype) ----------

export type MountTypeCode = 'TOKE' | 'KULM' | 'FABRIKE' | 'SHTEPI';

export const MOUNT_TYPE_LABELS: Record<MountTypeCode, string> = {
  TOKE: 'Në tokë',
  KULM: 'Në kulm',
  FABRIKE: 'Në kulm · fabrikë',
  SHTEPI: 'Në kulm · shtëpi',
};

/** Shown on every non-ground project instead of phases. */
export const ROOF_NOTICE = 'Fazat për kulme: në përgatitje';

export const PHASE_STATUS_LABELS: Record<PhaseStatus | 'vonese', string> = {
  kryer: 'E kryer',
  ne_pune: 'Në punë',
  planifikuar: 'E planifikuar',
  nuk_aplikohet: 'Nuk aplikohet',
  vonese: 'Me vonesë',
};

export type ReportStatusCode = 'SENT' | 'APPROVED' | 'REJECTED';

export const REPORT_STATUS_LABELS: Record<ReportStatusCode, string> = {
  SENT: 'Dërguar',
  APPROVED: 'Miratuar',
  REJECTED: 'Refuzuar',
};

export const PROPOSAL_TAG = 'Propozim';
export const CONTROL_TAG = 'Kontroll';

/** The report deadline the "Ende pa raport sot" banner refers to. */
export const REPORT_DEADLINE = '17:00';

/** Albanian month names, short and long (date-fns 'sq' is not loaded). */
export const MONTHS_SHORT = [
  'jan',
  'shk',
  'mar',
  'pri',
  'maj',
  'qer',
  'kor',
  'gush',
  'sht',
  'tet',
  'nën',
  'dhj',
];
export const MONTHS_LONG = [
  'janar',
  'shkurt',
  'mars',
  'prill',
  'maj',
  'qershor',
  'korrik',
  'gusht',
  'shtator',
  'tetor',
  'nëntor',
  'dhjetor',
];

/** "2026-11-09" -> "9 nën" / "9 nën 2026". */
export const formatDay = (iso: string | null | undefined, withYear = false) => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS_SHORT[(m ?? 1) - 1]}${withYear ? ' ' + y : ''}`;
};

/** The project timezone every report_date is read in. */
export const PROJECT_TIMEZONE = 'Europe/Belgrade';

export const DEFAULT_WORKDAYS = [1, 2, 3, 4, 5, 6];
