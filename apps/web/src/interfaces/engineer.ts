import type { PersonRef } from './common';
import type { ProjectEventKind, SiteType } from './projects';
import type { StockUnit } from './stock';

// Shapes returned by nestjs-api's /engineer endpoints (the engineer's
// workspace, "Inxhinieri"). The 7 phases are worked out by the server from
// the project's stage. Timestamps are ISO strings, agenda times 'HH:mm'.

/** The 7 phases the engineer sees, in order (the client's PDF, p.6). */
export enum EngineerPhase {
  VISIT = 'VISIT',
  DESIGN = 'DESIGN',
  OFFER = 'OFFER',
  STOCK = 'STOCK',
  INSTALL = 'INSTALL',
  GRID = 'GRID',
  HANDOVER = 'HANDOVER',
}

/** The chip on a project card. */
export enum EngineerProjectStatus {
  ON_SITE = 'ON_SITE',
  OFFER = 'OFFER',
  LATE = 'LATE',
  VISIT_TODAY = 'VISIT_TODAY',
  ON_TRACK = 'ON_TRACK',
  DONE = 'DONE',
}

export enum RoofType {
  PITCHED_TILE = 'PITCHED_TILE',
  PITCHED_METAL = 'PITCHED_METAL',
  FLAT = 'FLAT',
  GROUND = 'GROUND',
}

export enum AgendaKind {
  VISIT = 'VISIT',
  WORK = 'WORK',
  OFFER = 'OFFER',
  DEADLINE = 'DEADLINE',
}

/** The team rule: request → Besi approves → the engineer confirms pickup. */
export enum MaterialRequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  PICKED_UP = 'PICKED_UP',
  REJECTED = 'REJECTED',
}

/** What the one button on a "Pret nga ty" card does. */
export enum WaitingAction {
  CONFIRM_PICKUP = 'CONFIRM_PICKUP',
  OPEN_OFFER = 'OPEN_OFFER',
  OPEN_PROJECT = 'OPEN_PROJECT',
  /** An offer waits for this owner's decision (Ofertat). */
  DECIDE_OFFER = 'DECIDE_OFFER',
}

export enum StockKind {
  PANEL = 'PANEL',
  INVERTER = 'INVERTER',
  CABLE = 'CABLE',
  MOUNTING = 'MOUNTING',
}

/**
 * One item of a phase's checklist. Measured work ("Kanali", 60 m) has a
 * target and the amount done so far; it is done when it reaches it.
 */
export interface IEngineerTask {
  id: number;
  label: string;
  done: boolean;
  target: number | null;
  progress: number | null;
  /** 'm', 'copë'… for measured work. */
  unit: string | null;
}

export interface IFieldReport {
  id: number;
  createdAt: string;
  phase: EngineerPhase;
  note: string;
  photoCount: number;
  voiceSeconds: number;
  /**
   * What was read from the voice message (empty until transcription).
   * The photos and the voice file come with the project's reports
   * (GET /projects/:id/reports, same ids).
   */
  bullets: string[];
}

export interface IEngineerProject {
  id: number;
  name: string;
  client: string;
  phone: string | null;
  city: string;
  siteType: SiteType;
  /** Null until the system is designed. */
  kwp: number | null;
  phase: EngineerPhase;
  /** The last phase is closed too. */
  finished: boolean;
  status: EngineerProjectStatus;
  /** "KEDS" in "Vonohet: KEDS". */
  lateReason: string | null;
  /** Something of this project is on today's agenda. */
  today: boolean;
  /** The current phase's checklist. */
  tasks: IEngineerTask[];
  /** Newest first. */
  reports: IFieldReport[];
}

export interface IAgendaItem {
  /** A stage due today has the project's id, negative. */
  id: number;
  /** Null for a deadline (no hour). */
  time: string | null;
  kind: AgendaKind;
  title: string;
  detail: string;
  projectId: number | null;
}

export interface IWaitingItem {
  id: number;
  /** Who waits: "Besi", "Edoni". */
  from: string;
  title: string;
  detail: string;
  action: WaitingAction;
  /** Null for an offer without a project (DECIDE_OFFER). */
  projectId: number | null;
  /** The request to confirm, for CONFIRM_PICKUP. */
  requestId: number | null;
  /** The offer to decide, for DECIDE_OFFER. */
  offerId?: number | null;
  /** Past the answer deadline (DECIDE_OFFER). */
  late?: boolean;
}

export interface IEngineerToday {
  agenda: IAgendaItem[];
  waiting: IWaitingItem[];
  activeCount: number;
  lateCount: number;
}

export interface IEngineerStockItem {
  id: number;
  name: string;
  kind: StockKind | null;
  unit: StockUnit;
  onHand: number;
  /** Reserved for projects (approved requests not picked up yet). */
  reserved: number;
  /** Reported damaged in the warehouse, waiting for a decision. */
  damaged: number;
  /** Signed link relative to the API (apiFileUrl()); null without a photo. */
  imageUrl: string | null;
  imageCredit: string | null;
}

export interface IMaterialRequest {
  id: number;
  itemId: number;
  itemName: string;
  unit: StockUnit;
  quantity: number;
  /** Null (projectName '') only for a request whose project is gone. */
  projectId: number | null;
  projectName: string;
  status: MaterialRequestStatus;
  /** Why the stock manager refused it, when REJECTED. */
  rejectReason: string | null;
  createdAt: string;
}

export interface IEngineerStock {
  items: IEngineerStockItem[];
  requests: IMaterialRequest[];
}

// ---------- Calculator ----------

