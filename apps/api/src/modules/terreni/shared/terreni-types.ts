/*
 * Terreni API contract — the JSON every endpoint of /terreni takes and
 * returns (docs/terreni-toke/api.md). Pure types, no imports but the engine.
 *
 * Canonical copy: apps/api/src/modules/terreni/shared/terreni-types.ts
 * Identical copy:  apps/web/src/features/terreni/shared/terreni-types.ts
 *
 * Naming: codes are the blueprint's ("F3", "F3.1"); dates are ISO days
 * ("2026-11-09") in the project timezone; instants are ISO strings in UTC
 * ("2026-11-09T15:40:12.000Z"); quantities are numbers (metres may have
 * decimals). Enum-like values are string unions, lower-case where the
 * prototype uses them in the UI, upper-case where they mirror a database
 * enum (report status, mount type, member role).
 */

import type {
  LineInput,
  PhaseProgress,
  PhaseStatus,
  ProjectProgress,
  ProposalStatus,
  Section,
  StepKind,
  Violation,
} from './terreni-progress';
import type { MountTypeCode, ReportStatusCode } from './terreni-blueprint';
import type { UnitKind } from './terreni-units';
import type {
  KulmGate,
  KulmGuideJson,
  KulmParallelStep,
  KulmQuantityKey,
  PermitStatus,
  RoofConfig,
  RoofFieldState,
  RoofStringState,
} from './terreni-kulm';

export type { MountTypeCode, ReportStatusCode };

export type {
  LineInput,
  PhaseProgress,
  PhaseStatus,
  ProjectProgress,
  Violation,
};

// ---------- People and access ----------

export interface PersonRef {
  id: number;
  fullName: string;
}

/** The caller's place in Terreni (docs/terreni-toke/access-matrix.md). */
export type TerreniAccessLevel =
  | 'ADMIN'
  | 'INXHINIER'
  | 'INXHINIER_ASISTENT'
  | 'LEXUES'
  | 'RAPORTUES'
  | 'NONE';

export interface TerreniCapabilities {
  /** Open the module, read projects and reports. */
  read: boolean;
  /** Submit field reports. */
  report: boolean;
  /** Approve/reject reports, tick checks and steps, resolve problems. */
  review: boolean;
  /** Instantiate, options, quantities, plan, phase status, proposals, members. */
  manage: boolean;
  /** Read the audit. */
  audit: boolean;
  /** Raporti v2: open "Arkivi i raporteve" (logistics read only). */
  archive: boolean;
}

/** GET /terreni/me */
export interface TerreniMe {
  user: PersonRef;
  access: TerreniAccessLevel;
  capabilities: TerreniCapabilities;
  /** A reporter's one project; null for staff. */
  projectId: number | null;
  today: string;
  /** TERRENI_RAPORTI_V2: the new report screens (sheet, queue, archive, form). */
  raportiV2?: boolean;
}

// ---------- Template ----------

export interface TemplateOptionView {
  key: string;
  label: string;
  documentNote: string;
  /** "8.2 Rrethimi i parcelës", "7.2", … for the Plani toggle row. */
  affects: string[];
}

export interface TemplateSectionView {
  key: Section;
  label: string;
  subtitle: string;
  description: string;
}

export interface UnitView {
  code: string;
  label: string | null;
  quantityKey: string;
}

export interface TemplateStepView {
  id: number;
  code: string;
  nr: string;
  ref: string;
  sort: number;
  title: string;
  shortTitle: string | null;
  description: string | null;
  descriptionIsProposal: boolean;
  kind: StepKind;
  unit: Pick<UnitView, 'code' | 'quantityKey'> | null;
  isEngineerCheck: boolean;
  isEditableSlot: boolean;
  documentNote: string | null;
  optionKey: string | null;
  // ---- Roof template (kulm-v1); missing or null on the ground one ----
  unitLabel?: string | null;
  /** The numbered "Hap pas hapi" list (Propozim). */
  howTo?: string[];
  howToLabel?: string | null;
  /** "Si raportohet": what gets recorded or reported. */
  record?: string | null;
  isQuestion?: boolean;
  questionNote?: string | null;
  /** "nëse ndryshon" */
  conditionTag?: string | null;
  /** A proposed step of a checklist guide (7.1, 7.7), ticked like a sub-phase. */
  isGuide?: boolean;
}

