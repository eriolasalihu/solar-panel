import type { PersonRef } from './common';
import type { ProductCategory } from './products';

// Shapes returned by nestjs-api's /stock endpoints. Calendar dates
// (occurredAt, expectedAt, receivedAt, nextArrival) are 'yyyy-MM-dd'
// strings; timestamps (createdAt, decidedAt…) are ISO strings. Quantities
// are whole numbers in the product's unit.

export enum StockUnit {
  PIECE = 'PIECE',
  METER = 'METER',
  SET = 'SET',
  PAIR = 'PAIR',
}

/** What a login may do in the stock workspace (User.stockRole). */
export enum StockRole {
  ADMIN = 'ADMIN',
  MANAGER = 'MANAGER',
  REQUESTER = 'REQUESTER',
  VIEWER = 'VIEWER',
}

/** OUT: nothing in stock; LOW: free below the minimum; else OK. */
export enum StockStatus {
  OK = 'OK',
  LOW = 'LOW',
  OUT = 'OUT',
}

export enum StockRequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  ISSUED = 'ISSUED',
  CANCELLED = 'CANCELLED',
}

export enum StockMovementType {
  IN = 'IN',
  OUT = 'OUT',
  ADJUSTMENT = 'ADJUSTMENT',
  /** A damaged unit returned to the supplier or written off (negative). */
  DAMAGED = 'DAMAGED',
}

export enum ShipmentStatus {
  IN_TRANSIT = 'IN_TRANSIT',
  RECEIVED = 'RECEIVED',
  CANCELLED = 'CANCELLED',
}

/** A row of the merged "recent activity" feed: a movement or a request. */
export enum ActivityKind {
  IN = 'IN',
  OUT = 'OUT',
  ADJUSTMENT = 'ADJUSTMENT',
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  /** A DAMAGED movement: left the warehouse as damaged. */
  DAMAGED = 'DAMAGED',
  DAMAGE_REPORTED = 'DAMAGE_REPORTED',
  DAMAGE_DECIDED = 'DAMAGE_DECIDED',
}

/** Where damaged goods were found. */
export enum DamageLocation {
  /** On arrival, from a shipment: in the warehouse's custody. */
  ARRIVAL = 'ARRIVAL',
  WAREHOUSE = 'WAREHOUSE',
  /** Already out of the warehouse: no stock change. */
  TRANSPORT = 'TRANSPORT',
  SITE = 'SITE',
}

/** REPORTED waits for the stock manager; the others are decisions. */
export enum DamageStatus {
  REPORTED = 'REPORTED',
  REPAIRED = 'REPAIRED',
  RETURNED = 'RETURNED',
  WRITTEN_OFF = 'WRITTEN_OFF',
}

/** What the stock manager decides for a REPORTED report. */
export type DamageDecision = Exclude<DamageStatus, DamageStatus.REPORTED>;

/** TIGHT: still OK, but pending requests would take all the free stock. */
type StockAlertLevel = 'OUT' | 'LOW' | 'TIGHT';

export interface StockSpec {
  label: string;
  value: string;
}

/** The short product reference embedded in requests, movements, lines. */
export interface StockProductRef {
  id: number;
  name: string;
  sku: string;
  unit: StockUnit;
  imageUrl: string | null;
  imageCredit: string | null;
}

/** The photo fields every product shape carries. */
export type ProductPhoto = Pick<StockProductRef, 'imageUrl' | 'imageCredit'>;

/** One supplier that sells a product. */
export interface IProductSupplierLine {
  supplier: { id: number; name: string; country: string };
  main: boolean;
}

export interface ProductSuppliersPayload {
  mainSupplierId: number;
  supplierIds: number[];
}

