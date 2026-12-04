import { apiClient } from '@/api/client';
import type { StockUnit } from '@/interfaces';
import type {
  LoadSummary,
  Packing,
  RequestWarning,
  TruckAccess,
  Unloading,
  Vehicle,
  VehicleFit,
  VehicleProposal,
} from '../shared/transporti-load';

// Transporti (docs/transporti and the design boards). Every route but /me
// answers 404 while the server's TRANSPORTI_V1 is off. Prices come back
// null for whoever may not see them (can.seeCost).

export type TripStatus =
  'PLANIFIKUAR' | 'NE_RRUGE' | 'DOREZUAR' | 'MBYLLUR' | 'ANULUAR';
export type RequestStatus = 'KERKUAR' | 'PLANIFIKUAR' | 'ANULUAR';
export type TransportKind =
  | 'DOREZIM_NE_OBJEKT'
  | 'DIREKT_NGA_DOGANA'
  | 'HYRJE_NE_DEPO'
  | 'MES_DEPOVE'
  | 'KTHIM';
export type Receipt = 'NE_RREGULL' | 'ME_VEREJTJE';
export type LineCondition = 'MIRE' | 'DEMTUAR';
export type PhotoKind = 'NGARKESA' | 'RRIPAT' | 'PALETA' | 'PANELET' | 'KTHIM';

export interface Person {
  id: number;
  fullName: string;
}

export interface Place {
  id: number;
  name: string;
}

export interface TransportiCan {
  view: boolean;
  ask: boolean;
  plan: boolean;
  load: boolean;
  editSite: boolean;
  editPacking: boolean;
  seeCost: boolean;
  /** A field reporter: receives for the own site only. */
  receiveOwn?: boolean;
}

export interface TransportiMe {
  enabled: boolean;
  can: TransportiCan;
  user: Person;
}

export interface ProductRef {
  id: number;
  name: string;
  sku: string;
  unit: StockUnit;
  category?: string;
  packing: Packing;
  /** Rule 7: the maker's lines for the person at the truck. */
  handling?: string[];
  manualUrl?: string | null;
}

export type MissingOutcome = 'ARRITEN' | 'HUMBEN';

export interface RequestLineView {
  id: number;
  product: ProductRef;
  pallets: number | null;
  quantity: number;
  condition: LineCondition | null;
  loaded: number | null;
  received: number | null;
  damaged: number | null;
  damageStatus: string | null;
  /** loaded − received; "në rrugë" while missingOutcome is null. */
  missing: number;
  missingOutcome: MissingOutcome | null;
  missingNote: string | null;
}

export interface ReleaseRef {
  id: number;
  number: string;
  status: string;
  step: number;
  cleared: boolean;
  waitingSince: string;
  /** The DUD numbers of the customs declaration. */
  dud: string | null;
}

export interface PhaseRef {
  id: number;
  code: string;
  nr: string;
  title: string;
  planStart: string | null;
}

export interface RequestView {
  id: number;
  number: string;
  kind: TransportKind;
  status: RequestStatus;
  projectId: number;
  neededBy: string | null;
  unloading: Unloading;
  note: string | null;
  from: Place | null;
  /** Straight from a Furnitor to the site. */
  fromSupplier: Place | null;
  to: Place | null;
  customsRelease: ReleaseRef | null;
  phase: PhaseRef | null;
  emptyPallets: number | null;
  /** «Kthe material»: photos of what goes back. */
  photoCount: number;
  receiver: Person;
  requestedBy: Person;
  createdAt: string;
  transportId: number | null;
  cancelReason: string | null;
  load: LoadSummary;
  lines: RequestLineView[];
}

export interface RoutePrice {
  projectId: number;
  project?: string;
  priceCents: number;
}

export interface VehicleRow extends Vehicle {
  carrierSupplierId?: number | null;
  note: string | null;
  active: boolean;
  /** The usual price to one site (only for who sees prices). */
  routePrices: RoutePrice[];
}

export interface Claim {
  status: 'HAPUR' | 'MBYLLUR';
  openedAt: string | null;
  closedAt: string | null;
  resolution: string | null;
}

