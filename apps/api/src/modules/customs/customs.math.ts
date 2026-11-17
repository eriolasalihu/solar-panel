// The customs stock's numbers, as plain functions over the records (no
// database, no Nest): the server's one implementation of the formulas of
// docs/STOKU-DOGANOR.md and section 7 of docs/STOKU-DOGANOR-LIVE.md. The
// services load the records, lock the product, and decide with these.

export const RELEASE_STEP = 4;

export type ReleaseState = 'ACTIVE' | 'COMPLETED' | 'REJECTED' | 'CANCELLED';

export interface ShipmentRecord {
  id: number;
  productId: number;
  /** What arrived: never shrinks. */
  quantity: number;
  /** 'yyyy-mm-dd' */
  arrivedOn: string;
}

export interface ReservationRecord {
  id: number;
  productId: number;
  quantity: number;
  removed: boolean;
}

export interface ReleaseRecord {
  id: number;
  productId: number;
  quantity: number;
  status: ReleaseState;
  /** The step waiting to be done (2–6). */
  currentStep: number;
  reservationId: number | null;
  receivedQuantity: number | null;
  /** Set at the approval: oldest shipment first. */
  allocations: { shipmentId: number; quantity: number }[];
}

export interface CustomsRecords {
  shipments: ShipmentRecord[];
  reservations: ReservationRecord[];
  releases: ReleaseRecord[];
}

export interface Quantities {
  inCustoms: number;
  reserved: number;
  free: number;
}

