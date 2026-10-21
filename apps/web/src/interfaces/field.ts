import type { AuthResponse } from './auth';
import type { PersonRef } from './common';
import type { StockRequestStatus, StockUnit } from './stock';

/*
 * "Puna në terren" (field execution) — shapes shared with nestjs-api's
 * /field module (contract: field-contract.md §4–§7). Shared by the staff
 * screens (Inxhinieri > Terreni, "Fazat e Projektit", the project profile)
 * and the field worker app (/terren). Keep these names stable.
 *
// ---------- Enums ----------

/** The 10 phases, in order (number 0–9). */
export enum FieldPhaseKey {
  OFFICE = 'OFFICE',
  SURVEY = 'SURVEY',
  SITE = 'SITE',
  PILES = 'PILES',
  STRUCTURE = 'STRUCTURE',
  TRENCHES = 'TRENCHES',
  PANELS = 'PANELS',
  INVERTERS = 'INVERTERS',
  TESTING = 'TESTING',
  HANDOVER = 'HANDOVER',
}

export enum FieldPhaseStatus {
  NOT_STARTED = 'NOT_STARTED',
  IN_PROGRESS = 'IN_PROGRESS',
  DONE = 'DONE',
}

/** DRAFT lives only on the phone (localStorage), never on the server. */
export enum FieldReportStatus {
  SUBMITTED = 'SUBMITTED',
  APPROVED = 'APPROVED',
  RETURNED = 'RETURNED',
}

/** How a phase's report field is filled (see ReportField). */
export enum ReportFieldType {
  NUMBER = 'NUMBER',
  /** Done today, shown "nga {total}"; the phase's progress field. */
  NUMBER_OF_TOTAL = 'NUMBER_OF_TOTAL',
  YES_NO_NOTE = 'YES_NO_NOTE',
  /** A measured number with its unit (Këndi °, Thellësia m). */
  VALUE = 'VALUE',
  /** Photos required for this field (sent as photos with this fieldKey). */
  PHOTO = 'PHOTO',
  /** A pdf/dwg (sent as files with this fieldKey). */
  FILE = 'FILE',
  DATE = 'DATE',
  KWH = 'KWH',
  TEXT = 'TEXT',
  ZONE = 'ZONE',
  /** A count plus photos ("Shtylla me refuzim"). */
  NUMBER_PHOTO = 'NUMBER_PHOTO',
  NUMBER_NOTE = 'NUMBER_NOTE',
  /** Cable metres per type (DC, AC, komunikim, tokëzim). */
  NUMBER_BY_TYPE = 'NUMBER_BY_TYPE',
  /** A list of numbers (Voc per string). */
  VALUES_LIST = 'VALUES_LIST',
}

/** STAFF logs in with email; FIELD_WORKER (the contractor) with phone + PIN. */
export enum UserKind {
  STAFF = 'STAFF',
  FIELD_WORKER = 'FIELD_WORKER',
}

/** What a phase's progress counts. */
export type FieldProgressUnit =
  | 'shtylla'
  | 'rreshta'
  | 'metra kanal'
  | 'panele'
  | 'inverterë'
  | 'stringje'
  | 'pika'
  | 'metra rrugë';

// ---------- The process template (GET /field/process) ----------

export interface ReportField {
  key: string;
  label: string;
  type: ReportFieldType;
  unit?: string;
  /** NUMBER_BY_TYPE: the types ("DC", "AC"…). */
  options?: string[];
  required?: boolean;
  help?: string;
}

/** YES_NO_NOTE (the server also accepts a bare boolean). */
export interface YesNoNoteValue {
  value: boolean;
  note?: string | null;
}

/** NUMBER_NOTE (the server also accepts a bare number). */
export interface NumberNoteValue {
  value: number;
  note?: string | null;
}

/** VALUES_LIST: how many and the values (a bare number[] is accepted). */
export interface ValuesListValue {
  value: number | null;
  values: number[];
}

/** NUMBER_BY_TYPE: metres per type, e.g. { DC: 120, AC: 40 }. */
export type CableByTypeValue = Record<string, number>;

/**
 * A report value by field type: NUMBER / NUMBER_OF_TOTAL / VALUE / KWH /
 * NUMBER_PHOTO → number; TEXT / DATE ('yyyy-MM-dd') → string;
 * YES_NO_NOTE → YesNoNoteValue; NUMBER_NOTE → NumberNoteValue;
 * NUMBER_BY_TYPE → CableByTypeValue; VALUES_LIST → ValuesListValue
 * (send number[] or { value, values }; the server stores the object);
 * ZONE → FieldZone. PHOTO / FILE carry no value (the files carry the key).
 */