export type TripLine = RequestLineView & { requestNumber: string };

export interface TripView {
  id: number;
  number: string;
  deliveryNote: string;
  kind: TransportKind;
  status: TripStatus;
  project: { id: number; title: string; code: string } | null;
  from: Place | null;
  to: Place | null;
  customsRelease: ReleaseRef | null;
  waitsCustoms: boolean;
  day: string;
  loadAt: string | null;
  windowFrom: string;
  windowTo: string;
  craneFrom: string | null;
  craneTo: string | null;
  distanceKm: number | null;
  fromSupplier: Place | null;
  carrierSupplier: Place | null;
  held: { at: string; reason: string | null } | null;
  bounced: { at: string; reason: string | null } | null;
  late: string | null;
  bill: {
    id: number;
    number: string;
    issuedOn: string;
    netCents: number;
    grossCents: number;
  } | null;
  vehicleId: number | null;
  vehicle: string;
  vehicleInfo: VehicleRow | null;
  carrier: string | null;
  driverName: string | null;
  plate: string | null;
  note: string | null;
  priceCents: number | null;
  extraCents: number | null;
  extraReason: string | null;
  closedAt: string | null;
  closedBy: Person | null;
  plannedBy: Person;
  plannedAt: string;
  readyAt: string | null;
  readyBy: Person | null;
  readyNote: string | null;
  loadedAt: string | null;
  loadedBy: Person | null;
  driverSigned: boolean;
  receivedAt: string | null;
  receivedBy: Person | null;
  receipt: Receipt | null;
  receiptNote: string | null;
  receiverSigned: boolean;
  cancelReason: string | null;
  issue: { id: number; title: string; status: 'OPEN' | 'RESOLVED' } | null;
  claim: Claim | null;
  photoCount: number;
  receivers: Person[];
  requests: {
    id: number;
    number: string;
    kind: TransportKind;
    projectId: number;
    requestedBy: Person;
    phase: PhaseRef | null;
    neededBy: string | null;
  }[];
  load: LoadSummary;
  lines: TripLine[];
  returnLoad: LoadSummary | null;
  returnLines: TripLine[];
  returnWaiting: boolean;
  emptyPallets: number;
}

export interface TripPhoto {
  id: number;
  kind: PhotoKind;
  label: string;
  createdAt: string;
  url: string;
}

export interface SiteSummary {
  truckAccess: TruckAccess;
  unloading: Unloading;
  liftingNote: string | null;
  palletPlace: string;
  receivingHours: string;
  maxPalletsOnSite?: number | null;
  distanceKm?: number | null;
  /** The trip page brings the phone too (fletëdërgesa). */
  receiver: Person & { phone?: string | null };
  backupReceiver: (Person & { phone?: string | null }) | null;
}

export interface TripPage extends TripView {
  driverSignatureImage: string | null;
  receiverSignatureImage: string | null;
  photos: TripPhoto[];
  proposal: VehicleProposal;
  site: SiteSummary | null;
  today: string;
  can: {
    ready: boolean;
    load: boolean;
    receive: boolean;
    receiveReturn: boolean;
    cancel: boolean;
    close: boolean;
    closeClaim: boolean;
    seeCost: boolean;
    bounce: boolean;
    reschedule: boolean;
    settleMissing: boolean;
  };
}

export type MaterialState =
  | 'COMPLETE'
  | 'PROBLEM'
  | 'TODAY'
  | 'ON_ROAD'
  | 'ASKED'
  | 'TO_SEND'
  | 'ON_SITE';

export interface SiteProfile extends SiteSummary {
  maxPalletsOnSite: number | null;
  note: string | null;
  updatedBy: Person | null;
  updatedAt: string;
}

