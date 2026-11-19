/*
 * Roof projects ("Projekte në kulm", template kulm-v1): the JSON shape of
 * docs/terreni-kulm/blueprint-kulm.json, the engine template built from it,
 * and the roof's own model — fields ("Fusha A") and strings ("INV1-S03") —
 * with the order rules of SPEC-terreni-kulm §5. Pure: no database, no
 * clock, no imports but the engine types.
 *
 * Canonical copy: apps/api/src/modules/terreni/shared/terreni-kulm.ts
 * Identical copy:  apps/web/src/features/terreni/shared/terreni-kulm.ts
 */

import type {
  EngineStep,
  EngineTemplate,
  ProgressRule,
  ProposalStatus,
  Section,
  StepKind,
  Violation,
} from './terreni-progress';

export const TOKE_TEMPLATE_CODE = 'toke-v1';
export const KULM_TEMPLATE_CODE = 'kulm-v1';

/** A template that is not the ground one (missing code: ground). */
export const isRoofTemplate = (code: string | null | undefined) =>
  !!code && code !== TOKE_TEMPLATE_CODE;

// ---------- The JSON file, field by field ----------

export interface KulmStepJson {
  code: string; // "F2.1"
  nr: string; // "7.2.1"
  ref: string; // "7b.i"
  sort: number;
  title: string;
  sketchId: string;
  kind: StepKind;
  unitCode: string | null;
  unitLabel: string | null;
  unitQuantityKey: string | null;
  isEngineerCheck: boolean;
  isEditableSlot: boolean;
  isQuestion: boolean;
  conditionTag: string | null;
  questionNote: string | null;
  description: string | null;
  descriptionIsProposal: boolean;
  howToLabel: string | null;
  howTo: string[];
  howToIsProposal: boolean;
  record: string | null;
  recordIsProposal: boolean;
}

export interface KulmGuideStepJson {
  code: string; // "F1.H1"
  sort: number;
  text: string;
}

export interface KulmGuideJson {
  title: string;
  intro: string | null;
  isChecklist: boolean;
  isProposal: boolean;
  steps: KulmGuideStepJson[];
}

export interface KulmPhaseJson {
  code: string; // "F2"
  section: Section;
  nr: string; // "7.2"
  ref: string; // "7b"
  sort: number;
  title: string;
  shortTitle: string;
  subtitle: string | null;
  sketchId: string;
  why: string | null;
  whyIsProposal: boolean;
  responsibleDefault: string | null;
  responsibleIsProposal: boolean;
  reportingUnitText: string | null;
  unitCode: string | null;
  unitLabel: string | null;
  unitQuantityKey: string | null;
  progressRule: ProgressRule;
  isSequential: boolean;
  optionKey: string | null;
  safetyNote: string | null;
  questionNote: string | null;
  guideSteps: KulmGuideJson | null;
  steps: KulmStepJson[];
  checks: { sort: number; text: string; isProposal: boolean }[];
  results: { name: string; isProposal: boolean }[];
  risks: string[];
  dependsOn: string[];
  dependsOnText: string[];
  enablesText: string[];
}

export interface KulmQuantityKey {
  key: string;
  label: string;
  unit?: string;
}

export interface KulmGate {
  afterPhase: string;
  opensWhen: string[];
  isProposal: boolean;
  textOpen: string;
  textClosed: string;
}

export interface KulmParallelStep {
  code: string; // "K1"
  sort: number;
  title: string;
  when: string;
}

export interface KulmParallelTrack {
  key: string;
  title: string;
  isProposal: boolean;
  source: string;
  steps: KulmParallelStep[];
}

export interface KulmBlueprintJson {
  template: {
    code: string; // "kulm-v1"
    version: number;
    name: string;
    projectTypes: string[]; // ["kulm", "fabrike"]
    source: string;
    note: string;
  };
  sections: { id: Section; name: string; subtitle: string }[];
  options: unknown[];
  quantityKeys: KulmQuantityKey[];
  quantitiesIsProposal: boolean;
  gate: KulmGate;
  phases: KulmPhaseJson[];
  parallelTrack: KulmParallelTrack;
  demoProject: {
    name: string;
    type: string;
    today: string;
    quantities: Record<string, number>;
    fields: RoofFieldConfig[];
    stringsPerInverter: number[];
    panelsPerString: number;
  };
}