export type FieldValue =
  | number
  | string
  | boolean
  | number[]
  | ValuesListValue
  | YesNoNoteValue
  | NumberNoteValue
  | CableByTypeValue
  | FieldZone;

export interface FieldSubphaseTemplate {
  /** '3.2' */
  code: string;
  title: string;
  description: string;
}

export interface FieldPhaseTemplate {
  key: FieldPhaseKey;
  number: number;
  title: string;
  short: string;
  goal: string;
  who: string;
  equipment: string;
  subphases: FieldSubphaseTemplate[];
  /** Rroni's checks, in order (FieldCheck.index). */
  checks: string[];
  reportFields: ReportField[];
  risks: string;
  /** PILES, TRENCHES, TESTING: mistakes cost the most. */
  critical: boolean;
  progress: { unit: FieldProgressUnit | null; fieldKey: string | null };
}

/** GET /field/process (staff) and GET /field/my/process (workers). */
export interface FieldProcess {
  phases: FieldPhaseTemplate[];
  /** '17:00' */
  reportDeadline?: string;
  workingDays?: string;
  /** "Si rrjedhin raportet", step by step. */
  flow?: string[];
  note?: string;
}

// ---------- Plan and layout ----------

/** Block + rows, as on the AutoCAD plan ("Blloku B, rreshtat 10–14"). */
export interface FieldZone {
  block: string;
  rowsFrom: number | null;
  rowsTo: number | null;
}

export interface FieldLayoutBlock {
  /** 'A' */
  name: string;
  rows: number;
  tablesPerRow?: number | null;
  postsPerTable?: number | null;
  panelsPerRow?: number | null;
}

export interface FieldLayout {
  blocks: FieldLayoutBlock[];
}

export interface FieldPlan {
  /** Filled by the service from `contractor` when the server sends that. */
  contractorId: number | null;
  contractor?: FieldContractorRef | null;
  layout: FieldLayout;
  siteLat: number | null;
  siteLng: number | null;
  /** L (m), 4.6 for 2 vertical panels. */
  panelLengthM: number | null;
  /** β (°). */
  tiltDeg: number | null;
  /** Totals the layout gives (PILES / STRUCTURE / PANELS). */
  layoutTotals?: Partial<Record<FieldPhaseKey, number>>;
  updatedAt?: string;
}

// ---------- Progress ----------

export interface FieldPhaseSummary {
  phase: FieldPhaseKey;
  status: FieldPhaseStatus;
  /** 0–100. */
  pct: number;
  /** Approved progress so far (null for OFFICE/HANDOVER). */
  done: number | null;
  total: number | null;
  unit: FieldProgressUnit | null;
  number?: number;
  /** This phase runs late by its own rate. */
  late?: boolean;
}

export interface FieldContractorRef {
  id: number;
  name: string;
}

export interface FieldProjectSummary {
  projectId: number;
  title: string;
  code: string | null;
  location: string | null;
  contractor: FieldContractorRef | null;
  /** First IN_PROGRESS, else first NOT_STARTED; null when all done. */
  currentPhase: FieldPhaseKey | null;
  /** 0–100. */
  fieldPct: number;
  phases: FieldPhaseSummary[];
  phasesInProgress?: FieldPhaseKey[];
  /** The commercial stage (ProjectStage). */
  stage?: string;
  hasPlan?: boolean;
  openProblems: number;
  /** Reports of this project waiting for Rroni. */
  pendingReviewCount?: number;
  /** After 17:00 with no report today in an active phase. */
  reportMissingToday?: boolean;
  lastReportAt: string | null;
  /** Max 6. */
  todayPhotos: { url: string; reportId: number }[];
  /** HANDOVER's plannedEnd. */
  plannedEnd: string | null;
  forecastEnd: string | null;
  late: boolean;
  lateDays: number | null;
}

export interface FieldSubphase extends FieldSubphaseTemplate {
  done: boolean;
  doneAt: string | null;
  doneBy: PersonRef | null;
  note: string | null;
}

export interface FieldCheck {
  index: number;
  label: string;
  done: boolean;
  doneAt: string | null;
  doneBy: PersonRef | null;
  note: string | null;
}