export interface ProductRates {
  /** EUR per piece */
  customsValue: number | null;
  /** 0.10 = 10 % */
  dutyRate: number | null;
  vatRate: number | null;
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

const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
const cents = (amount: number) => Math.round(amount * 100) / 100;

/** The goods are out of customs: step 4 is done. */
export const hasLeftCustoms = (release: ReleaseRecord) =>
  release.status === 'COMPLETED' ||
  (release.status === 'ACTIVE' && release.currentStep > RELEASE_STEP);

/** Still holding stock in customs: an active release before step 4 is done. */
export const holdsStock = (release: ReleaseRecord) =>
  release.status === 'ACTIVE' && release.currentStep <= RELEASE_STEP;

/** Released and not yet received: step 4 done, step 6 open. */
export const isOnRoad = (release: ReleaseRecord) =>
  release.status === 'ACTIVE' && release.currentStep > RELEASE_STEP;

/** Counts against its reservation: not rejected and not cancelled. */
const usesReservation = (release: ReleaseRecord) =>
  release.status === 'ACTIVE' || release.status === 'COMPLETED';

const allocated = (
  shipmentId: number,
  releases: ReleaseRecord[],
  which: (release: ReleaseRecord) => boolean,
) =>
  sum(
    releases
      .filter(which)
      .flatMap((r) => r.allocations)
      .filter((a) => a.shipmentId === shipmentId)
      .map((a) => a.quantity),
  );

/** How much of a shipment has left customs. */
export const releasedFromShipment = (
  shipmentId: number,
  releases: ReleaseRecord[],
) => allocated(shipmentId, releases, hasLeftCustoms);

/** What a shipment still has in customs. */
export const leftInShipment = (
  shipment: ShipmentRecord,
  releases: ReleaseRecord[],
) =>
  Math.max(0, shipment.quantity - releasedFromShipment(shipment.id, releases));

/** Approved and not yet released: "N në proces" on the shipments tab. */
export const inProcessOfShipment = (
  shipmentId: number,
  releases: ReleaseRecord[],
) => allocated(shipmentId, releases, holdsStock);

/**
 * What is still open of a reservation: its quantity without the part used
 * by releases made from it. A rejected or cancelled release gives its part
 * back, so the reservation is whole again.
 */
export function openOfReservation(
  reservation: ReservationRecord,
  releases: ReleaseRecord[],
): number {
  if (reservation.removed) return 0;
  const used = sum(
    releases
      .filter((r) => r.reservationId === reservation.id && usesReservation(r))
      .map((r) => r.quantity),
  );
  return Math.max(0, reservation.quantity - used);
}

/**
 * A product's three quantities. Në doganë: every shipment's quantity minus
 * what was released. Rezervuar: the open part of the reservations plus the
 * releases before step 4, every piece counted once. I lirë: the rest,
 * never below 0.
 */
export function quantitiesOf(
  productId: number,
  records: CustomsRecords,
): Quantities {
  const inCustoms = sum(
    records.shipments
      .filter((s) => s.productId === productId)
      .map((s) => leftInShipment(s, records.releases)),
  );
  const reserved =
    sum(
      records.reservations
        .filter((r) => r.productId === productId)
        .map((r) => openOfReservation(r, records.releases)),
    ) +
    sum(
      records.releases
        .filter((r) => r.productId === productId && holdsStock(r))
        .map((r) => r.quantity),
    );
  return { inCustoms, reserved, free: Math.max(0, inCustoms - reserved) };
}

/** Released and not yet received, for a product. */
export const onRoadOf = (productId: number, records: CustomsRecords) =>
  sum(
    records.releases
      .filter((r) => r.productId === productId && isOnRoad(r))
      .map((r) => r.quantity),
  );

/**
 * The most a new request may ask for: the product's free quantity, plus
 * the open part of the reservation it is made from (those pieces are
 * already held for this request's project).
 */
export function requestLimit(
  productId: number,
  reservationId: number | null,
  records: CustomsRecords,
): number {
  const { inCustoms, free } = quantitiesOf(productId, records);
  const own = records.reservations.find(
    (r) => r.id === reservationId && r.productId === productId,
  );
  const ownOpen = own ? openOfReservation(own, records.releases) : 0;
  return Math.min(inCustoms, free + ownOpen);
}

/**
 * The most a reservation may hold: the free quantity, plus what this
 * reservation itself already holds (when it is being changed).
 */
export function reservationLimit(
  productId: number,
  reservationId: number | null,
  records: CustomsRecords,
): number {
  return requestLimit(productId, reservationId, records);
}

/**
 * Which shipments a release takes from: the oldest shipment of the product
 * first, then the next when one is not enough. What other approved
 * releases already hold in a shipment is left alone. The result may cover
 * less than the quantity when the shipments do not have it.
 */
export function allocate(
  productId: number,
  quantity: number,
  records: Pick<CustomsRecords, 'shipments' | 'releases'>,
): { shipmentId: number; quantity: number }[] {
  const taken: { shipmentId: number; quantity: number }[] = [];
  let left = quantity;
  const oldestFirst = records.shipments
    .filter((s) => s.productId === productId)
    .sort((a, b) => a.arrivedOn.localeCompare(b.arrivedOn) || a.id - b.id);
  for (const shipment of oldestFirst) {
    if (left <= 0) break;
    const available =
      leftInShipment(shipment, records.releases) -
      inProcessOfShipment(shipment.id, records.releases);
    const take = Math.min(left, Math.max(0, available));
    if (take > 0) {
      taken.push({ shipmentId: shipment.id, quantity: take });
      left -= take;
    }
  }
  return taken;
}

/** kWp = pieces × watt per piece ÷ 1000. Null without a wattage ("—"). */
export const kwpOf = (pieces: number, watts: number | null) =>
  watts ? (pieces * watts) / 1000 : null;

/**
 * The customs sum for a quantity. Vlera = quantity × value per piece;
 * Taksa = Vlera × duty rate; TVSH = (Vlera + Taksa) × VAT rate; to pay =
 * Taksa + TVSH. Null while the product has no value or rates ("—").
 */
export function customsSum(
  quantity: number,
  rates: ProductRates | null | undefined,
): CustomsSum | null {
  if (
    !rates ||
    rates.customsValue === null ||
    rates.dutyRate === null ||
    rates.vatRate === null
  ) {
    return null;
  }
  const value = cents(quantity * rates.customsValue);
  const duty = cents(value * rates.dutyRate);
  const vat = cents((value + duty) * rates.vatRate);
  return { value, duty, vat, toPay: cents(duty + vat) };
}

/**
 * "Dogana për t'u paguar": the sum for everything still in customs. A
 * product without value or rates stays out of the total; `missing` says
 * how many such products there are.
 */
export function customsDue(
  productIds: number[],
  records: CustomsRecords,
  rates: (productId: number) => ProductRates | null | undefined,
): { total: number; missing: number } {
  let total = 0;
  let missing = 0;
  for (const productId of productIds) {
    const { inCustoms } = quantitiesOf(productId, records);
    if (inCustoms === 0) continue;
    const due = customsSum(inCustoms, rates(productId));
    if (due) total += due.toPay;
    else missing += 1;
  }
  return { total: cents(total), missing };
}

/** Whole days between two calendar days (b − a). */
export const daysBetween = (a: string, b: string) =>
  Math.round(
    (Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000,
  );

/** Days in customs = today minus the arrival date. */
export const daysInCustoms = (arrivedOn: string, today: string) =>
  Math.max(0, daysBetween(arrivedOn, today));

export interface ShipmentBalance {
  arrived: number;
  inCustoms: number;
  onRoad: number;
  received: number;
  /** Missing or damaged at receipt. */
  difference: number;
}

/**
 * Where every piece of a shipment is. A received release's quantity is
 * split over its shipments in their order: received pieces first, the
 * difference (missing or damaged) on the last ones.
 */
export function shipmentBalance(
  shipment: ShipmentRecord,
  releases: ReleaseRecord[],
): ShipmentBalance {
  let onRoad = 0;
  let received = 0;
  let difference = 0;
  for (const release of releases) {
    if (!hasLeftCustoms(release)) continue;
    let good =
      release.status === 'COMPLETED'
        ? Math.min(
            release.quantity,
            release.receivedQuantity ?? release.quantity,
          )
        : 0;
    for (const part of release.allocations) {
      const goodHere = Math.min(part.quantity, good);
      good -= goodHere;
      if (part.shipmentId !== shipment.id) continue;
      if (release.status === 'COMPLETED') {
        received += goodHere;
        difference += part.quantity - goodHere;
      } else {
        onRoad += part.quantity;
      }
    }
  }
  return {
    arrived: shipment.quantity,
    inCustoms: shipment.quantity - onRoad - received - difference,
    onRoad,
    received,
    difference,
  };
}

/**
 * The balance check: quantity arrived = në doganë + në rrugë + received +
 * differences, with nothing below zero. True when the shipment's books
 * close.
 */
export function balanceHolds(
  shipment: ShipmentRecord,
  releases: ReleaseRecord[],
): boolean {
  const b = shipmentBalance(shipment, releases);
  return (
    b.inCustoms >= 0 &&
    b.inCustoms === leftInShipment(shipment, releases) &&
    b.arrived === b.inCustoms + b.onRoad + b.received + b.difference
  );
}