export interface IStockProduct {
  id: number;
  name: string;
  sku: string;
  category: ProductCategory;
  unit: StockUnit;
  powerWatts: number | null;
  unitCost: number;
  salePrice: number;
  /** The main supplier (also first in `suppliers`). */
  supplier: { id: number; name: string; country: string };
  /** Every supplier that sells it, the main one first. */
  suppliers: IProductSupplierLine[];
  warehouse: { id: number; name: string } | null;
  location: string | null;
  packaging: string | null;
  storageNote: string | null;
  specs: StockSpec[];
  /**
   * The product's photo: a signed link relative to the API (open it
   * through apiFileUrl()); null when it has none.
   */
  imageUrl: string | null;
  /** "Foto: {author} · {license} · {source}" for licensed photos; else null. */
  imageCredit: string | null;
  /** Panels: open-circuit voltage, V (for the calculator's strings). */
  vocVolts: number | null;
  /** Inverters: max DC input voltage, V. */
  maxDcVolts: number | null;
  /** Panels: the area of one panel, m². */
  areaM2: number | null;
  minQuantity: number;
  /** Physically in the warehouses. */
  inStock: number;
  /** Approved requests not issued yet. */
  reserved: number;
  /** inStock − reserved − damaged. */
  free: number;
  /** Damaged in the warehouse, waiting for a decision: not usable. */
  damaged: number;
  /** Pending requests ("në pritje"). */
  requested: number;
  inTransit: number;
  /** Earliest expected arrival of a shipment carrying it. */
  nextArrival: string | null;
  status: StockStatus;
  lastIn: { occurredAt: string; quantity: number } | null;
  createdAt: string;
  updatedAt: string;
  /** Set when archived: no longer sold or stocked, history kept. */
  archivedAt?: string | null;
}

export interface IActivityItem {
  /** Unique across movements and requests, e.g. 'm-12' / 'r-7'. */
  key: string;
  kind: ActivityKind;
  date: string;
  /** Signed: + in, − out (requests are negative). */
  quantity: number;
  product: { id: number; name: string; unit: StockUnit } & ProductPhoto;
  person: PersonRef | null;
  /** Project title, shipment name or note. */
  context: string | null;
  /** DAMAGE_REPORTED / DAMAGE_DECIDED rows: the report behind them. */
  damage?: {
    reportId: number;
    status: DamageStatus;
    location: DamageLocation;
  } | null;
}

export interface IStockProductDetail extends IStockProduct {
  /** The latest 20, newest first. */
  activity: IActivityItem[];
}

export interface IStockRequest {
  id: number;
  product: StockProductRef;
  quantity: number;
  note: string | null;
  project: {
    id: number;
    title: string;
    location: string | null;
    capacityKw: number | null;
  } | null;
  status: StockRequestStatus;
  requestedBy: PersonRef;
  decidedBy: PersonRef | null;
  decidedAt: string | null;
  rejectReason: string | null;
  issuedAt: string | null;
  issuedBy: PersonRef | null;
  cancelledAt: string | null;
  createdAt: string;
}

export interface IStockMovement {
  id: number;
  type: StockMovementType;
  /** Signed: + in, − out. */
  quantity: number;
  balanceAfter: number;
  occurredAt: string;
  note: string | null;
  /** Entered as "Stoku doganor". */
  customs: boolean;
  product: StockProductRef;
  project: { id: number; title: string } | null;
  requestId: number | null;
  shipment: { id: number; name: string } | null;
  user: PersonRef | null;
  createdAt: string;
}

export interface IShipmentLine {
  id: number;
  quantity: number;
  product: StockProductRef;
}

export interface IShipmentSitePart {
  id: number;
  status: ShipmentStatus;
  project: { id: number; title: string } | null;
  lines: {
    quantity: number;
    product: { id: number; name: string; unit: StockUnit };
  }[];
}

export interface IShipment {
  id: number;
  name: string;
  origin: string | null;
  supplier: { id: number; name: string } | null;
  /** Set: straight to this project's site, never into the depot (never stock). */
  project: { id: number; title: string } | null;
  expectedAt: string;
  status: ShipmentStatus;
  receivedAt: string | null;
  receivedBy: { id: number; fullName: string } | null;
  /** A site's part of this shipment, split off when it arrived. */
  splitFrom: { id: number; name: string } | null;
  /** Where its parts went when it arrived (the rest entered the depot). */
  sentToSites: IShipmentSitePart[];
  /** The server's answer: may the person looking mark it as arrived? */
  canReceive: boolean;
  notes: string | null;
  lines: IShipmentLine[];
  createdAt: string;
}