/** Counts the pack promises (checked by the seed and the tests). */
export const KULM_COUNTS = {
  phases: 13,
  steps: 41,
  checks: 54,
  guideSteps: 33,
  permitSteps: 7,
} as const;

// ---------- Engine template ----------

/**
 * The step whose quantity is the phase's: the first step for
 * `unit_first_step` (7.2 -> 7.2.1), the step on the phase's own unit for
 * `unit` (7.3 -> 7.3.1). 7.4 counts panels on the phase itself: null.
 */
export function progressStepCodeFor(phase: {
  progressRule?: string | null;
  unitQuantityKey: string | null;
  steps: Pick<EngineStep, 'code' | 'sort' | 'kind' | 'unitQuantityKey'>[];
}): string | null {
  const steps = [...phase.steps].sort((a, b) => a.sort - b.sort);
  if (phase.progressRule === 'unit_first_step') return steps[0]?.code ?? null;
  if (phase.progressRule === 'unit' && phase.unitQuantityKey) {
    return (
      steps.find(
        (s) => s.kind === 'unit' && s.unitQuantityKey === phase.unitQuantityKey,
      )?.code ?? null
    );
  }
  return null;
}

/** Guide steps of a checklist guide count as ticked steps; the others do not. */
export const guideChecklistSteps = (guide: KulmGuideJson | null) =>
  guide?.isChecklist ? guide.steps : [];

const syntheticId = (phaseSort: number, checkSort: number) =>
  phaseSort * 100 + checkSort;

/**
 * The word a quantity is printed with ("U-profila", "inverterë", "m"). The
 * pack's unitCode is the quantity key ("uprofila", "kanale_metalike"); the
 * screens and the engine's messages print a unit's code as it is (as the
 * ground template's "tabela", "m"), so the seed stores this word instead.
 */
export function unitWord(
  quantityKeys: KulmQuantityKey[],
  key: string | null,
  label?: string | null,
): string | null {
  if (!key) return null;
  if (label) return label;
  const q = quantityKeys.find((x) => x.key === key);
  return q ? (q.unit ?? q.label) : key;
}

/** The engine template from the JSON (mock, tests; the server reads the database). */
export function templateFromKulm(
  json: KulmBlueprintJson,
  checkId: (
    phaseCode: string,
    phaseSort: number,
    checkSort: number,
  ) => number = (_c, p, s) => syntheticId(p, s),
  checkStatus: (phaseCode: string, checkSort: number) => ProposalStatus = () =>
    'propozim',
): EngineTemplate {
  return {
    code: json.template.code,
    quantityKeys: json.quantityKeys.map((q) => q.key),
    optionKeys: [],
    gatePhases: [...json.gate.opensWhen],
    gateClosedMessage: json.gate.textClosed,
    phases: json.phases.map((p) => {
      const steps: EngineStep[] = [
        ...p.steps.map((s) => ({
          code: s.code,
          sort: s.sort,
          kind: s.kind,
          unitCode: unitWord(json.quantityKeys, s.unitQuantityKey, s.unitLabel),
          unitQuantityKey: s.unitQuantityKey,
          optionKey: null,
          nr: s.nr,
          isEngineerCheck: s.isEngineerCheck,
        })),
        ...guideChecklistSteps(p.guideSteps).map((g) => ({
          code: g.code,
          sort: g.sort,
          kind: 'check' as const,
          unitCode: null,
          unitQuantityKey: null,
          optionKey: null,
          nr: String(g.sort),
          isEngineerCheck: false,
        })),
      ];
      return {
        code: p.code,
        section: p.section,
        sort: p.sort,
        nr: p.nr,
        shortTitle: p.shortTitle,
        unitCode: unitWord(json.quantityKeys, p.unitQuantityKey),
        unitLabel: p.unitLabel,
        unitQuantityKey: p.unitQuantityKey,
        // The roof rules replace the ground's "sequential" arithmetic.
        isSequential: false,
        isGate: false,
        optionKey: p.optionKey,
        progressRule: p.progressRule,
        progressStepCode: progressStepCodeFor({ ...p, steps }),
        steps,
        checks: p.checks.map((c) => ({
          id: checkId(p.code, p.sort, c.sort),
          sort: c.sort,
          status: checkStatus(p.code, c.sort),
        })),
      };
    }),
  };
}