export interface FieldPhaseDetail extends FieldPhaseSummary {
  plannedStart: string | null;
  plannedEnd: string | null;
  startedAt: string | null;
  doneAt: string | null;
  /** Mean of the last 5 report-days (units/day); null without reports. */
  dailyRate: number | null;
  daysLeft: number | null;
  forecastEnd: string | null;
  late: boolean;
  lateDays?: number | null;
  /** "Faza 3 · Shtyllat do të vonohet 3 ditë sipas ritmit." */
  warning?: string | null;
  doneBy?: PersonRef | null;
  /** Why it was closed with open sub-phases. */
  doneReason?: string | null;
  title?: string;
  short?: string;
  critical?: boolean;
  /** The total was typed by hand (not from the layout). */
  totalManual?: boolean;
  subphasesDone?: number;
  checksDone?: number;
  subphases: FieldSubphase[];
  checks: FieldCheck[];
}

export interface FieldProjectDetail extends Omit<
  FieldProjectSummary,
  'phases'
> {
  plan: FieldPlan | null;
  phases: FieldPhaseDetail[];
  /** Assigned field workers (without their project lists). */
  workers: FieldWorkerRef[];
  /** The 20 most recent, newest first (the server's `recentReports`). */
  reports: FieldReport[];
}

export interface FieldOverview {
  projects: FieldProjectSummary[];
  pendingReviewCount: number;
  /** True at any hour of a working day: warn only once deadlinePassed. */
  missingReportsToday: { projectId: number; title: string }[];
  /** '17:00' */
  reportDeadline?: string;
  /** Past 17:00 Kosovo time. */
  deadlinePassed?: boolean;
  /** Kosovo's today, 'yyyy-MM-dd'. */
  today?: string;
}

// ---------- Reports ----------

export interface FieldReportPhoto {
  id: number;
  url: string;
  fieldKey: string | null;
  takenAt: string | null;
  lat: number | null;
  lng: number | null;
}

export interface FieldReportFile {
  id: number;
  url: string;
  name: string;
  mime: string;
  fieldKey?: string | null;
}

export interface FieldNeedLine {
  product: {
    id: number;
    name: string;
    unit: string;
    imageUrl: string | null;
  };
  quantity: number;
}

/** One line of a report's change history ("Historiku i ndryshimeve"). */
export interface FieldReportHistoryEntry {
  at: string;
  by: PersonRef | null;
  status: FieldReportStatus;
  /** What happened: sent, edited, resent after a return, approved, returned, reopened by staff. */
  action?:
    | 'SUBMITTED'
    | 'EDITED'
    | 'RESUBMITTED'
    | 'APPROVED'
    | 'RETURNED'
    | 'REOPENED';
  note: string | null;
  revision?: number;
  /** For EDITED / RESUBMITTED: each field that changed, before → after. */
  changes?: FieldReportChange[];
}

/** One changed field: «Puna e kryer: "86 shtylla" → "90 shtylla"». */
export interface FieldReportChange {
  /** Stable key, e.g. 'workDone', 'problems', 'photos'. */
  field: string;
  /** Albanian label, e.g. "Puna e kryer". */
  label: string;
  /** Short text of the value before / after (null = empty). Long text is cut. */
  from: string | null;
  to: string | null;
}

// ---------- Reopen (staff only) ----------
// POST /field/reports/:id/reopen  { reason: string (required, ≤ 1000) }
//   → FieldReport. Only STAFF users ("Rroni"); field workers get 403. Only an
//   APPROVED report can be reopened: it becomes RETURNED with reviewNote =
//   reason, history gets action REOPENED, and the author is notified, so the
//   reporter can fix it and send it again. Effects of the approval that
//   already happened (stock requests, phase start) stay as they are.

// ---------- Server drafts ----------
// The phone keeps its draft locally AND saves the text to the server every
// few seconds, so nothing is lost if the phone dies or the app is closed.
//   GET    /field/my/drafts            → IFieldReportDraft[] (the caller's own)
//   PUT    /field/my/drafts            FieldReportDraftPayload → IFieldReportDraft
//   DELETE /field/my/drafts/:key       → 204 (key URL-encoded)
// Sending or editing the report deletes the matching draft on the server
// (same key). Drafts older than 30 days are removed. Photos and voice stay
// on the phone (IndexedDB) until sent.
export interface IFieldReportDraft {
  /** The app's draft key: "{projectId}:{phase}:{date}" or "report:{id}". */
  key: string;
  projectId: number | null;
  reportId: number | null;
  /** The form's text values, as the app saved them. */
  data: Record<string, unknown>;
  updatedAt: string;
}

export interface FieldReportDraftPayload {
  key: string;
  projectId?: number | null;
  reportId?: number | null;
  data: Record<string, unknown>;
}