export interface ProjectCost {
  budgetCents: number | null;
  spentCents: number;
  trips: number;
  leftCents: number | null;
  /** By kind of vehicle (crane truck, trailer, truck, van). */
  byVehicle: { name: string; cents: number; trips: number }[];
  extras: { number: string; cents: number; reason: string | null }[];
  /** "pas KR-118 rreth €260": the open requests' likely cost. */
  forecast?: {
    requests: {
      number: string;
      cents: number | null;
      vehicle: string | null;
    }[];
    cents: number;
    afterCents: number | null;
  } | null;
}

export interface ProjectProblem {
  trip: { id: number; number: string; day: string };
  lines: {
    lineId: number;
    product: ProductRef;
    damaged: number;
    missing: number;
    missingOutcome: MissingOutcome | null;
    missingNote: string | null;
    damageStatus: string | null;
  }[];
  damaged: number;
  missing: number;
  note: string | null;
  receivedAt: string | null;
  photoCount: number;
  issue: TripView['issue'];
  carrier: string | null;
  claim: (Claim & { days: number }) | null;
}

export interface ProjectTransport {
  project: { id: number; title: string; code: string };
  today: string;
  can: Omit<TransportiCan, 'view'>;
  now: string | null;
  /** Panels mounted so far (Terreni). */
  mountedPanels: number;
  numbers: {
    panels: {
      needed: number;
      onSite: number;
      pallets: number;
      palletsNeeded: number;
    } | null;
    today: {
      id: number;
      number: string;
      status: TripStatus;
      window: string;
      windowFrom: string;
      vehicle: string;
      pallets: number;
      what: string;
    }[];
    openRequests: number;
    openRequestWords: string[];
    cost: {
      spentCents: number;
      budgetCents: number | null;
      leftCents: number | null;
      extras: number;
      extraCents: number;
    } | null;
  };
  material: {
    product: ProductRef & { category: string };
    needed: number | null;
    onSite: number;
    damaged: number;
    onRoad: number;
    onRoadTrips: string[];
    comingToday: boolean;
    asked: number;
    askedIn: string[];
    missing: number;
    toSend: number | null;
    state: MaterialState;
  }[];
  trips: TripView[];
  cancelledTrips: number;
  requests: (RequestView & { joinsWith: string | null })[];
  site: SiteProfile | null;
  cost: ProjectCost | null;
  problems: ProjectProblem[];
}

export interface CatalogPhase {
  id: number;
  code: string;
  nr: string;
  title: string;
  shortTitle: string;
  status: string;
  planStart: string | null;
  planEnd: string | null;
  categories: string[];
  /** Rule 5: the day the phase runs out of its material (null: unknown). */
  runsOut: string | null;
  runsOutProduct: string | null;
  proposedDates: string[];
}

export interface TransportCatalog {
  project: { id: number; title: string; code: string };
  today: string;
  products: (ProductRef & {
    category: string;
    free: number;
    inProject: boolean;
    stillNeeded: number | null;
    onSite: number;
    perDay: number | null;
  })[];
  permitWarning: string | null;
  /** About how many pallets already wait on site. */
  palletsOnSite: number;
  warehouses: Place[];
  /** "Furnitori vendor → objekt": where a truck can come from. */
  suppliers: Place[];
  users: Person[];
  site: SiteSummary | null;
  phases: CatalogPhase[];
  releases: {
    id: number;
    number: string;
    dud: string | null;
    step: number;
    waitingSince: string;
    quantity: number;
    product: ProductRef & { category: string };
  }[];
  vehicles: Vehicle[];
}

export interface SotCard {
  id: number;
  number: string;
  kind: TransportKind;
  status: TripStatus;
  day: string;
  loadAt: string | null;
  windowFrom: string;
  windowTo: string;
  project: { id: number; title: string; code: string } | null;
  from: Place | null;
  to: Place | null;
  vehicle: string;
  plate: string | null;
  readyAt: string | null;
  waitsCustoms: boolean;
  pallets: number;
  kg: number;
  receivers: Person[];
  returnWaiting: boolean;
}

export interface TransportSot {
  today: string;
  load: SotCard[];
  receive: SotCard[];
  unplanned: {
    id: number;
    number: string;
    kind: TransportKind;
    neededBy: string | null;
    project: { id: number; title: string };
    requestedBy: Person;
    load: LoadSummary;
    waits: string;
  }[];
}

