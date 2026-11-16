// "Stoku doganor" (changes U22, U23, U24): the records behind the three
// screens. In this UI round they are mock data (api/customsMock.ts); a
// later round turns them into tables. Spec: docs/STOKU-DOGANOR.md.

/** A calendar day, 'yyyy-mm-dd'. */
export type IsoDay = string;
/** A moment, ISO 8601. */
export type IsoMoment = string;

export type DocumentState = 'uploaded' | 'missing' | 'expected';

export interface ShipmentDocument {
  name: string;
  state: DocumentState;
}

/** Goods that arrived in the customs warehouse ("dërgesa doganore"). */
export interface CustomsShipment {
  /** DRG-YYYY-NNN */
  number: string;
  productId: number;
  quantity: number;
  /** Null while not entered: the UI shows "—". */
  supplier: string | null;
  container: string | null;
  arrivedOn: IsoDay;
  dudOpened: boolean;
  /** € per day in the customs warehouse; null while not agreed. */
  storageCostPerDay: number | null;
  documents: ShipmentDocument[];
}

/** Stock held for a project, before a release is requested. */
export interface CustomsReservation {
  id: number;
  productId: number;
  project: ProjectRef;
  quantity: number;
  neededOn: IsoDay;
  /** Set once a release was requested for it: it then counts there. */
  releaseNumber: string | null;
}

export interface ProjectRef {
  id: number;
  title: string;
  /** "park në tokë", "çati fabrike"… */
  kind: string | null;
}

export type Destination = 'site' | 'main_depot' | 'second_depot';

/** The six steps, in order. */
export type StepNumber = 1 | 2 | 3 | 4 | 5 | 6;

export interface StepRecord {
  step: StepNumber;
  doneAt: IsoMoment;
  doneBy: string;
}

/** Who sent a request. */
export interface Requester {
  id: number | null;
  name: string;
  /**
   * The stock manager himself: nobody approves their own request, so an
   * admin approves this one.
   */
  managesStock?: boolean;
}

export type ReleaseStatus = 'open' | 'rejected' | 'cancelled' | 'received';

export interface TransportDetails {
  carrier: string;
  truckPlate: string;
  driverPhone: string;
  pickupOn: IsoDay | null;
  /** € */
  cost: number | null;
}

/** One release from customs ("zhdoganim"), from request to receipt. */
export interface CustomsRelease {
  /** ZHD-NNNN */
  number: string;
  productId: number;
  quantity: number;
  /** Oldest shipment first; more than one when the first is not enough. */
  takenFrom: { shipment: string; quantity: number }[];
  destination: Destination;
  /** Only for 'site'. */
  project: ProjectRef | null;
  receiver: string | null;
  neededOn: IsoDay | null;
  requestedBy: Requester;
  status: ReleaseStatus;
  /** The step waiting to be done (2 right after the request is sent). */
  currentStep: StepNumber;
  /** When the current step started waiting. */
  waitingSince: IsoMoment;
  done: StepRecord[];
  rejectReason: string | null;
  dudNumber: string | null;
  paymentProof: string | null;
  transport: TransportDetails | null;
  /** What really arrived (step 6). */
  receivedQuantity: number | null;
  /** Photos taken at receipt (file names). */
  receiptPhotos: string[];
}

/** Per product; only Financa changes the last three. */
export interface ProductCustomsSettings {
  /** € per piece */
  customsValue: number;
  /** 0.10 = 10 % */
  dutyRate: number;
  vatRate: number;
}

/** A product that has stock in customs (real data). */
export interface CustomsProduct {
  id: number;
  name: string;
  sku: string;
  /** Null when the product has no wattage (cables, mounts). */
  watts: number | null;
}

/** Everything the screens read, in one piece. */
export interface CustomsState {
  products: CustomsProduct[];
  shipments: CustomsShipment[];
  reservations: CustomsReservation[];
  releases: CustomsRelease[];
  settings: Record<number, ProductCustomsSettings>;
}

export interface Quantities {
  inCustoms: number;
  reserved: number;
  free: number;
}

export interface CustomsSum {
  /** Vlera doganore */
  value: number;
  /** Taksa doganore */
  duty: number;
  /** TVSH */
  vat: number;
  /** Për t'u paguar në doganë */
  toPay: number;
}

/** What a new release request carries (cards 1 and 2 of the form). */
export interface ReleaseRequest {
  productId: number;
  quantity: number;
  destination: Destination;
  project: ProjectRef | null;
  receiver: string | null;
  neededOn: IsoDay | null;
  /** The reservation this request fulfils, when opened from one. */
  reservationId: number | null;
  requestedBy: Requester;
}