// ---------- Fields and strings ----------

export interface RoofFieldConfig {
  id: string; // "A"
  strings: number;
  panels?: number;
  uprofila?: number;
}

/** TerreniBlueprint.roofConfig. */
export interface RoofConfig {
  fields: RoofFieldConfig[];
  stringsPerInverter: number[];
  panelsPerString: number;
}

export interface RoofFieldState {
  label: string; // "A"
  sort: number;
  panelsTarget: number;
  uprofilaTarget: number;
  uprofilaDone: number;
  endClamps: boolean;
  midClamps: boolean;
  boltsInspected: boolean;
  roofInspected: boolean;
  clampBoltsTested: boolean;
}

export interface RoofStringState {
  name: string; // "INV1-S03"
  fieldLabel: string;
  inverter: number;
  nr: number;
  sort: number;
  panelsTarget: number;
  dcLaid: boolean;
  panelsMounted: number;
  vocMeasured: boolean;
  connected: boolean;
}

export interface RoofState {
  fields: RoofFieldState[];
  strings: RoofStringState[];
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** (1, 3) -> "INV1-S03". */
export const stringName = (inverter: number, nr: number) =>
  `INV${inverter}-S${pad2(nr)}`;

/** "INV1-S03" -> "1.03" (the label of a Harta cell). */
export const stringShort = (name: string) => {
  const m = /^INV(\d+)-S(\d+)$/.exec(name);
  return m ? `${m[1]}.${m[2]}` : name;
};

/** ["INV1-S09", "INV1-S10", "INV2-S01"] -> "INV1-S09, S10, INV2-S01". */
export function stringListLabel(names: string[]): string {
  let lastInv = '';
  return names
    .map((name) => {
      const [inv, s] = name.split('-');
      if (inv && s && inv === lastInv) return s;
      lastInv = inv ?? '';
      return name;
    })
    .join(', ');
}

export const fieldName = (label: string) => `Fusha ${label}`;

/** 57 strings on 5 inverters -> [12, 12, 11, 11, 11]. */
export function spreadStrings(total: number, inverters: number): number[] {
  const n = Math.max(0, Math.floor(inverters));
  const t = Math.max(0, Math.floor(total));
  if (n === 0) return [];
  const base = Math.floor(t / n);
  const extra = t % n;
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0));
}