/** Besi's board (Stoku → Transporti). */
export interface TransportBoard {
  today: string;
  week: { from: string; to: string };
  can: { plan: boolean; seeCost: boolean };
  tiles: {
    today: { count: number; onRoad: number; afternoon: number };
    unplanned: { count: number; oldestWaits: string | null };
    week: { count: number; pallets: number; projects: number };
    problems: { count: number; first: string | null };
  };
  unplanned: {
    id: number;
    number: string;
    kind: TransportKind;
    project: { id: number; title: string };
    from: string;
    to: string;
    what: string;
    size: string;
    neededBy: string | null;
    phase: PhaseRef | null;
    requestedBy: Person;
    createdAt: string;
    customsRelease: ReleaseRef | null;
    chip: string;
    joinWith: { kind: 'REQUEST' | 'TRIP'; id: number; number: string } | null;
  }[];
  days: {
    day: string;
    past: boolean;
    today: boolean;
    warnings: string[];
    trips: {
      id: number;
      number: string;
      kind: TransportKind;
      status: TripStatus;
      waitsCustoms: boolean;
      customsWaitingSince: string | null;
      /** Something arrived damaged (else only missing). */
      damaged: boolean;
      loadAt: string | null;
      windowFrom: string;
      windowTo: string;
      from: string;
      to: string;
      project: { id: number; title: string; code: string } | null;
      what: string;
      size: string;
      vehicle: string;
      carrier: string | null;
      ready: boolean;
      receipt: Receipt | null;
      returnWaiting: boolean;
      hasReturn: boolean;
      priceCents: number | null;
      extraCents: number | null;
      held: boolean;
      bounced: boolean;
      late: boolean;
      craneFrom: string | null;
      craneTo: string | null;
      dud: string | null;
    }[];
  }[];
  vehicles: (VehicleRow & {
    state: {
      key: 'NE_RRUGE' | 'I_ZENE' | 'I_LIRE';
      text: string;
      trip: string | null;
    };
  })[];
  costs: {
    project: { id: number; title: string };
    spentCents: number;
    budgetCents: number | null;
  }[];
}

export type BoardTrip = TransportBoard['days'][number]['trips'][number];

export interface SiteInput {
  truckAccess: TruckAccess;
  unloading: Unloading;
  liftingNote?: string | null;
  palletPlace: string;
  receiverId: number;
  backupReceiverId?: number | null;
  receivingHours: string;
  maxPalletsOnSite?: number | null;
  distanceKm?: number | null;
  note?: string | null;
}

export interface AskInput {
  kind?: 'DOREZIM_NE_OBJEKT' | 'DIREKT_NGA_DOGANA';
  customsReleaseId?: number;
  phaseId?: number | null;
  lines: { productId: number; pallets: number | null; quantity: number }[];
  fromWarehouseId: number | null;
  /** Straight from a Furnitor: no depot stock is reserved. */
  fromSupplierId?: number | null;
  neededBy: string;
  unloading?: Unloading;
  receiverId?: number;
  note?: string | null;
  clientKey: string;
}

export interface ReturnInput {
  lines: { productId: number; quantity: number; condition: LineCondition }[];
  emptyPallets: number | null;
  toWarehouseId: number;
  neededBy: string | null;
  note: string | null;
  clientKey: string;
}

export interface PlanInput {
  requestIds: number[];
  day: string;
  loadAt?: string | null;
  windowFrom: string;
  windowTo: string;
  craneFrom?: string | null;
  craneTo?: string | null;
  distanceKm?: number | null;
  vehicleId?: number | null;
  vehicle?: string;
  carrier?: string | null;
  carrierSupplierId?: number | null;
  priceCents?: number | null;
  driverName?: string | null;
  plate?: string | null;
  note?: string | null;
}

export interface LoadInput {
  checkedLineIds: number[];
  driverName: string;
  plate: string;
  signature: string;
}