export interface TemplateCheckView {
  id: number;
  sort: number;
  text: string;
  isProposal: boolean;
  status: ProposalStatus;
  decidedBy: PersonRef | null;
  decidedAt: string | null;
}

export interface TemplatePhaseView {
  id: number;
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
  unit: UnitView | null;
  isSequential: boolean;
  isGate: boolean;
  risks: string[];
  results: { name: string; isProposal: boolean }[];
  dependsOn: string[];
  enables: string[];
  documentRemark: string | null;
  // ---- Roof template (kulm-v1); missing or null on the ground one ----
  why?: string | null;
  whyIsProposal?: boolean;
  safetyNote?: string | null;
  questionNote?: string | null;
  progressRule?: string | null;
  /** The proposed steps of a phase the document does not split. */
  guide?: KulmGuideJson | null;
  reportingUnitText?: string | null;
  dependsOnText?: string[];
  enablesText?: string[];
  steps: TemplateStepView[];
  checks: TemplateCheckView[];
}

/** GET /terreni/template */
export interface TemplateView {
  code: string;
  projectType: MountTypeCode;
  name: string;
  source: string | null;
  createdFrom: string | null;
  version: number;
  quantityKeys: string[];
  options: TemplateOptionView[];
  sections: TemplateSectionView[];
  phases: TemplatePhaseView[];
  // ---- Roof template (kulm-v1) ----
  projectTypes?: MountTypeCode[];
  quantityLabels?: KulmQuantityKey[] | null;
  gate?: KulmGate | null;
}

// ---------- Projects list ----------

export interface PhaseRef {
  code: string;
  nr: string;
  shortTitle: string;
  section: Section;
}

export interface ProjectRowProgress {
  pct: number;
  phasesDone: number;
  phasesApplicable: number;
  phasesInProgress: PhaseRef[];
  nextPhase: PhaseRef | null;
  gateOpen: boolean;
}

export interface LastReportRef {
  id: string;
  reportDate: string;
  submittedAt: string;
  status: ReportStatusCode;
}

/** One row of "Projektet në terren" (every mount type). */
export interface ProjectRow {
  id: number;
  code: string;
  title: string;
  location: string | null;
  client: string | null;
  contractor: string | null;
  capacityKw: number | null;
  /** "1.22 MWp" / "600 kWp" */
  capacityLabel: string | null;
  mountType: MountTypeCode;
  /** "Në tokë", "Në kulm · fabrikë" */
  mountTypeLabel: string;
  /** TOKE with an instantiated blueprint. */
  hasBlueprint: boolean;
  progress: ProjectRowProgress | null;
  openProblems: number;
  lastReport: LastReportRef | null;
  /** null: not a ground project / blueprint not started (office). */
  hasReportToday: boolean | null;
  isLive: boolean;
  /**
   * The project's mount type has a template (TOKE always; KULM and FABRIKE
   * with TERRENI_KULM_V1 on). false: the row shows `notice` and stays locked.
   */
  phasesAvailable?: boolean;
  /** "Fazat për kulme: në përgatitje" / "Fazat për shtëpi: në përgatitje". */
  notice?: string | null;
}

/** GET /terreni/projects */
export interface ProjectList {
  today: string;
  rows: ProjectRow[];
  summary: {
    total: number;
    toke: number;
    kulm: number;
    withProblems: number;
    /** Ground projects in the field with no report dated today. */
    withoutReportToday: { id: number; title: string }[];
    reviewQueue: number;
  };
  /** TERRENI_KULM_V1: roof projects have their phases. */
  kulmEnabled?: boolean;
}

// ---------- Project detail ----------

export interface ProjectHeader {
  id: number;
  code: string;
  title: string;
  location: string | null;
  client: string | null;
  contractor: string | null;
  capacityKw: number | null;
  capacityLabel: string | null;
  mountType: MountTypeCode;
  mountTypeLabel: string;
  stage: string;
  isLive: boolean;
  /** See ProjectRow. */
  phasesAvailable?: boolean;
  notice?: string | null;
  /** The template the project would get ("toke-v1" / "kulm-v1"), or null. */
  templateCode?: string | null;
}