// ---------- Confirmation for irreversible actions ----------
// These requests are refused (400, message "Kërkohet konfirmimi …") unless
// the body has confirm: true — the app sends it only from a ConfirmModal:
//   PATCH /field/projects/:projectId/phases/:phase   with done: true
//   PATCH /field/workers/:id                         with active: false
//   POST  /stock/shipments/:id/cancel
//   POST  /field/reports/:id/reopen                  (reason is the confirmation)
// DELETE /projects/:id needs ?confirm=true.

export interface FieldReportAuthor {
  id: number;
  fullName: string;
  kind: UserKind;
  contractor?: FieldContractorRef | null;
}

export interface FieldReport {
  id: number;
  project: { id: number; title: string };
  phase: FieldPhaseKey;
  phaseNumber?: number;
  phaseTitle: string;
  date: string;
  zone: FieldZone | null;
  workDone: string;
  progressQty: number | null;
  progressUnit?: FieldProgressUnit | null;
  values: Record<string, FieldValue>;
  problems: string | null;
  needs: string | null;
  needLines: FieldNeedLine[];
  /** Stock requests made from needLines on approval. */
  stockRequestIds?: number[] | null;
  /** Those requests and where each stands. */
  stockRequests?: FieldReportStockRequest[];
  planTomorrow: string | null;
  status: FieldReportStatus;
  revision: number;
  reviewNote: string | null;
  reviewedBy: PersonRef | null;
  reviewedAt: string | null;
  submittedBy: FieldReportAuthor;
  createdAt: string;
  updatedAt: string;
  photos: FieldReportPhoto[];
  problemPhotos: FieldReportPhoto[];
  files: FieldReportFile[];
  voice: { id?: number; url: string; durationSec: number | null } | null;
  history: FieldReportHistoryEntry[];
}

/** One page of a project's reports (GET /field/projects/:id/reports). */
export interface FieldReportPage {
  items: FieldReport[];
  /** The id to ask the next page from; null on the last page. */
  nextCursor: number | null;
  /** Per state, for the same search. */
  counts: Record<'all' | FieldReportStatus, number>;
}

export interface FieldReportPageQuery {
  phase?: FieldPhaseKey;
  status?: FieldReportStatus;
  q?: string;
}

/** A stock request made from a report's needs, with its state. */
export interface FieldReportStockRequest {
  id: number;
  status: StockRequestStatus;
  quantity: number;
  rejectReason: string | null;
  product: { name: string; unit: StockUnit };
}

export interface FieldReportFilters {
  projectId?: number;
  phase?: FieldPhaseKey;
  status?: FieldReportStatus;
  /** 'yyyy-MM-dd' */
  from?: string;
  to?: string;
}

// ---------- People ----------

export interface FieldContractor {
  id: number;
  name: string;
  phone: string | null;
  notes: string | null;
}

/** A worker as listed on a project. */
export interface FieldWorkerRef {
  id: number;
  fullName: string;
  phone: string | null;
  contractor: FieldContractorRef | null;
  active: boolean;
}

/** A contractor's login (User.kind FIELD_WORKER), GET /field/workers. */
export interface FieldWorker extends FieldWorkerRef {
  /** The projects he may report on. */
  projects: { id: number; title: string }[];
  projectIds?: number[];
  /** Locked after 5 wrong PINs (until lockedUntil). */
  locked?: boolean;
  lockedUntil?: string | null;
  lastReportAt?: string | null;
  createdAt?: string;
}

// ---------- Worker app (/field/my/*) ----------

export interface FieldMyProject {
  projectId: number;
  title: string;
  location: string | null;
  currentPhase: FieldPhaseKey | null;
  phasesInProgress: FieldPhaseKey[];
  todayReport: FieldMyTodayReport | null;
  /** Every report he sent today on this project (one per phase). */
  todayReports?: FieldMyTodayReport[];
  reportMissingToday: boolean;
  layoutBlocks: FieldLayoutBlock[];
  code?: string | null;
  contractor?: FieldContractorRef | null;
  phases?: FieldPhaseSummary[];
  /** 0–100. */
  fieldPct?: number;
  /** Kosovo's today, 'yyyy-MM-dd'. */
  today?: string;
}

export interface FieldMyTodayReport {
  id: number;
  status: FieldReportStatus;
  phase?: FieldPhaseKey;
  reviewNote?: string | null;
}

/** GET /field/my/products: what a worker can ask for (no prices). */
export interface FieldProduct {
  id: number;
  name: string;
  sku: string | null;
  unit: StockUnit;
  category: string | null;
  imageUrl: string | null;
}

// ---------- Live events (GET /field/events, SSE) ----------

export type FieldEventType =
  'report.submitted' | 'report.reviewed' | 'phase.updated' | 'plan.updated';