export interface ReceiveInput {
  lines: { lineId: number; received: number; damaged: number }[];
  note: string | null;
  handedOver?: { lineId: number; quantity: number }[];
  signature: string;
}

export interface CloseInput {
  priceCents: number;
  extraCents: number | null;
  extraReason: string | null;
}

export interface VehicleInput {
  name: string;
  carrier: string | null;
  size: TruckAccess;
  maxKg: number;
  palletPlaces: number;
  hasCrane: boolean;
  priceCents: number | null;
  ratePerKmCents: number | null;
  carrierSupplierId: number | null;
  note: string | null;
  active: boolean;
  routePrices?: RoutePrice[];
}

/** One request, as Besi plans it (the Plani board). */
export interface PlanView {
  request: RequestView;
  project: { id: number; title: string; code: string };
  today: string;
  nextNumbers: { trip: string; deliveryNote: string };
  proposal: VehicleProposal;
  vehicles: {
    vehicle: Vehicle;
    fit: VehicleFit;
    why: string;
    busy: {
      number: string;
      day: string;
      from: string;
      to: string;
      onRoad: boolean;
    }[];
  }[];
  hasSite: boolean;
  site: SiteSummary | null;
  returns: RequestView[];
  /** Step 6: a truck already going elsewhere with room for this load. */
  sharedTrips: {
    id: number;
    number: string;
    day: string;
    windowFrom: string;
    windowTo: string;
    project: { id: number; title: string } | null;
    vehicle: string;
    carrier: string | null;
    pallets: number;
    room: number | null;
    /** Rule 6: the same site, and the day it is needed. */
    sameSite: boolean;
    sameDay: boolean;
  }[];
  permitWarning: string | null;
  /** ACE's own vehicles: rate × km there and back. */
  kmPrice: { vehicleId: number; cents: number }[];
  cost: {
    budgetCents: number | null;
    spentCents: number;
    leftCents: number | null;
  } | null;
  can: { seeCost: boolean };
}

export type DecisionKind =
  'HELD' | 'BOUNCED' | 'LATE' | 'DAMAGE' | 'MISSING' | 'EXTRA';

export interface Decision {
  key: string;
  kind: DecisionKind;
  tripId: number;
  number: string;
  project: { id: number; title: string } | null;
  title: string;
  body: string;
  urgent: boolean;
  link: string;
  at: string;
}

export type PhaseMaterialState =
  'NE_OBJEKT' | 'NE_RRUGE' | 'PLANIFIKUAR' | 'KERKUAR' | 'PA_KERKESE';

export interface PhaseMaterial {
  phaseId: number;
  code: string;
  nr: string;
  title: string;
  planStart: string | null;
  neededBy: string | null;
  state: PhaseMaterialState;
  text: string;
  late: boolean;
  requests: { number: string; what: string; trip: string | null }[];
  link: string;
}

export interface BillTrip {
  id: number;
  number: string;
  day: string;
  vehicle: string;
  carrier: string | null;
  carrierSupplierId: number | null;
  project: { id: number; title: string } | null;
  costCents: number;
}

export interface CarrierBills {
  unmatched: BillTrip[];
  bills: {
    id: number;
    number: string;
    issuedOn: string;
    supplier: Place | null;
    netCents: number;
    grossCents: number;
    trips: BillTrip[];
    tripsCents: number;
    differenceCents: number | null;
  }[];
}

export interface DepotOptions {
  suppliers: { id: number; name: string; supplierType: string | null }[];
  releases: {
    id: number;
    number: string;
    quantity: number;
    productId: number;
    product: { name: string };
  }[];
  warehouses: Place[];
  products: { id: number; name: string; sku: string; unit: StockUnit }[];
}

export interface DepotTripInput {
  kind: 'HYRJE_NE_DEPO' | 'MES_DEPOVE';
  fromSupplierId?: number | null;
  customsReleaseId?: number | null;
  fromWarehouseId?: number | null;
  toWarehouseId: number;
  lines: { productId: number; quantity: number }[];
  day: string;
  windowFrom: string;
  windowTo: string;
  vehicleId?: number | null;
  vehicle?: string;
  priceCents?: number | null;
  note?: string | null;
}

