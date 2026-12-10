import type { PersonRef } from './common';
import type { DealOutcome, DealPhase } from './deals';
import type { PartnerType } from './partners';

// Shapes returned by nestjs-api's /projects endpoints. Calendar dates
// (stageDueAt, startDate, event dates) are 'yyyy-MM-dd' strings, times
// 'HH:mm'; timestamps (createdAt, doneAt…) are ISO strings.

/** The 9 steps every project goes through, in order. */
/** The 5 stages of a project, each split into numbered steps (1.1 … 5.4). */
export enum ProjectStage {
  /** 1 Kërkesa & vizita */
  REQUEST = 'REQUEST',
  /** 2 Oferta & kontrata */
  OFFER = 'OFFER',
  /** 3 Materiali */
  MATERIAL = 'MATERIAL',
  /** 4 Instalimi (the field work, Terreni) */
  INSTALLATION = 'INSTALLATION',
  /** 5 Kyçja & dorëzimi (KEDS, acceptance, handover, warranty) */
  HANDOVER = 'HANDOVER',
}

/** The 5 board columns; each holds one or two stages. */
/** One board column per stage. */
export enum BoardColumn {
  REQUEST_VISIT = 'REQUEST_VISIT',
  OFFER_CONTRACT = 'OFFER_CONTRACT',
  MATERIAL = 'MATERIAL',
  INSTALLATION = 'INSTALLATION',
  HANDOVER = 'HANDOVER',
}

/** Worked out by the server (late, waiting…), never stored. */
export enum ProjectStatus {
  DONE = 'DONE',
  LATE = 'LATE',
  WAITING = 'WAITING',
  NEW = 'NEW',
  ON_TIME = 'ON_TIME',
}

export enum SiteType {
  HOME = 'HOME',
  BUSINESS = 'BUSINESS',
  INDUSTRY = 'INDUSTRY',
  AGRICULTURE = 'AGRICULTURE',
  EDUCATION = 'EDUCATION',
  PUBLIC = 'PUBLIC',
  OTHER = 'OTHER',
}

export enum GridConnection {
  ON_GRID = 'ON_GRID',
  HYBRID = 'HYBRID',
  OFF_GRID = 'OFF_GRID',
}

export enum ChecklistState {
  TODO = 'TODO',
  PARTIAL = 'PARTIAL',
  DONE = 'DONE',
}

export enum ProjectEventKind {
  VISIT = 'VISIT',
  INSTALL = 'INSTALL',
  DELIVERY = 'DELIVERY',
  CALL = 'CALL',
  MEETING = 'MEETING',
  DOCUMENTS = 'DOCUMENTS',
  OFFER = 'OFFER',
  OTHER = 'OTHER',
}

export enum ProjectEventStatus {
  PLANNED = 'PLANNED',
  DONE = 'DONE',
  PROBLEM = 'PROBLEM',
}

export enum IssueStatus {
  OPEN = 'OPEN',
  RESOLVED = 'RESOLVED',
}

export enum ProjectFileKind {
  DOCUMENT = 'DOCUMENT',
  PHOTO = 'PHOTO',
  /**
   * A field report's voice message (from the engineer's "Terreni"); only
   * the server sets it.
   * @public
   */
  VOICE = 'VOICE',
}

export type AlertLevel = 'DANGER' | 'WARNING' | 'INFO';

/** The tint of a "Sot" line, chosen by the server. */
export type TodayTone = 'blue' | 'amber' | 'green' | 'red' | 'gray';

/** GET /projects and the overview: one row per project. */
export interface IProjectListItem {
  id: number;
  code: string;
  title: string;
  client: { id: number; name: string };
  siteType: SiteType;
  siteDescription: string | null;
  capacityKw: number | null;
  batteryKwh: number | null;
  location: string | null;
  stage: ProjectStage;
  /** 1..5 */
  stageNumber: number;
  stageDueAt: string | null;
  /** Typed by hand, else the first open checklist item of the stage. */
  nextStep: string | null;
  /** Fazat: the phase in work (else the next) and its one person. */
  currentPhase: {
    nr: string;
    title: string;
    person: PersonRef | null;
  } | null;
  /** Fazat: who holds a phase, helps on one or brings a need (user ids). */
  phaseHolders: number[];
  status: ProjectStatus;
  /** Whole days past stageDueAt; 0 unless late. */
  daysLate: number;
  manager: PersonRef | null;
  outcome: DealOutcome;
  /** The current stage's checklist. */
  checklist: { done: number; total: number };
  updatedAt: string;
  // Kept for the pages built on the 11 phases (Overview, invoices…).
  phase: DealPhase;
  partner: { id: number; name: string };
  managerId: number | null;
  valueEur: number | null;
  createdAt: string;
}