/** One step of "Leja dhe kyçja" on a project. */
export interface PermitStepView extends KulmParallelStep {
  status: PermitStatus;
  doneDate: string | null;
  note: string | null;
}

/** The parallel track "Leja dhe kyçja" (roof projects; a proposal). */
export interface PermitView {
  title: string;
  isProposal: boolean;
  source: string;
  /** "hapi n nga 7" */
  current: number;
  steps: PermitStepView[];
}

/** PATCH /terreni/projects/:projectId/permit/:code */
export interface PermitStepInput {
  status: PermitStatus;
  doneDate?: string | null;
  note?: string | null;
}

/** The roof's fields and strings (GET …/harta, and the Plani card). */
export interface RoofView {
  panelsPerString: number;
  stringsPerInverter: number[];
  fields: RoofFieldState[];
  strings: RoofStringState[];
}

export interface BlueprintView {
  templateCode: string;
  options: Record<string, boolean>;
  quantities: Record<string, number>;
  quantitiesNote: string | null;
  blocks: { id: string; tables: number }[];
  workdays: number[];
  timezone: string;
  fieldStart: string | null;
  plannedEnd: string | null;
  derived: { pilesPerTable: number; panelsPerTable: number };
  createdAt: string;
  /** e.g. the blocks' tables differ from quantities.tabela (never refused). */
  warnings?: string[];
  // ---- Roof projects ----
  roofConfig?: RoofConfig | null;
  quantityLabels?: KulmQuantityKey[] | null;
  gate?: KulmGate | null;
}

export interface StepView extends TemplateStepView {
  /** The project step's id (lines point at it). */
  projectStepId: number;
  /** The template title, or the engineer's name for an "Etj." slot. */
  title: string;
  templateTitle: string;
  applicable: boolean;
  target: number | null;
  doneQty: number;
  pct: number;
  isDone: boolean;
  doneAt: string | null;
  doneBy: PersonRef | null;
}

export interface CheckView {
  /** The project check's id (PATCH /terreni/checks/:id). */
  id: number;
  templateCheckId: number;
  sort: number;
  text: string;
  isProposal: boolean;
  proposalStatus: ProposalStatus;
  isDone: boolean;
  doneAt: string | null;
  doneBy: PersonRef | null;
  note: string | null;
}

export interface PhaseView extends Omit<TemplatePhaseView, 'steps' | 'checks'> {
  /** The project phase's id. */
  projectPhaseId: number;
  status: PhaseStatus;
  planStart: string | null;
  planEnd: string | null;
  actualStart: string | null;
  actualEnd: string | null;
  responsible: {
    text: string | null;
    isProposal: boolean;
    user: PersonRef | null;
    /** Fazat dhe përgjegjësit: the optional "Ndihmës". */
    helper: PersonRef | null;
  };
  notes: string | null;
  doneBy: PersonRef | null;
  doneAt: string | null;
  doneReason: string | null;
  progress: PhaseProgress;
  steps: StepView[];
  checks: CheckView[];
  openProblems: number;
  reportsCount: number;
  lastReportAt: string | null;
}

export type ProblemStatusCode = 'HAPUR' | 'ZGJIDHUR';

export interface ProblemView {
  id: number;
  projectId: number;
  phaseCode: string | null;
  reportId: string | null;
  text: string;
  status: ProblemStatusCode;
  openedAt: string;
  openedBy: PersonRef | null;
  resolvedAt: string | null;
  resolvedBy: PersonRef | null;
  resolution: string | null;
}

export type MemberRoleCode = 'RAPORTUES' | 'MBIKEQYRES' | 'INXHINIER';

export interface MemberView {
  id: number;
  user: PersonRef & {
    kind: 'STAFF' | 'FIELD_WORKER';
    phone: string | null;
    contractor: string | null;
  };
  role: MemberRoleCode;
}