export interface FieldEvent {
  type: FieldEventType;
  projectId: number;
  reportId?: number;
  phase?: FieldPhaseKey;
}

// ---------- Payloads ----------

/** POST /auth/pin-login (phone as typed: 044…, +383 44…, 38344…). */
export interface PinLoginPayload {
  phone: string;
  pin: string;
}

/** Same as the email login (user.kind = FIELD_WORKER). */
export type PinLoginResponse = AuthResponse;

/** A photo to send, with where and when it was taken. */
export interface FieldPhotoUpload {
  file: File;
  /** The report field it proves (PHOTO / NUMBER_PHOTO), else general. */
  fieldKey?: string | null;
  takenAt?: string | null;
  lat?: number | null;
  lng?: number | null;
}

export interface FieldFileUpload {
  file: File;
  fieldKey?: string | null;
}

export interface FieldNeedLineInput {
  productId: number;
  quantity: number;
}

/**
 * A daily report, sent as multipart (POST /field/my/reports, POST
 * /field/reports for staff, PATCH /field/my/reports/:id).
 */
export interface FieldReportSubmission {
  projectId: number;
  phase: FieldPhaseKey;
  /** 'yyyy-MM-dd'; today when left out (only today or yesterday). */
  date?: string;
  zone: FieldZone | null;
  workDone: string;
  values: Record<string, FieldValue>;
  problems?: string;
  needs?: string;
  needLines?: FieldNeedLineInput[];
  planTomorrow?: string;
  photos: FieldPhotoUpload[];
  problemPhotos: FieldPhotoUpload[];
  files: FieldFileUpload[];
  voice?: File | null;
  voiceSeconds?: number;
  /** PATCH only: files of the report to drop. */
  removeFileIds?: number[];
  /** Staff POST only: approve his own report at once (server default true). */
  autoApprove?: boolean;
}

export interface FieldPlanPayload {
  contractorId?: number | null;
  /** Replaces the project's assigned field workers. */
  workerIds?: number[];
  layout?: FieldLayout;
  siteLat?: number | null;
  siteLng?: number | null;
  panelLengthM?: number | null;
  tiltDeg?: number | null;
}

export interface FieldPhasePatch {
  plannedStart?: string | null;
  plannedEnd?: string | null;
  total?: number | null;
  /** "Fillo fazën". */
  status?: FieldPhaseStatus.IN_PROGRESS;
  /** "Shëno fazën të kryer" (needs every check; sub-phases or force). */
  done?: true;
  force?: boolean;
  reason?: string;
  /** Required with done: true; sent only from the ConfirmModal. */
  confirm?: boolean;
}

/** A sub-phase or a check ticked/unticked. */
export interface FieldTickPatch {
  done: boolean;
  note?: string;
}

export interface FieldWorkerPayload {
  fullName?: string;
  phone?: string;
  contractorId?: number | null;
  /** 4–6 digits; required when adding. */
  pin?: string;
  active?: boolean;
  projectIds?: number[];
  /** Required with active: false; sent only from the ConfirmModal. */
  confirm?: boolean;
}

export interface FieldContractorPayload {
  name: string;
  phone?: string | null;
  notes?: string | null;
}

export interface FieldApprovePayload {
  /** Turn the report's material lines into stock requests to Besi. */
  createStockRequests?: boolean;
}

// ---------- Weather (GET /field/projects/:id/weather) ----------

export type FieldWeatherKind =
  'SUN' | 'CLOUD' | 'FOG' | 'RAIN' | 'SNOW' | 'STORM';

export interface FieldWeatherWarning {
  level: 'WARNING' | 'DANGER';
  kind: 'STORM' | 'WIND' | 'RAIN' | 'SNOW' | 'FROST' | 'HEAT';
  /** "Shi · 11 mm" */
  title: string;
  /** "Mund të ndalet puna në shtyllat, kanalet." */
  text: string;
}

export interface FieldWeatherDay {
  /** 'yyyy-MM-dd' */
  date: string;
  /** "Shi", "Kthjellët"… */
  label: string;
  kind: FieldWeatherKind;
  tMin: number;
  tMax: number;
  rainMm: number;
  rainProb: number | null;
  windMs: number;
  gustMs: number;
  /** For the phases now running; empty when nothing is in the way. */
  warnings: FieldWeatherWarning[];
}

export interface FieldWeather {
  /** null until the site's location is set on the plan. */
  location: { lat: number; lng: number } | null;
  phases: FieldPhaseKey[];
  /** The next 3 days; empty when the forecast can't be had. */
  days: FieldWeatherDay[];
  fetchedAt: string | null;
}