export interface IChecklistItem {
  id: number;
  stage: ProjectStage;
  /** The stage's step ("3.2"); null on a line the team added. */
  code: string | null;
  label: string;
  /** What the step covers ("Çmimi, afati, dokumentet e furnitorit"). */
  description: string | null;
  /** Who does it ("Rroni → Besi"); null: the team. */
  owner: string | null;
  position: number;
  state: ChecklistState;
  /** e.g. "64 nga 96" for a partly done item. */
  note: string | null;
  /** "Terreni faza 6 · Montimi i paneleve" when field work ticks it. */
  fieldSource?: string | null;
  /** Measured work ("Kanali", 60 m): the whole, what is done, the unit. */
  target: number | null;
  progress: number | null;
  unit: string | null;
  doneAt: string | null;
  doneBy: PersonRef | null;
}

/** What happened in a stage, in the team's words. */
export interface IStageNote {
  id: number;
  stage: ProjectStage;
  text: string;
  author: PersonRef | null;
  createdAt: string;
}

/** One thing that happened in a stage (GET /projects/:id/stage-summary). */
export interface IStageLine {
  /** ISO time, or 'yyyy-MM-dd' for things that only have a day. */
  date: string;
  text: string;
  detail: string | null;
  person: PersonRef | null;
  tone: 'success' | 'warning' | 'danger' | null;
  /** Only on "field" lines: an engineer's field report or a quick report. */
  source?: 'FIELD_REPORT' | 'REPORT';
}

export type StageSummarySection =
  'field' | 'material' | 'documents' | 'money' | 'issues' | 'plan' | 'history';

/** Everything that happened while the project was in one stage. */
export interface IStageSummary {
  stage: ProjectStage;
  /** When it was in the stage; `to` null = still there. Empty = never. */
  periods: { from: string; to: string | null }[];
  sections: Record<StageSummarySection, IStageLine[]>;
}

export interface IProjectEvent {
  id: number;
  projectId: number;
  date: string;
  time: string | null;
  title: string;
  note: string | null;
  kind: ProjectEventKind;
  status: ProjectEventStatus;
}

export interface IProjectIssue {
  id: number;
  title: string;
  detail: string | null;
  status: IssueStatus;
  /** How it was solved; set when RESOLVED. */
  resolution: string | null;
  createdBy: PersonRef | null;
  resolvedBy: PersonRef | null;
  resolvedAt: string | null;
  createdAt: string;
  /** Set when it came from a daily field report's problems. */
  fieldReportId?: number | null;
}

/** GET /projects/issues: issues of every project. */
export interface IProjectIssueWithProject extends IProjectIssue {
  project: { id: number; title: string };
}

export interface IProjectFile {
  id: number;
  kind: ProjectFileKind;
  category: string | null;
  name: string;
  mimeType: string;
  size: number;
  /**
   * Signed for 12 hours, relative to the API root; opens inline (images,
   * PDFs). Open it through apiFileUrl().
   */
  url: string;
  /** Same file, sent as a download. */
  downloadUrl: string;
  uploadedBy: PersonRef | null;
  reportId: number | null;
  createdAt: string;
}

export interface IProjectReport {
  id: number;
  text: string;
  author: PersonRef | null;
  createdAt: string;
  photos: IProjectFile[];
  /** The voice message of an engineer's field report ("Terreni"). */
  voice: IProjectFile | null;
  voiceSeconds: number | null;
}

/** Someone outside (or the stock manager) the project is waiting for. */
export interface IWaitItem {
  key: string;
  /** The Pritje's or the stock request's id (see source). */
  id: number;
  /** "Besi", "KEDS", "Klienti", "Stoku". */
  who: string;
  what: string;
  project: { id: number; title: string };
  since: string;
  days: number;
  source: 'DEPENDENCY' | 'STOCK_REQUEST';
}

/** A rule-based warning, written by the server in Albanian. */
export interface IProjectAlert {
  key: string;
  level: AlertLevel;
  projectId: number;
  /** The whole sentence (the project's own page). */
  text: string;
  /** For the "Sot" tiles: the project's name over a short reason. */
  projectTitle: string;
  short: string;
}

/** GET /projects/:id: the whole profile. */
export interface IProjectDetail extends Omit<IProjectListItem, 'checklist'> {
  contactName: string | null;
  contactPhone: string | null;
  roofDescription: string | null;
  /** e.g. "96 × 550 W". */
  panels: string | null;
  inverter: string | null;
  connection: GridConnection;
  monthlyConsumptionKwh: number | null;
  installer: string | null;
  startDate: string | null;
  endDate: string | null;
  notes: string | null;
  stageChangedAt: string;
  /** Every stage's list, ordered by position. */
  checklist: Record<ProjectStage, IChecklistItem[]>;
  /** The current stage's list, counted. */
  checklistProgress: { done: number; total: number };
  /** Every stage's notes, oldest first. */
  stageNotes: Record<ProjectStage, IStageNote[]>;
  /** Oldest date first. */
  events: IProjectEvent[];
  /** Open first, newest first. */
  issues: IProjectIssue[];
  waits: IWaitItem[];
  alerts: IProjectAlert[];
}