/** GET /terreni/projects/:projectId (and /terreni/my/project) */
export interface ProjectDetail {
  today: string;
  project: ProjectHeader;
  /** null for a non-ground project or a ground project without a blueprint. */
  blueprint: BlueprintView | null;
  progress: ProjectProgress | null;
  phases: PhaseView[];
  problems: ProblemView[];
  members: MemberView[];
  reportsCount: number;
  hasReportToday: boolean | null;
  /** Roof projects: the parallel track; null / missing on ground projects. */
  permit?: PermitView | null;
  /** Roof projects: the fields and strings. */
  roof?: RoofView | null;
}

// ---------- Harta ----------

export interface TableView {
  id: number;
  block: string;
  nr: number;
  label: string;
  structureStep: number;
  panelsMounted: number;
  clampsChecked: boolean;
}

export interface SegmentView {
  id: number;
  segIndex: number;
  fromM: number;
  toM: number;
  isOpen: boolean;
  layersDone: number;
}

/** GET /terreni/projects/:projectId/harta */
export interface HartaView {
  blocks: { id: string; tables: number }[];
  panelsPerTable: number;
  pilesPerTable: number;
  tables: TableView[];
  trench: {
    totalM: number;
    segmentLength: number;
    openM: number;
    /** F7.1 … F7.7 metres done, in layer order. */
    layersM: number[];
    segments: SegmentView[];
  };
  /** Roof projects: fields → strings instead of blocks → tables. */
  roof?: RoofView | null;
}

// ---------- Reports ----------

export interface ReportLineView {
  id: number;
  stepCode: string | null;
  stepTitle: string | null;
  unitCode: string | null;
  qtyDelta: number;
  checkDone: boolean;
  tableLabel: string | null;
  segmentIndex: number | null;
  fieldLabel?: string | null;
  stringLabels?: string[];
  vocLabels?: string[];
  overrideReason: string | null;
  /** "+14 pila", "+2 tabela beams (B7)", "✓ 8.6.1" */
  label: string;
  /** Raporti v2: what the engineer accepted (null = as reported) and why. */
  qtyAccepted?: number | null;
  correctionReason?: string | null;
  /** The units tapped (new reports); old ones: see lineUnits(). */
  unitLabels?: string[];
  /** The units kept when the line was corrected (read only with qtyAccepted). */
  acceptedUnitLabels?: string[];
}

export interface PhotoView {
  id: number;
  clientPhotoId: string;
  uploaded: boolean;
  /** Signed, 1 hour; null until uploaded. */
  url: string | null;
  takenAt: string | null;
  caption: string | null;
  width: number | null;
  height: number | null;
  /** Raporti v2: the sub-phase and unit it shows (null on old photos). */
  stepCode?: string | null;
  unitLabel?: string | null;
}

export interface ReportView {
  id: string;
  clientId: string;
  projectId: number;
  projectTitle: string;
  phase: PhaseRef;
  reporter: PersonRef & { roleLabel: string };
  reportDate: string;
  submittedAt: string;
  status: ReportStatusCode;
  note: string | null;
  hasProblem: boolean;
  problemText: string | null;
  supersedesReportId: string | null;
  reviewedBy: PersonRef | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  lines: ReportLineView[];
  photos: PhotoView[];
  photosExpected: number;
  photosUploaded: number;
  photosRequired: number;
  /** Cap/order warnings as the report stands now (SENT reports only). */
  warnings: Violation[];
  /** Raporti v2 (empty / null on reports from before it). */
  reportNo?: number;
  problemLevel?: ProblemLevelCode;
  crewCount?: number | null;
  isNoWork?: boolean;
  noWorkReason?: NoWorkReasonCode | null;
  submittedLate?: boolean;
  openedAt?: string | null;
}

// ---------- Raporti nga terreni v2 (docs/terreni-raporti/SPEC.md) ----------

export type ProblemLevelCode = 'none' | 'note' | 'blocking';
export type NoWorkReasonCode =
  'shi' | 'material' | 'ekipi' | 'vendim' | 'tjeter';

/**
 * The status as people read it: SENT is "për shqyrtim"; APPROVED with a
 * line accepted below what was reported is "miratuar me korrigjim"; a
 * report another one replaces is "zëvendësuar".
 */
export type ReportStatusLabel =
  | 'per_shqyrtim'
  | 'miratuar'
  | 'miratuar_me_korrigjim'
  | 'kthyer'
  | 'zevendesuar';