export interface PackingInput {
  piecesPerPallet: number;
  palletWeightKg: number;
  palletStackable: boolean;
  handling?: string[];
  manualUrl?: string | null;
}

const data = <T>(p: Promise<{ data: T }>) => p.then((r) => r.data);

/** L4 "Stoku: five places for every item". */
export interface ProductPlaces {
  product: ProductRef;
  customs: { quantity: number; reserved: number; released: number };
  depot: { quantity: number; warehouse: Place | null };
  onRoad: {
    quantity: number;
    trips: {
      id: number;
      number: string;
      quantity: number;
      back: boolean;
      /** Received short, not settled yet. */
      missing: number;
    }[];
  };
  onSite: {
    quantity: number;
    projects: { id: number; title: string; quantity: number }[];
  };
  damaged: {
    quantity: number;
    where: {
      quantity: number;
      location: string;
      project: { id: number; title: string } | null;
    }[];
  };
}

/** Stoku → Doganor: the Transporti side of a customs release. */
export interface CustomsLink {
  release: {
    id: number;
    number: string;
    projectId: number | null;
    destination: string;
    waitingSince: string;
  } | null;
  request: { id: number; number: string; status: RequestStatus } | null;
  trip: {
    id: number;
    number: string;
    status: TripStatus;
    day: string;
    windowFrom: string;
    windowTo: string;
  } | null;
}