/** A line of "Sot": an event, a stage due today or a late project. */
export interface ITodayItem {
  key: string;
  time: string | null;
  title: string;
  detail: string;
  projectId: number | null;
  tone: TodayTone;
  source: 'EVENT' | 'DEADLINE' | 'LATE';
  /** Only on LATE lines: days past the stage's deadline. */
  daysLate: number | null;
}

export interface IWeekDay {
  date: string;
  /** "E hënë 05.10" */
  label: string;
  isToday: boolean;
  items: {
    eventId: number;
    projectId: number;
    time: string | null;
    /** Event title · city. */
    title: string;
    kind: ProjectEventKind;
    status: ProjectEventStatus;
  }[];
}

/** GET /projects/overview: everything the "Sot" tab shows. */
export interface IProjectsOverview {
  kpis: {
    active: number;
    inWarranty: number;
    late: number;
    lateTitles: string[];
    installsThisWeek: number;
    installPlaces: string[];
    waiting: number;
    waitingWho: string[];
  };
  today: ITodayItem[];
  /** Oldest first. */
  waits: IWaitItem[];
  /** Most serious first. */
  alerts: IProjectAlert[];
  /** Late first, then by deadline, finished last. */
  projects: IProjectListItem[];
  /** Monday to Friday. */
  week: IWeekDay[];
}

/** GET /projects/:id/history: one line of what happened. */
export interface IProjectHistoryEntry {
  date: string;
  text: string;
  person: PersonRef | null;
}

export interface ProjectFilters {
  stage?: ProjectStage;
  status?: ProjectStatus;
  q?: string;
}

// Request bodies.

/** "Klient i ri": created together with the project. */
export interface NewClientPayload {
  name: string;
  type: PartnerType;
  phone?: string | null;
  email?: string | null;
}

/** POST /projects and PATCH /projects/:id (all optional on PATCH). */
export interface ProjectPayload {
  title: string;
  partnerId?: number;
  newClient?: NewClientPayload;
  siteType: SiteType;
  siteDescription?: string | null;
  location?: string | null;
  capacityKw?: number | null;
  batteryKwh?: number | null;
  valueEur?: number | null;
  managerId?: number | null;
  stageDueAt?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  monthlyConsumptionKwh?: number | null;
  notes?: string | null;
  roofDescription?: string | null;
  panels?: string | null;
  inverter?: string | null;
  connection?: GridConnection;
  installer?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  nextStep?: string | null;
  outcome?: DealOutcome;
}

/**
 * Moves the project to `stage`. The deadline is cleared on every move
 * unless sent; posting the current stage with only `stageDueAt` changes
 * the deadline.
 */
export interface StageChangePayload {
  stage: ProjectStage;
  stageDueAt?: string | null;
  /** Moves forward although the checklist isn't done; needs a reason. */
  force?: boolean;
  reason?: string;
}

export interface ProjectEventPayload {
  date: string;
  time?: string | null;
  title: string;
  note?: string | null;
  kind: ProjectEventKind;
  status?: ProjectEventStatus;
}

export interface ProjectIssuePayload {
  title?: string;
  detail?: string | null;
  status?: IssueStatus;
  resolution?: string | null;
}

export interface ProjectReportPayload {
  text: string;
  photos: File[];
}

export interface ProjectFilePayload {
  file: File;
  kind: ProjectFileKind;
  category?: string | null;
}

/** Called while a file uploads, with 0–100. */
export type UploadProgress = (percent: number) => void;

/** The tabs of the projects page, kept in `?tab=` so links can open one. */
export type ProjectsTab = 'board' | 'issues' | 'how';

/** The tabs of a project's profile, kept in `?tab=` like the page's. */
export type ProjectProfileTab =
  | 'fazat'
  | 'field'
  | 'material'
  | 'transport'
  | 'documents'
  | 'money'
  | 'issues'
  | 'history';

/**
 * Every dialog of a project's profile. One is open at a time; some carry
 * the item they edit.
 */
export type ProjectDialog =
  | { kind: 'edit' }
  | { kind: 'dueDate' }
  /** Moves on; `force` when the checklist isn't done. */
  | { kind: 'advance'; force: boolean }
  | { kind: 'report' }
  | { kind: 'material' }
  | { kind: 'event'; event?: IProjectEvent }
  | { kind: 'document' }
  | { kind: 'issue' }
  | { kind: 'resolveIssue'; issue: IProjectIssue }
  | { kind: 'wait' }
  | { kind: 'delete' };