export type AutoCheckCode =
  'sasia' | 'radha' | 'vendi' | 'fotot' | 'ritmi' | 'koha';
export type AutoCheckLevel = 'ok' | 'warn' | 'block';

/** One of the six automatic checks (SPEC §5.1), as stored on the report. */
export interface AutoCheck {
  code: AutoCheckCode;
  level: AutoCheckLevel;
  /** Albanian sentence: "INV-07 (DC) është pranuar më parë te raporti nr. 27." */
  message: string;
  /** vendi: { units: ["INV-07"], stepCode, reportNo, proposedQty }, … */
  detail?: Record<string, unknown> | null;
}

/** One sub-phase in "Puna e raportuar". */
export interface ReportSheetStep {
  /** null = a line on the phase itself (8.8 senzorë, 8.2 rrethoja). */
  code: string | null;
  nr: string | null;
  title: string;
  kind: StepKind;
  /** "inverterë", "tabela", "m". */
  unitWord: string | null;
  /** Lines of this report on it (false: "nuk u raportua sot"). */
  inReport: boolean;
  reported: number;
  /** null = as reported. */
  accepted: number | null;
  correctionReason: string | null;
  checkDone: boolean;
  unitKind: UnitKind | null;
  /** The units of this report's lines. */
  units: string[];
  /** The units check "vendi" found accepted before. */
  repeatedUnits: string[];
  /** The reports that accepted them ("te raporti nr. 27"). */
  repeatedIn: number[];
  /** The report's lines on this sub-phase (what a correction names). */
  lines: { id: number; qty: number; units: string[] }[];
  /** "Prano 2": the correction check "vendi" proposes (null = none). */
  proposal: { accepted: number; corrections: LineCorrectionInput[] } | null;
  /** Done before this report, after it (accepted), out of target. Null when unknown. */
  before: number | null;
  after: number | null;
  target: number | null;
}

export type SheetUnitState = 'full' | 'partial' | 'this' | 'none';

export interface SheetUnitCell {
  label: string;
  /** "07", "A3", "4". */
  short: string;
  /** full: every counted sub-phase done before; partial: some; this: in this report. */
  state: SheetUnitState;
  /** Check "vendi" found it done before. */
  flagged: boolean;
}

/** "Ku u punua": the phase's units, coloured like the Harta. */
export interface SheetUnitGrid {
  kind: UnitKind;
  /** "inverterë" */
  noun: string;
  cells: SheetUnitCell[];
  /** Done before, but by reports that did not name the unit. */
  unplacedBefore: number;
}

export interface SheetFlowStep {
  key: 'sent' | 'opened' | 'decided';
  at: string | null;
  by: string | null;
}

/** GET /terreni/reports/:reportId/sheet — everything the report sheet shows. */
export interface ReportSheet {
  report: ReportView;
  reportNo: number;
  statusLabel: ReportStatusLabel;
  supersedes: { id: string; reportNo: number } | null;
  supersededBy: { id: string; reportNo: number } | null;
  /** "17:00", the project's daily deadline. */
  deadline: string;
  /** "15:42", project time. */
  submittedTime: string;
  /** Sent the same work day, by the deadline. */
  onTime: boolean;
  problemLevel: ProblemLevelCode;
  crewCount: number | null;
  isNoWork: boolean;
  noWorkReason: NoWorkReasonCode | null;
  /** The phase before → after this report (accepted). Null when unknown. */
  phaseProgress: {
    pctBefore: number;
    pctAfter: number;
    doneAfter: number;
    target: number | null;
    /** "inverterë të lidhur" */
    unitLabel: string | null;
  } | null;
  steps: ReportSheetStep[];
  grid: SheetUnitGrid | null;
  /** The stored checks; null on reports from before Raporti v2. */
  checks: AutoCheck[] | null;
  flow: SheetFlowStep[];
}

/** GET /terreni/projects/:projectId/reports */
export interface ReportPage {
  items: ReportView[];
  nextCursor: string | null;
  total: number;
}

export interface ReportsQuery {
  phase?: string;
  status?: ReportStatusCode;
  cursor?: string;
  limit?: number;
}