export interface IWarehouse {
  id: number;
  name: string;
  notes: string | null;
  productCount: number;
}

export interface IStockAlert {
  productId: number;
  level: StockAlertLevel;
  /** Albanian text built by the server. */
  title: string;
  detail: string;
}

export interface IStockOverview {
  productCount: number;
  warehouseCount: number;
  /** LOW + OUT. */
  belowMinimumCount: number;
  outOfStockCount: number;
  pendingRequestCount: number;
  inTransitShipmentCount: number;
  /** On the way straight to a project's site (not stock). */
  siteShipmentCount: number;
  nextArrival: {
    shipmentId: number;
    name: string;
    origin: string | null;
    expectedAt: string;
  } | null;
  /** OUT first, then LOW, then TIGHT. */
  alerts: IStockAlert[];
  /** Damage reports waiting for a decision. */
  damagedReportCount: number;
  /** Units of those that lie in the warehouse (not usable). */
  damagedUnits: number;
}

export interface IDamageReport {
  id: number;
  product: StockProductRef;
  quantity: number;
  location: DamageLocation;
  description: string;
  project: { id: number; title: string } | null;
  shipment: { id: number; name: string } | null;
  status: DamageStatus;
  decisionNote: string | null;
  reportedBy: PersonRef;
  decidedBy: PersonRef | null;
  decidedAt: string | null;
  createdAt: string;
  /** Signed links relative to the API (open them through apiFileUrl()). */
  photos: { id: number; url: string; mime: string }[];
  /** ARRIVAL or WAREHOUSE: the units count against the warehouse stock. */
  affectsStock: boolean;
}

export interface MovementFilters {
  productId?: number;
  type?: StockMovementType;
  from?: string;
  to?: string;
}

// Request bodies.

export interface StockProfilePayload {
  unit?: StockUnit;
  minQuantity?: number;
  warehouseId?: number | null;
  location?: string | null;
  packaging?: string | null;
  storageNote?: string | null;
  specs?: StockSpec[];
  vocVolts?: number | null;
  maxDcVolts?: number | null;
  areaM2?: number | null;
}

export interface StockInPayload {
  productId: number;
  quantity: number;
  occurredAt?: string;
  note?: string | null;
  /** "Stoku doganor" instead of the normal stock. */
  customs?: boolean;
  /** The supplier the goods came from (optional). */
  supplierId?: number | null;
}

/** Where an arrival went: the depot, straight to a site, the customs depot. */
export type ReceiptPlace = 'depo' | 'objekt' | 'dogane';

/** «Furnitorët» on a product: the pieces from one supplier, each arrival. */
export interface ISupplierReceipts {
  /** null: entries with no supplier written («pa furnitor»). */
  supplier: { id: number; name: string } | null;
  total: number;
  entries: {
    date: string;
    quantity: number;
    place: ReceiptPlace;
    /** The shipment, the trip, DRG-…, or «Shto mall në stok». */
    source: string;
  }[];
}

/** «Të zëna për projekte»: one request that holds the product. */
export interface IReservation {
  /** kerkese: an approved stock request. transport: a Transporti request not loaded yet. */
  kind: 'kerkese' | 'transport';
  /** «Kërkesë #12» or KR-2026-004. */
  ref: string;
  status: 'MIRATUAR' | 'KERKUAR' | 'PLANIFIKUAR';
  project: { id: number; title: string } | null;
  quantity: number;
  requestedAt: string;
  requestedBy: PersonRef | null;
  approvedAt: string | null;
  approvedBy: PersonRef | null;
  /** Transporti: the day it is needed on site. */
  neededBy: string | null;
  note: string | null;
}

export interface IProductReservations {
  total: number;
  /** Newest reservation first. */
  entries: IReservation[];
}

/** A document kept on a product: the invoice of a stock entry, or other. */
export interface IProductDocument {
  id: number;
  productId: number;
  name: string;
  mimeType: string;
  size: number;
  createdAt: string;
  uploadedBy: PersonRef | null;
  /** The stock entry it came with ("Shto mall në stok"), if any. */
  movement: { id: number; quantity: number; occurredAt: string } | null;
  /** Signed API paths (through apiFileUrl). */
  url: string;
  downloadUrl: string;
}