export interface ICalcPanel {
  /** The stock item it comes from. */
  id: number;
  name: string;
  watts: number;
  /** Open-circuit voltage, V; null until filled in at the stock. */
  voc: number | null;
  price: number;
  free: number;
  imageUrl: string | null;
  imageCredit: string | null;
}

export interface ICalcInverter {
  id: number;
  name: string;
  kw: number;
  /** Max DC input voltage, V; null until filled in at the stock. */
  vmax: number | null;
  price: number;
  free: number;
  imageUrl: string | null;
  imageCredit: string | null;
}

/** Cable and mounting as the stock has them, for the free-stock check. */
export interface ICalcStockLine {
  id: number;
  name: string;
  unit: StockUnit;
  free: number;
  imageUrl: string | null;
  imageCredit: string | null;
}

/** What the calculator picks from: the stock's panels and inverters. */
export interface ISolarCatalog {
  panels: ICalcPanel[];
  inverters: ICalcInverter[];
  cable: ICalcStockLine | null;
  mounting: ICalcStockLine | null;
}

/** The numbers the engineer sets once ("Cilësimet"). */
export interface ICalcParams {
  /** kWh per kWp a year; null = the city's value. */
  specificYieldOverride: number | null;
  dcAcRatio: number;
  panelAreaM2: number;
  spaceFactor: number;
  coldFactor: number;
  cableReserve: number;
  electricityPrice: number;
  marginPct: number;
  labourPerKwp: number;
  transportEur: number;
  mountingPerPanel: number;
  cablePerM: number;
}

export interface ISolarCalcInput {
  annualKwh: number;
  /** The city's specific yield, kWh/kWp a year. */
  cityYield: number;
  roofAreaM2: number;
  distanceM: number;
  /** Null = the first panel of the catalog. */
  panelId: number | null;
  /** Null = the smallest inverter that is big enough. */
  inverterId: number | null;
}

export interface IStockNeed {
  /** The stock item. */
  id: number;
  name: string;
  unit: StockUnit;
  need: number;
  free: number;
  short: boolean;
}

export type CalcWarning =
  | { kind: 'ROOF'; neededM2: number; roofM2: number }
  | { kind: 'STRING'; maxPerString: number; strings: number }
  | { kind: 'INVERTER_SMALL'; neededKw: number; inverterKw: number }
  | { kind: 'NO_INVERTER' }
  | { kind: 'STOCK'; names: string[] }
  /** Voc or Vmax missing: the string check is skipped. */
  | { kind: 'SPECS'; productId: number; name: string };

/** Every step of the 13 formulas, so each can be shown and checked. */
export interface ISolarCalcResult {
  specificYield: number;
  /** 1 */
  kwpNeeded: number;
  panel: ICalcPanel;
  /** 2 */
  panelCount: number;
  /** 3 */
  realKwp: number;
  /** 4 */
  roofNeededM2: number;
  /** 5 */
  inverterKwNeeded: number;
  inverter: ICalcInverter | null;
  /** 6 */
  maxPanelsPerString: number;
  strings: number;
  /** 7 */
  cableM: number;
  /** 8 */
  annualProductionKwh: number;
  coveragePct: number;
  /** 9 */
  annualSavingEur: number;
  materials: {
    panels: number;
    inverter: number;
    cable: number;
    mounting: number;
    total: number;
  };
  labourEur: number;
  /** 10, rounded to €10 */
  offerPrice: number;
  /** 11 */
  paybackYears: number | null;
  /** 12 */
  stock: IStockNeed[];
  stockOk: boolean;
  warnings: CalcWarning[];
}

export interface ICityYield {
  city: string;
  /** kWh a year per kWp. */
  yield: number;
}

/** GET /engineer/settings: one set for the whole team. */
export interface ICalcSettings {
  params: ICalcParams;
  cityYields: ICityYield[];
  /** The stock items the calculator takes cable and mounting from. */
  cableProductId: number | null;
  mountingProductId: number | null;
  updatedAt: string | null;
  updatedBy: PersonRef | null;
}

export type CalcSettingsPayload = Omit<
  ICalcSettings,
  'updatedAt' | 'updatedBy'
>;

/** A saved calculation; the server recomputes `result` itself. */
export interface ISolarCalculation {
  id: number;
  createdAt: string;
  projectId: number | null;
  clientName: string;
  city: string;
  roofType: RoofType;
  input: ISolarCalcInput;
  result: ISolarCalcResult;
}

export type SolarCalculationPayload = Omit<
  ISolarCalculation,
  'id' | 'createdAt' | 'result'
>;

// ---------- Payloads ----------

export interface TaskUpdatePayload {
  projectId: number;
  taskId: number;
  done?: boolean;
  /** For measured work: the amount done so far… */
  progress?: number;
  /** …and the whole (the server needs one before any progress). */
  target?: number;
}

export interface MaterialRequestPayload {
  projectId: number;
  lines: { itemId: number; quantity: number }[];
}

export interface AgendaItemPayload {
  projectId: number;
  /** 'HH:mm'; the day is today. */
  time: string;
  title: string;
  detail: string;
  kind?: ProjectEventKind;
}

/** "Projektet": all, late ones, today's. */
export type EngineerProjectsFilter = 'ALL' | 'LATE' | 'TODAY';

/** A note in the engineer's notebook ("Shënime"); only its writer sees it. */
export interface IEngineerNote {
  id: number;
  title: string | null;
  body: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
  project: { id: number; title: string } | null;
  /** Signed links (relative to the API). */
  photos: { id: number; url: string }[];
}

export interface EngineerNotePayload {
  title?: string | null;
  /** May be empty when the note has photos. */
  body?: string;
  pinned?: boolean;
  projectId?: number | null;
  /** Only when writing a new note: its photos, sent with it. */
  photos?: File[];
}