/**
 * Raporti v2: the queue's three headings (SPEC §5.3) — a problem that
 * stops work, something to look at, ready to approve.
 */
export type QueueGroup = 'ndalon' | 'shiko' | 'gati';
/** The colour of the row's reason: green only when the checks passed. */
export type QueueTone = 'bad' | 'warn' | 'good' | 'none';

/** GET /terreni/review-queue */
export interface ReviewQueueItem {
  report: ReportView;
  /** "Fatos · nënkontraktori" */
  reporterLabel: string;
  lineLabels: string[];
  /** Raporti v2 only: its heading and why it is there ("1 pikë për t'u parë"). */
  group?: QueueGroup;
  reason?: string;
  reasonTone?: QueueTone;
}

export interface ReviewQueue {
  today: string;
  items: ReviewQueueItem[];
}

export interface PhotoDeclaration {
  clientPhotoId: string;
  takenAt?: string | null;
  caption?: string | null;
  /** Raporti v2: the sub-phase and the unit the photo shows. */
  stepCode?: string | null;
  unitLabel?: string | null;
}

/** POST /terreni/projects/:projectId/reports and /terreni/my/reports */
export interface SubmitReportInput {
  /** Client-generated UUID (v4). */
  id: string;
  /** "{deviceId}:{sequence}" — unique per reporter. */
  clientId: string;
  phaseCode: string;
  reportDate: string;
  note?: string | null;
  hasProblem?: boolean;
  problemText?: string | null;
  supersedesReportId?: string | null;
  device?: { deviceId?: string; app?: string; platform?: string } | null;
  lines: LineInput[];
  photos: PhotoDeclaration[];
  /** Raporti v2 (read only with the flag on): the form's header and section 3. */
  crewCount?: number | null;
  problemLevel?: ProblemLevelCode;
  /** A day without work: no lines, no photos, a reason. */
  isNoWork?: boolean;
  noWorkReason?: NoWorkReasonCode | null;
}

/**
 * Raporti v2 form: the units a sub-phase is counted on and those already
 * accepted (shown done, cannot be tapped). Keyed by step code; '' is the
 * phase itself.
 */
export interface FormUnitSet {
  kind: UnitKind;
  labels: string[];
  noun: string;
  accepted: string[];
}

/** GET /terreni/projects/:projectId/form-units: by phase, then step ('' = the phase). */
export type FormUnits = Record<string, Record<string, FormUnitSet>>;

export interface SubmitReportResult {
  reportId: string;
  status: ReportStatusCode;
  /** false: the same (reporter, clientId) was already there — a replay. */
  created: boolean;
  warnings: Violation[];
  photosExpected: number;
  photosUploaded: number;
  photosRequired: number;
}

/** POST …/reports/check: the same input, nothing saved. */
export interface CheckReportResult {
  ok: boolean;
  errors: Violation[];
  warnings: Violation[];
  photosRequired: number;
}

/** PUT /terreni/reports/:reportId/photos/:clientPhotoId (multipart "photo") */
export interface PhotoUploadResult {
  photo: PhotoView;
  photosUploaded: number;
  photosExpected: number;
}

export type ReviewDecision = 'APPROVED' | 'REJECTED';

/**
 * "Mirato me korrigjim" (Raporti v2): what the engineer accepts of a line,
 * between 0 and what was reported, and why. `units` = the units kept
 * (default: all of the line's units).
 */
export interface LineCorrectionInput {
  lineId: number;
  qtyAccepted: number;
  reason: string;
  units?: string[];
}

/** POST /terreni/reports/:reportId/review */
export interface ReviewInput {
  decision: ReviewDecision;
  note?: string | null;
  /** Let named lines pass a cap/order rule, with the reason (audited). */
  overrides?: { lineId: number; reason: string }[];
  /** Raporti v2: accept less than reported on named lines (APPROVED only). */
  corrections?: LineCorrectionInput[];
}

export interface ReviewResult {
  report: ReportView;
  phase: PhaseView | null;
  progress: ProjectProgress | null;
}

// ---------- Blueprint management ----------