/** One line of "Stoku doganor": how much of a product was added there. */
export interface ICustomsStockRow {
  product: StockProductRef;
  quantity: number;
  /** The last day some was added (yyyy-MM-dd). */
  lastAt: string | null;
}

export interface StockAdjustPayload {
  productId: number;
  countedQuantity: number;
  /** The reason; required. */
  note: string;
}

export interface StockRequestPayload {
  productId: number;
  quantity: number;
  projectId?: number | null;
  note?: string | null;
}

export interface ShipmentPayload {
  name: string;
  origin?: string | null;
  supplierId?: number | null;
  /** Set: straight to this project's site. Null: to the depot. */
  projectId?: number | null;
  expectedAt: string;
  notes?: string | null;
  /** On PATCH these replace all the shipment's lines. */
  lines: { productId: number; quantity: number }[];
}

/** POST /stock/shipments/:id/receive: the parts sent on to sites, the rest to the depot. */
export interface ReceiveShipmentPayload {
  receivedAt: string;
  toSites?: {
    projectId: number;
    lines: { productId: number; quantity: number }[];
  }[];
}

/** Sent as multipart with up to six photos (already resized). */
export interface DamageReportPayload {
  productId: number;
  quantity: number;
  location: DamageLocation;
  description: string;
  projectId: number | null;
  shipmentId: number | null;
  photos: File[];
}

export interface DamageDecisionPayload {
  decision: DamageDecision;
  note?: string | null;
}

export interface WarehousePayload {
  name: string;
  notes?: string | null;
}

/** One spreadsheet row; the server matches categories, units, names. */
export interface ImportRow {
  sku: string;
  name: string;
  category: string;
  unit?: string;
  quantity?: number;
  minQuantity?: number;
  warehouse?: string;
  location?: string;
  packaging?: string;
  supplier?: string;
  unitCost?: number;
  salePrice?: number;
}

/** ImportRow fields read as text / as numbers from a spreadsheet cell. */
export type ImportNumberField =
  'quantity' | 'minQuantity' | 'unitCost' | 'salePrice';
export type ImportTextField = Exclude<keyof ImportRow, ImportNumberField>;

export type ImportAction = 'CREATE' | 'UPDATE' | 'SKIP';

export interface IImportResult {
  created: number;
  updated: number;
  /** `row` is 1-based, counting data rows (not the header). */
  errors: { row: number; message: string }[];
  preview: { row: number; sku: string; name: string; action: ImportAction }[];
}

/**
 * Every dialog of the stock workspace. One is open at a time; the optional
 * ids preselect a product when opened from its card.
 */
export type StockDialog =
  | { kind: 'request'; productId?: number }
  | { kind: 'in'; productId?: number; customs?: boolean }
  | { kind: 'adjust'; productId?: number }
  | { kind: 'profile'; product: IStockProduct }
  | { kind: 'product'; product?: IStockProduct }
  /** ✓ asks first: what, for whom, what stays free. */
  | { kind: 'approve'; request: IStockRequest }
  /** "U mor" asks first: the stock goes down. */
  | { kind: 'issue'; request: IStockRequest }
  | { kind: 'reject'; request: IStockRequest }
  | { kind: 'cancelRequest'; request: IStockRequest }
  | { kind: 'shipment'; shipment?: IShipment }
  | { kind: 'receive'; shipment: IShipment }
  | { kind: 'cancelShipment'; shipment: IShipment }
  | { kind: 'import' }
  | { kind: 'damage'; productId?: number }
  /** The detail drawer (photos, facts, history, and the decision). */
  | { kind: 'damageDetails'; report: IDamageReport }
  | { kind: 'deleteDamage'; report: IDamageReport };

/** The tabs of the stock page, kept in `?tab=` so links can open one. */
export type StockTab =
  'products' | 'requests' | 'shipments' | 'damaged' | 'movements';

/** The stock manager's two request lists on Sot: to answer, or to hand out. */
export type StockRequestQueue = 'pending' | 'approved';