export const transportiApi = {
  me: () => data(apiClient.get<TransportiMe>('/transporti/me')),
  sot: () => data(apiClient.get<TransportSot>('/transporti/sot')),
  board: () => data(apiClient.get<TransportBoard>('/transporti/tabela')),
  vehicles: (all = false) =>
    data(
      apiClient.get<VehicleRow[]>(
        `/transporti/automjetet${all ? '?te-gjitha=1' : ''}`,
      ),
    ),
  saveVehicle: (id: number | null, input: VehicleInput) =>
    data(
      id === null
        ? apiClient.post<VehicleRow>('/transporti/automjetet', input)
        : apiClient.put<VehicleRow>(`/transporti/automjetet/${id}`, input),
    ),
  projects: (q: string) =>
    data(
      apiClient.get<
        { id: number; title: string; code: string; hasSite: boolean }[]
      >('/transporti/projektet', { params: q ? { q } : {} }),
    ),
  project: (projectId: number) =>
    data(apiClient.get<ProjectTransport>(`/transporti/projects/${projectId}`)),
  catalog: (projectId: number) =>
    data(
      apiClient.get<TransportCatalog>(
        `/transporti/projects/${projectId}/katalogu`,
      ),
    ),
  saveSite: (projectId: number, input: SiteInput) =>
    data(apiClient.put(`/transporti/projects/${projectId}/objekti`, input)),
  ask: (projectId: number, input: AskInput) =>
    data(
      apiClient.post<{ request: RequestView; warnings: RequestWarning[] }>(
        `/transporti/projects/${projectId}/kerkesat`,
        input,
      ),
    ),
  askReturn: (projectId: number, input: ReturnInput) =>
    data(
      apiClient.post<RequestView>(
        `/transporti/projects/${projectId}/kthim`,
        input,
      ),
    ),
  requestForPlan: (id: number) =>
    data(apiClient.get<PlanView>(`/transporti/kerkesat/${id}`)),
  addToRequest: (id: number, productId: number, quantity: number) =>
    data(
      apiClient.post(`/transporti/kerkesat/${id}/shto`, {
        productId,
        quantity,
      }),
    ),
  cancelRequest: (id: number, reason: string) =>
    data(apiClient.post(`/transporti/kerkesat/${id}/anulo`, { reason })),
  join: (requestId: number, transportId: number) =>
    data(
      apiClient.post<TripPage>(
        `/transporti/kerkesat/${requestId}/bashko/${transportId}`,
      ),
    ),
  plan: (input: PlanInput) =>
    data(apiClient.post<TripPage>('/transporti/planifiko', input)),
  trip: (id: number) => data(apiClient.get<TripPage>(`/transporti/${id}`)),
  ready: (id: number, note?: string | null) =>
    data(apiClient.post<TripPage>(`/transporti/${id}/gati`, { note })),
  load: (id: number, input: LoadInput) =>
    data(apiClient.post<TripPage>(`/transporti/${id}/ngarko`, input)),
  receive: (id: number, input: ReceiveInput) =>
    data(apiClient.post<TripPage>(`/transporti/${id}/prano`, input)),
  receiveReturn: (id: number, lines: { lineId: number; quantity: number }[]) =>
    data(apiClient.post<TripPage>(`/transporti/${id}/kthimi`, { lines })),
  close: (id: number, input: CloseInput) =>
    data(apiClient.post<TripPage>(`/transporti/${id}/mbyll`, input)),
  closeClaim: (id: number, resolution: string) =>
    data(
      apiClient.post<TripPage>(`/transporti/${id}/ankesa/mbyll`, {
        resolution,
      }),
    ),
  cancelTrip: (id: number, reason: string) =>
    data(apiClient.post(`/transporti/${id}/anulo`, { reason })),
  uploadPhoto: (id: number, kind: PhotoKind, file: File) => {
    const form = new FormData();
    form.append('kind', kind);
    form.append('photo', file);
    return data(apiClient.post<TripPhoto>(`/transporti/${id}/foto`, form));
  },
  uploadRequestPhoto: (requestId: number, file: File) => {
    const form = new FormData();
    form.append('photo', file);
    return data(
      apiClient.post<TripPhoto>(`/transporti/kerkesat/${requestId}/foto`, form),
    );
  },
  places: (productId: number) =>
    data(apiClient.get<ProductPlaces>(`/transporti/vendet/${productId}`)),
  customsLink: (number: string) =>
    data(
      apiClient.get<CustomsLink>(
        `/transporti/dogana/${encodeURIComponent(number)}`,
      ),
    ),
  removePhoto: (photoId: number) =>
    data(apiClient.delete(`/transporti/foto/${photoId}`)),
  packing: (productId: number, input: PackingInput) =>
    data(apiClient.put(`/transporti/paketimi/${productId}`, input)),
  bounce: (id: number, reason: string, extraCents: number | null) =>
    data(
      apiClient.post<TripPage>(`/transporti/${id}/kthyer`, {
        reason,
        extraCents,
      }),
    ),
  reschedule: (
    id: number,
    input: {
      day: string;
      windowFrom: string;
      windowTo: string;
      note?: string | null;
    },
  ) => data(apiClient.post<TripPage>(`/transporti/${id}/dite`, input)),
  settleMissing: (lineId: number, outcome: MissingOutcome, note: string) =>
    data(
      apiClient.post<TripPage>(`/transporti/rreshtat/${lineId}/mungesa`, {
        outcome,
        note,
      }),
    ),
  decisions: () => data(apiClient.get<Decision[]>('/transporti/vendimet')),
  phases: (projectId: number) =>
    data(
      apiClient.get<PhaseMaterial[]>(`/transporti/projects/${projectId}/fazat`),
    ),
  carriers: () =>
    data(
      apiClient.get<{ id: number; name: string; phone: string | null }[]>(
        '/transporti/transportuesit',
      ),
    ),
  bills: () => data(apiClient.get<CarrierBills>('/transporti/faturat')),
  matchBill: (billId: number, transportIds: number[]) =>
    data(
      apiClient.post<CarrierBills>('/transporti/faturat/perputh', {
        billId,
        transportIds,
      }),
    ),
  unmatchBill: (transportId: number) =>
    data(
      apiClient.post<CarrierBills>(`/transporti/faturat/hiq/${transportId}`),
    ),
  depotOptions: () =>
    data(apiClient.get<DepotOptions>('/transporti/depo/opsionet')),
  depotTrip: (input: DepotTripInput) =>
    data(apiClient.post<TripPage>('/transporti/depo', input)),
};