/** POST /terreni/projects/:projectId/blueprint */
export interface InstantiateInput {
  quantities?: Record<string, number>;
  quantitiesNote?: string | null;
  blocks?: { id: string; tables: number }[];
  options?: Record<string, boolean>;
  workdays?: number[];
  fieldStart?: string | null;
  plannedEnd?: string | null;
  /** Roof projects: the fields and strings are generated from this. */
  roof?: RoofInput | null;
}

/**
 * The roof configuration of "Fillo fazat e punës": strings per field
 * (Fusha A, B, …), the inverters the strings are spread on, and the panels
 * of one string. panele, stringje and fusha follow from it.
 */
export interface RoofInput {
  stringsPerField: number[];
  inverters: number;
  panelsPerString: number;
}

export interface SetOptionInput {
  value: boolean;
}

export interface SetQuantitiesInput {
  quantities: Record<string, number>;
  note?: string | null;
}

export interface SetBlocksInput {
  blocks: { id: string; tables: number }[];
}

export interface PlanInput {
  workdays?: number[];
  fieldStart?: string | null;
  plannedEnd?: string | null;
  phases?: { code: string; planStart: string | null; planEnd: string | null }[];
}

export type PhaseStatusTarget = 'KRYER' | 'PLANIFIKUAR' | 'NE_PUNE';

export interface PhaseStatusInput {
  status: PhaseStatusTarget;
  /** Required when closing with blockers (override, audited). */
  reason?: string | null;
}

export interface PhasePatchInput {
  responsibleText?: string | null;
  responsibleUserId?: number | null;
  notes?: string | null;
}

export interface StepDoneInput {
  isDone: boolean;
}

export interface StepTitleInput {
  title: string;
}

export interface CheckInput {
  isDone: boolean;
  note?: string | null;
}

export interface DecideCheckInput {
  status: 'MIRATUAR' | 'FSHIRE';
}

export interface OpenProblemInput {
  phaseCode?: string | null;
  text: string;
}

export interface ResolveProblemInput {
  resolution: string;
}

export interface MembersInput {
  members: { userId: number; role: MemberRoleCode }[];
}

export interface MountTypeInput {
  mountType: MountTypeCode;
}

// ---------- Reporter (field worker) ----------

export interface ReporterPhaseCard {
  phase: PhaseRef & { title: string };
  status: PhaseStatus;
  isSequential: boolean;
  unit: UnitView | null;
  progress: PhaseProgress;
  /** Applicable steps only, with "deri tani x / y". */
  steps: StepView[];
  photosRequired: number;
  /** The ACE engineer who holds the phase (Fazat dhe përgjegjësit). */
  engineer?: string | null;
  /** Table labels / segment indexes the form may offer. */
  tableLabels: string[];
  segmentCount: number;
  /** Roof projects: the fields and strings the form may offer. */
  roof?: RoofView | null;
  /** "kulm-v1" on roof projects (missing: ground). */
  templateCode?: string;
  /** Raporti v2: the unit grids of the form, by step code ('' = the phase). */
  units?: Record<string, FormUnitSet>;
}

/** GET /terreni/my/context */
export interface ReporterContext {
  user: PersonRef & { phone: string | null; contractor: string | null };
  project: ProjectHeader | null;
  today: string;
  gateOpen: boolean;
  hasReportToday: boolean;
  /** Field phases in progress (the big cards). */
  phasesInProgress: ReporterPhaseCard[];
  /** Every applicable field phase a report may go to (the phase select). */
  reportablePhases: ReporterPhaseCard[];
  recentReports: ReportView[];
  /** Raporti v2 is on (the home of canvas p. 7). */
  raportiV2?: boolean;
  /** Raporti v2: "Duhet korrigjuar", my returned reports not replaced yet. */
  toCorrect?: ReportView[];
}

// ---------- Reporters (phone + PIN logins) and staff ----------

/** GET /terreni/reporters */
export interface ReporterView {
  id: number;
  fullName: string;
  phone: string | null;
  active: boolean;
  /** Too many wrong PINs: locked for 15 minutes. */
  locked: boolean;
  lockedUntil: string | null;
  contractor: { id: number; name: string } | null;
  /** The one project he reports for (RAPORTUES), or null. */
  project: { id: number; title: string; code: string } | null;
  lastReportAt: string | null;
  createdAt: string;
}