/** "A", "B", … "Z", "AA"… for the i-th field (0-based). */
export const fieldLabelAt = (i: number) => {
  let n = i;
  let label = '';
  do {
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return label;
};

/** panele, stringje and fusha as the configuration gives them. */
export function roofQuantities(config: RoofConfig) {
  const strings = config.fields.reduce((n, f) => n + f.strings, 0);
  const panels = config.fields.reduce(
    (n, f) => n + (f.panels ?? f.strings * config.panelsPerString),
    0,
  );
  return { panele: panels, stringje: strings, fusha: config.fields.length };
}

/**
 * The fields and strings of a project. Strings are numbered inverter by
 * inverter (INV1-S01 … INV1-S12, INV2-S01 …) and given to the fields in
 * order, so Fusha A of the demo holds 1.01–1.12 and 2.01–2.07. U-profiles
 * per field: the configured number, else the project's total shared by
 * the fields' panels (the last field takes the rounding).
 */
export function roofFromConfig(
  config: RoofConfig,
  uprofilaTotal: number,
): RoofState {
  const names: { inverter: number; nr: number }[] = [];
  config.stringsPerInverter.forEach((count, i) => {
    for (let nr = 1; nr <= Math.max(0, Math.floor(count)); nr++) {
      names.push({ inverter: i + 1, nr });
    }
  });
  const totalPanels = roofQuantities(config).panele;
  const fields: RoofFieldState[] = [];
  const strings: RoofStringState[] = [];
  let cursor = 0;
  let uprofilaLeft = Math.max(0, Math.round(uprofilaTotal));
  config.fields.forEach((f, i) => {
    const panels = f.panels ?? f.strings * config.panelsPerString;
    const isLast = i === config.fields.length - 1;
    const share =
      f.uprofila ??
      (isLast
        ? uprofilaLeft
        : totalPanels > 0
          ? Math.round((uprofilaTotal * panels) / totalPanels)
          : 0);
    const uprofila = Math.max(0, Math.min(share, f.uprofila ?? uprofilaLeft));
    uprofilaLeft = Math.max(0, uprofilaLeft - uprofila);
    fields.push({
      label: f.id,
      sort: i + 1,
      panelsTarget: panels,
      uprofilaTarget: uprofila,
      uprofilaDone: 0,
      endClamps: false,
      midClamps: false,
      boltsInspected: false,
      roofInspected: false,
      clampBoltsTested: false,
    });
    for (let k = 0; k < Math.max(0, Math.floor(f.strings)); k++) {
      const n = names[cursor] ?? {
        inverter: config.stringsPerInverter.length + 1,
        nr: cursor - names.length + 1,
      };
      strings.push({
        name: stringName(n.inverter, n.nr),
        fieldLabel: f.id,
        inverter: n.inverter,
        nr: n.nr,
        sort: cursor + 1,
        panelsTarget: config.panelsPerString,
        dcLaid: false,
        panelsMounted: 0,
        vocMeasured: false,
        connected: false,
      });
      cursor += 1;
    }
  });
  return { fields, strings };
}

// ---------- Report lines on the roof (order rules, §5) ----------

/** The sub-phases counted in fields, and the flag each one sets. */
export const FIELD_STEP_FLAGS = {
  'F2.2': 'endClamps',
  'F2.3': 'midClamps',
  'F2.4': 'boltsInspected',
  'F2.5': 'roofInspected',
  'F4.1': 'clampBoltsTested',
} as const satisfies Record<string, keyof RoofFieldState>;

type FieldFlagStep = keyof typeof FIELD_STEP_FLAGS;

const isFieldFlagStep = (code: string | null): code is FieldFlagStep =>
  !!code && code in FIELD_STEP_FLAGS;

/** A sub-phase counted in fields (7.2.2–7.2.5, 7.4.1). */
export const isFieldCountStep = (code: string | null) => isFieldFlagStep(code);

export const ROOF_STEPS = {
  uprofila: 'F2.1',
  boltsInspected: 'F2.4',
  roofInspected: 'F2.5',
  dcCables: 'F3.1',
  panelsPhase: 'F4',
  dcConnection: 'F5.5',
} as const;

/** What the place picker of the report form offers for a line. */
export type RoofPlaceKind = 'field' | 'strings' | 'none';

/** phase "F4" + step null -> strings; "F2.4" -> field; "F5.2" -> none. */
export function roofPlaceKind(
  phaseCode: string,
  stepCode: string | null,
): RoofPlaceKind {
  if (stepCode === ROOF_STEPS.uprofila || isFieldFlagStep(stepCode)) {
    return 'field';
  }
  if (
    stepCode === ROOF_STEPS.dcCables ||
    stepCode === ROOF_STEPS.dcConnection
  ) {
    return 'strings';
  }
  if (phaseCode === ROOF_STEPS.panelsPhase && stepCode === null) {
    return 'strings';
  }
  return 'none';
}

export interface RoofLine {
  /** null = the phase itself (7.4: panels). */
  stepCode: string | null;
  qtyDelta: number;
  checkDone: boolean;
  fieldLabel?: string | null;
  stringLabels?: string[] | null;
  /** 7.4: the strings whose Voc was measured with this line. */
  vocLabels?: string[] | null;
  overrideReason?: string | null;
}

export interface RoofApplyResult {
  roof: RoofState;
  violations: Violation[];
  /** Violations whose line carried an overrideReason. */
  overridden: Violation[];
}

export const ROOF_MESSAGES = {
  unknownField: (label: string) =>
    `Fusha ${label} nuk ekziston në këtë projekt.`,
  unknownString: (name: string) =>
    `Stringu ${name} nuk ekziston në këtë projekt.`,
  fieldBeforeUprofila: (
    nr: string,
    label: string,
    done: number,
    target: number,
  ) =>
    `Radha e detyrueshme: ${nr} te Fusha ${label} vjen pasi të jenë montuar të gjithë U-profilat e fushës (${done} nga ${target}).`,
  cablesBeforeInspection: (label: string) =>
    `Radha e detyrueshme: kabllot DC te Fusha ${label} shtrihen pasi të jenë kryer inspektimet 7.2.4 dhe 7.2.5 për atë fushë.`,
  panelsBeforeCable: (names: string) =>
    `Radha e detyrueshme: panelet montohen pasi të jetë shtrirë kablloja DC e stringut (7.3): ${names}.`,
  vocBeforeFull: (name: string, done: number, target: number) =>
    `Voc i stringut ${name} shënohet kur stringu të ketë të gjitha panelet (${done} nga ${target}).`,
  connectBeforeVoc: (names: string) =>
    `Radha e detyrueshme: stringu lidhet në inverter pasi t'i jetë matur Voc: ${names}.`,
  autoDistribution:
    'Raporti pa fushë të zgjedhur i mbush zonat e radhës, sipas renditjes.',
} as const;

const NR_OF_FIELD_STEP: Record<FieldFlagStep, string> = {
  'F2.2': '7.2.2',
  'F2.3': '7.2.3',
  'F2.4': '7.2.4',
  'F2.5': '7.2.5',
  'F4.1': '7.4.1',
};

const bySort = <T extends { sort: number }>(a: T, b: T) => a.sort - b.sort;

const fieldInspected = (f: RoofFieldState | undefined) =>
  !!f && f.boltsInspected && f.roofInspected;

const uprofilaComplete = (f: RoofFieldState) =>
  f.uprofilaTarget > 0 && f.uprofilaDone >= f.uprofilaTarget;

/** Labels a report names that the project does not have (refused on submit). */
export function unknownRoofPlaces(
  roof: RoofState,
  lines: RoofLine[],
): string[] {
  const fields = new Set(roof.fields.map((f) => f.label));
  const strings = new Set(roof.strings.map((s) => s.name));
  const messages: string[] = [];
  for (const line of lines) {
    if (line.fieldLabel && !fields.has(line.fieldLabel)) {
      messages.push(ROOF_MESSAGES.unknownField(line.fieldLabel));
    }
    for (const name of [
      ...(line.stringLabels ?? []),
      ...(line.vocLabels ?? []),
    ]) {
      if (!strings.has(name)) messages.push(ROOF_MESSAGES.unknownString(name));
    }
  }
  return [...new Set(messages)];
}

/**
 * Applies the lines of a report to the fields and strings, and checks the
 * order rules. A line that names its field or strings goes there; a line
 * without them fills the next open zones in order. Pure: nothing is
 * written. Order violations are overridable (an engineer, with a reason),
 * exactly like the caps of the progress engine.
 */
export function applyRoofLines(
  roofIn: RoofState,
  phaseCode: string,
  lines: RoofLine[],
): RoofApplyResult {
  const fields = roofIn.fields.map((f) => ({ ...f })).sort(bySort);
  const strings = roofIn.strings.map((s) => ({ ...s })).sort(bySort);
  const fieldOf = (label: string | null | undefined) =>
    label ? fields.find((f) => f.label === label) : undefined;
  const stringOf = (name: string) => strings.find((s) => s.name === name);
  const violations: Violation[] = [];
  const overridden: Violation[] = [];
  const order = (line: RoofLine, message: string) => {
    const v: Violation = {
      code: 'ORDER',
      message,
      stepCode: line.stepCode,
      overridable: true,
    };
    const list = line.overrideReason?.trim() ? overridden : violations;
    if (!list.some((x) => x.message === message)) list.push(v);
  };
  /** The named strings, else the field's, else every string. */
  const pool = (line: RoofLine) => {
    const named = (line.stringLabels ?? [])
      .map(stringOf)
      .filter((s): s is RoofStringState => !!s);
    if (named.length) return { list: named, named: true };
    const field = fieldOf(line.fieldLabel);
    return {
      list: field
        ? strings.filter((s) => s.fieldLabel === field.label)
        : strings,
      named: false,
    };
  };

  for (const line of lines) {
    const qty = Number.isFinite(line.qtyDelta) ? Number(line.qtyDelta) : 0;
    const code = line.stepCode;

    // 7.2.1: U-profiles, field by field.
    if (code === ROOF_STEPS.uprofila && qty > 0) {
      let left = Math.round(qty);
      const first = fieldOf(line.fieldLabel);
      const targets = first
        ? [first, ...fields.filter((f) => f !== first)]
        : fields;
      for (const f of targets) {
        if (left <= 0) break;
        const room = Math.max(0, f.uprofilaTarget - f.uprofilaDone);
        const put = Math.min(room, left);
        f.uprofilaDone += put;
        left -= put;
      }
      // Over every target (the engine reports the cap): keep it visible.
      if (left > 0 && targets[0]) targets[0].uprofilaDone += left;
      continue;
    }

    // 7.2.2–7.2.5, 7.4.1: one tick per field.
    if (isFieldFlagStep(code) && (qty > 0 || line.checkDone)) {
      const flag = FIELD_STEP_FLAGS[code];
      const needsUprofila = code !== 'F4.1';
      const named = fieldOf(line.fieldLabel);
      const open = fields.filter((f) => !f[flag]);
      const targets = named
        ? [named]
        : [
            ...open.filter((f) => !needsUprofila || uprofilaComplete(f)),
            ...open.filter((f) => needsUprofila && !uprofilaComplete(f)),
          ].slice(0, Math.max(1, Math.round(qty)));
      for (const f of targets) {
        if (needsUprofila && !uprofilaComplete(f)) {
          order(
            line,
            ROOF_MESSAGES.fieldBeforeUprofila(
              NR_OF_FIELD_STEP[code],
              f.label,
              f.uprofilaDone,
              f.uprofilaTarget,
            ),
          );
        }
        f[flag] = true;
      }
      continue;
    }

    // 7.3.1: DC cables, string by string.
    if (code === ROOF_STEPS.dcCables && qty > 0) {
      const { list, named } = pool(line);
      const open = list.filter((s) => !s.dcLaid);
      const targets = named
        ? list
        : [
            ...open.filter((s) => fieldInspected(fieldOf(s.fieldLabel))),
            ...open.filter((s) => !fieldInspected(fieldOf(s.fieldLabel))),
          ].slice(0, Math.round(qty));
      for (const s of targets) {
        if (!fieldInspected(fieldOf(s.fieldLabel))) {
          order(line, ROOF_MESSAGES.cablesBeforeInspection(s.fieldLabel));
        }
        s.dcLaid = true;
      }
      continue;
    }

    // 7.4 (the phase itself): panels, filling strings; Voc for closed strings.
    if (phaseCode === ROOF_STEPS.panelsPhase && code === null) {
      if (qty > 0) {
        const { list, named } = pool(line);
        const targets = named
          ? list
          : [...list.filter((s) => s.dcLaid), ...list.filter((s) => !s.dcLaid)];
        let left = Math.round(qty);
        const noCable: string[] = [];
        for (const s of targets) {
          if (left <= 0) break;
          const room = Math.max(0, s.panelsTarget - s.panelsMounted);
          if (room <= 0) continue;
          const put = Math.min(room, left);
          s.panelsMounted += put;
          left -= put;
          if (!s.dcLaid) noCable.push(s.name);
        }
        if (left > 0 && targets[0]) targets[0].panelsMounted += left;
        if (noCable.length) {
          order(
            line,
            ROOF_MESSAGES.panelsBeforeCable(stringListLabel(noCable)),
          );
        }
      }
      for (const name of line.vocLabels ?? []) {
        const s = stringOf(name);
        if (!s) continue;
        if (s.panelsMounted < s.panelsTarget) {
          order(
            line,
            ROOF_MESSAGES.vocBeforeFull(
              s.name,
              s.panelsMounted,
              s.panelsTarget,
            ),
          );
        }
        s.vocMeasured = true;
      }
      continue;
    }

    // 7.5.5: the DC connection, string by string.
    if (code === ROOF_STEPS.dcConnection && qty > 0) {
      const { list, named } = pool(line);
      const open = list.filter((s) => !s.connected);
      const targets = named
        ? list
        : [
            ...open.filter((s) => s.vocMeasured),
            ...open.filter((s) => !s.vocMeasured),
          ].slice(0, Math.round(qty));
      const noVoc: string[] = [];
      for (const s of targets) {
        if (!s.vocMeasured) noVoc.push(s.name);
        s.connected = true;
      }
      if (noVoc.length) {
        order(line, ROOF_MESSAGES.connectBeforeVoc(stringListLabel(noVoc)));
      }
      continue;
    }
  }
  return { roof: { fields, strings }, violations, overridden };
}

/** Whether a phase's reports move the fields or strings at all. */
export const roofPhaseHasPlaces = (phaseCode: string) =>
  phaseCode === 'F2' ||
  phaseCode === 'F3' ||
  phaseCode === 'F4' ||
  phaseCode === 'F5';

// ---------- Summaries (Harta, Plani) ----------

export interface RoofFieldSummary {
  label: string;
  strings: number;
  panelsTarget: number;
  panelsMounted: number;
  uprofilaTarget: number;
  uprofilaDone: number;
  stringsLaid: number;
  stringsFull: number;
  stringsWithVoc: number;
  stringsConnected: number;
}

export function roofFieldSummary(
  field: RoofFieldState,
  strings: RoofStringState[],
): RoofFieldSummary {
  const own = strings.filter((s) => s.fieldLabel === field.label);
  return {
    label: field.label,
    strings: own.length,
    panelsTarget: field.panelsTarget,
    panelsMounted: own.reduce((n, s) => n + s.panelsMounted, 0),
    uprofilaTarget: field.uprofilaTarget,
    uprofilaDone: field.uprofilaDone,
    stringsLaid: own.filter((s) => s.dcLaid).length,
    stringsFull: own.filter(
      (s) => s.panelsTarget > 0 && s.panelsMounted >= s.panelsTarget,
    ).length,
    stringsWithVoc: own.filter((s) => s.vocMeasured).length,
    stringsConnected: own.filter((s) => s.connected).length,
  };
}

// ---------- The parallel track "Leja dhe kyçja" ----------

export type PermitStatus = 'planifikuar' | 'ne_proces' | 'kryer';

export const PERMIT_STATUS_LABELS: Record<PermitStatus, string> = {
  planifikuar: 'Në pritje',
  ne_proces: 'Në proces',
  kryer: 'E kryer',
};

/**
 * "hapi n nga 7": the step in process, else the one after the last done
 * (all done: the last step).
 */
export function permitCurrentStep(
  steps: { sort: number; status: PermitStatus }[],
): number {
  const sorted = [...steps].sort(bySort);
  if (!sorted.length) return 0;
  const inProcess = sorted.find((s) => s.status === 'ne_proces');
  if (inProcess) return sorted.indexOf(inProcess) + 1;
  const firstOpen = sorted.find((s) => s.status !== 'kryer');
  return firstOpen ? sorted.indexOf(firstOpen) + 1 : sorted.length;
}

// ---------- Labels ----------

/** The amber banner of the Terreni list once roofs have their phases. */
export const KULM_LIST_BANNER = {
  strong:
    'Fazat e punës për kulme vlejnë për kulme me llamarinë trapezoidale ose panel sanduiç.',
  rest: 'Kulmet e rrafshëta dhe shtëpitë me tjegulla kanë konstruksion tjetër — për to lista tregon “në përgatitje”.',
} as const;

export const HOUSE_NOTICE = 'Fazat për shtëpi: në përgatitje';
export const PHASES_NOT_STARTED = 'Fazat e punës nuk janë hapur ende';
export const QUESTION_TAG = 'Pyetje';
export const FREE_SLOT_TAG = 'Vend i lirë';