/** POST /terreni/reporters */
export interface ReporterInput {
  fullName: string;
  phone: string;
  /** 4–6 digits. */
  pin: string;
  contractorId?: number | null;
  /** Attach as RAPORTUES of this project right away. */
  projectId?: number | null;
}

/** PATCH /terreni/reporters/:id (send what changes; projectId null detaches) */
export interface ReporterPatchInput {
  fullName?: string;
  phone?: string;
  pin?: string;
  contractorId?: number | null;
  active?: boolean;
  projectId?: number | null;
  /** Required with active: false. */
  confirm?: boolean;
}

/** GET /terreni/staff: active office logins, for the members picker. */
export interface StaffPersonView extends PersonRef {
  email: string;
  access: TerreniAccessLevel;
}

// ---------- Audit, events ----------

export interface AuditRow {
  id: number;
  projectId: number | null;
  tableName: string;
  rowId: string;
  action: string;
  actor: PersonRef | null;
  before: unknown;
  after: unknown;
  at: string;
}

export interface AuditPage {
  items: AuditRow[];
  nextCursor: string | null;
}

export type TerreniEventType =
  | 'report.submitted'
  | 'report.reviewed'
  | 'phase.updated'
  | 'plan.updated'
  | 'problem.updated';

export interface TerreniEvent {
  type: TerreniEventType;
  projectId: number;
  reportId?: string;
  phaseCode?: string;
}

export interface StreamToken {
  token: string;
  expiresIn: number;
}

// ---------- Errors ----------

/** Every error answers { statusCode, message, error? } like the rest of the API. */
export interface ApiError {
  statusCode: number;
  message: string | string[];
  error?: string;
}

// ---------- Arkivi i raporteve (SPEC §6.3) ----------

/** One report in the archive: a row of its project, or a search result. */
export interface ArchiveRow {
  id: string;
  reportNo: number | null;
  projectId: number;
  projectTitle: string;
  reportDate: string;
  submittedAt: string;
  phase: PhaseRef;
  /** "+3 inverterë · 8.10.1" per line. */
  lineLabels: string[];
  photos: number;
  statusLabel: ReportStatusLabel;
  problemLevel: ProblemLevelCode;
  hasProblem: boolean;
  /** Sent after the day's deadline (check "koha"). */
  late: boolean;
  isNoWork: boolean;
  noWorkReason: NoWorkReasonCode | null;
  note: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  reviewNote: string | null;
  /** "pranoi 2 nga 3 inverterë" when a line was corrected. */
  correction: string | null;
}

export interface ArchiveProject {
  id: number;
  title: string;
  capacityLabel: string | null;
  mountTypeLabel: string;
  reports: ArchiveRow[];
}

/**
 * "Pa raport pune këtë ditë": a day without work the reporter marked, or
 * a project with a field phase in work that sent nothing.
 */
export interface ArchiveMissing {
  projectId: number;
  title: string;
  kind: 'pa_pune' | 'pa_raport';
  /** pa_pune: the report that says so. */
  report: ArchiveRow | null;
  /** pa_raport: the field phases in work ("7.2"); may be empty on old days. */
  phases: string[];
  /** pa_raport today: the deadline has not passed yet. */
  beforeDeadline: boolean;
}

/** GET /terreni/archive/day?date=2026-11-23 */
export interface ArchiveDay {
  date: string;
  today: string;
  deadline: string;
  counters: {
    /** Reports of work (a day without work is under "missing"). */
    reports: number;
    projects: number;
    approved: number;
    returned: number;
    waiting: number;
    /** Projects without a work report that day. */
    missing: number;
  };
  projects: ArchiveProject[];
  missing: ArchiveMissing[];
}

/** GET /terreni/archive/month?month=2026-11 */
export interface ArchiveMonth {
  month: string;
  today: string;
  /** Only the days with reports. */
  days: { date: string; reports: number; flagged: boolean }[];
}

/** GET /terreni/archive/search?q=26 */
export interface ArchiveSearch {
  q: string;
  rows: ArchiveRow[];
  /** More than the 50 shown. */
  truncated: boolean;
}
