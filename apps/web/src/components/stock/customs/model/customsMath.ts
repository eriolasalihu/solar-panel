// The customs stock's numbers and moves, as plain functions (no React, no
// API). Spec: docs/STOKU-DOGANOR.md, "Data and logic".

import type {
  CustomsRelease,
  CustomsShipment,
  CustomsState,
  CustomsSum,
  Destination,
  IsoDay,
  IsoMoment,
  ProductCustomsSettings,
  Quantities,
  ReleaseRequest,
  StepNumber,
  TransportDetails,
} from './types';

/** The step that takes the goods out of customs. */
export const RELEASE_STEP: StepNumber = 4;
export const LAST_STEP: StepNumber = 6;

const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
const cents = (amount: number) => Math.round(amount * 100) / 100;

/** The goods are out of customs: step 4 is done. */
export const hasLeftCustoms = (release: CustomsRelease) =>
  release.status === 'received' ||
  (release.status === 'open' && release.currentStep > RELEASE_STEP);

/** Still holding stock in customs: an open release before step 4 is done. */
export const holdsStock = (release: CustomsRelease) =>
  release.status === 'open' && release.currentStep <= RELEASE_STEP;

/** How much of a shipment has left customs. */
export const releasedFromShipment = (
  shipment: string,
  releases: CustomsRelease[],
) =>
  sum(
    releases
      .filter(hasLeftCustoms)
      .flatMap((r) => r.takenFrom)
      .filter((t) => t.shipment === shipment)
      .map((t) => t.quantity),
  );

/** What a shipment still has in customs. */
export const leftInShipment = (
  shipment: CustomsShipment,
  releases: CustomsRelease[],
) =>
  Math.max(
    0,
    shipment.quantity - releasedFromShipment(shipment.number, releases),
  );

/**
 * A product's three quantities. Në doganë: every shipment's quantity minus
 * what was released. Rezervuar: open reservations plus releases before
 * step 4. I lirë: the rest, never below 0.
 */
export function quantitiesOf(
  productId: number,
  state: Pick<CustomsState, 'shipments' | 'reservations' | 'releases'>,
): Quantities {
  const inCustoms = sum(
    state.shipments
      .filter((s) => s.productId === productId)
      .map((s) => leftInShipment(s, state.releases)),
  );
  const reserved =
    sum(
      state.reservations
        .filter((r) => r.productId === productId && r.releaseNumber === null)
        .map((r) => r.quantity),
    ) +
    sum(
      state.releases
        .filter((r) => r.productId === productId && holdsStock(r))
        .map((r) => r.quantity),
    );
  return { inCustoms, reserved, free: Math.max(0, inCustoms - reserved) };
}

/** The same three, for every product together. */
export function totalQuantities(state: CustomsState): Quantities {
  const each = state.products.map((p) => quantitiesOf(p.id, state));
  return {
    inCustoms: sum(each.map((q) => q.inCustoms)),
    reserved: sum(each.map((q) => q.reserved)),
    free: sum(each.map((q) => q.free)),
  };
}

/** kWp = pieces × watt per piece ÷ 1000 (0 without a wattage). */
export const kwpOf = (pieces: number, watts: number | null) =>
  watts ? (pieces * watts) / 1000 : 0;

/**
 * The customs sum for a quantity. Vlera = quantity × value per piece;
 * Taksa = Vlera × duty rate; TVSH = (Vlera + Taksa) × VAT rate; to pay =
 * Taksa + TVSH.
 */
export function customsSum(
  quantity: number,
  settings: ProductCustomsSettings,
): CustomsSum {
  const value = cents(quantity * settings.customsValue);
  const duty = cents(value * settings.dutyRate);
  const vat = cents((value + duty) * settings.vatRate);
  return { value, duty, vat, toPay: cents(duty + vat) };
}

/** "Dogana për t'u paguar": the sum for everything still in customs. */
export const customsDue = (state: CustomsState) =>
  cents(
    sum(
      state.products.map((p) => {
        const settings = state.settings[p.id];
        return settings
          ? customsSum(quantitiesOf(p.id, state).inCustoms, settings).toPay
          : 0;
      }),
    ),
  );

/** Whole days between two calendar days (b − a). */
export const daysBetween = (a: IsoDay, b: IsoDay) =>
  Math.round(
    (Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000,
  );

/** Days in customs = today minus the arrival date. */
export const daysInCustoms = (arrivedOn: IsoDay, today: IsoDay) =>
  Math.max(0, daysBetween(arrivedOn, today));

/**
 * Which shipments a release takes from: the oldest shipment of the product
 * first, continuing with the next when one is not enough. Stock already
 * held by other open releases is left alone.
 */
export function allocate(
  productId: number,
  quantity: number,
  state: Pick<CustomsState, 'shipments' | 'releases'>,
): { shipment: string; quantity: number }[] {
  const held = (shipment: string) =>
    sum(
      state.releases
        .filter(holdsStock)
        .flatMap((r) => r.takenFrom)
        .filter((t) => t.shipment === shipment)
        .map((t) => t.quantity),
    );
  const taken: { shipment: string; quantity: number }[] = [];
  let left = quantity;
  const oldestFirst = state.shipments
    .filter((s) => s.productId === productId)
    .sort((a, b) => a.arrivedOn.localeCompare(b.arrivedOn));
  for (const shipment of oldestFirst) {
    if (left <= 0) {
      break;
    }
    const available =
      leftInShipment(shipment, state.releases) - held(shipment.number);
    const take = Math.min(left, Math.max(0, available));
    if (take > 0) {
      taken.push({ shipment: shipment.number, quantity: take });
      left -= take;
    }
  }
  return taken;
}

/** The open reservation a request fulfils: same id and same product. */
const ownReservation = (
  state: Pick<CustomsState, 'reservations'>,
  productId: number,
  reservationId: number | null,
) =>
  state.reservations.find(
    (r) =>
      r.id === reservationId &&
      r.productId === productId &&
      r.releaseNumber === null,
  );

/**
 * The reservation a request would fulfil, if any: an open one, for the
 * same product, when the goods go to a site of the reservation's own
 * project. Returns its id, else null (a depot, another project or another
 * product leaves the reservation as it is).
 */
export function fulfilledReservation(
  state: Pick<CustomsState, 'reservations'>,
  reservationId: number | null,
  request: {
    productId: number | null;
    destination: Destination;
    projectId: number | null;
  },
): number | null {
  if (request.productId === null || request.destination !== 'site') {
    return null;
  }
  const own = ownReservation(state, request.productId, reservationId);
  return own && own.project.id === request.projectId ? own.id : null;
}

/**
 * The most a request may ask for: the product's free quantity, plus the
 * reservation it fulfils (that part is already held for this project).
 */
export function requestLimit(
  productId: number,
  reservationId: number | null,
  state: CustomsState,
): number {
  const { inCustoms, reserved } = quantitiesOf(productId, state);
  const own = ownReservation(state, productId, reservationId);
  // What others hold stays held; the own reservation is this request's.
  const heldByOthers = reserved - (own?.quantity ?? 0);
  return Math.min(inCustoms, Math.max(0, inCustoms - heldByOthers));
}

/**
 * Free pieces of the product left after a request: the own reservation is
 * used first, only the rest comes out of the free stock.
 */
export function freeAfterRequest(
  productId: number,
  quantity: number,
  reservationId: number | null,
  state: CustomsState,
): number {
  const own = ownReservation(state, productId, reservationId);
  const fromFree = Math.max(0, quantity - (own?.quantity ?? 0));
  return Math.max(0, quantitiesOf(productId, state).free - fromFree);
}

/** Holds a quantity between 0 and the limit, in whole pieces. */
export const clampQuantity = (quantity: number, limit: number) =>
  Math.min(Math.max(0, Math.floor(quantity) || 0), Math.max(0, limit));

/** ZHD-0007 → ZHD-0008 (ZHD-0001 when there is none yet). */
export function nextReleaseNumber(releases: CustomsRelease[]): string {
  const last = Math.max(
    0,
    ...releases.map((r) => Number(r.number.replace(/\D/g, '')) || 0),
  );
  return `ZHD-${String(last + 1).padStart(4, '0')}`;
}

const withRelease = (
  state: CustomsState,
  number: string,
  change: (release: CustomsRelease) => CustomsRelease,
): CustomsState => ({
  ...state,
  releases: state.releases.map((r) => (r.number === number ? change(r) : r)),
});

/**
 * Step 1: the request is sent. The quantity becomes Rezervuar; nothing
 * leaves customs yet. A reservation it fulfils moves into it: wholly when
 * the request covers it, else the rest stays reserved. A reservation for
 * another product or project, or a depot request, leaves it untouched.
 */
export function sendRequest(
  state: CustomsState,
  request: ReleaseRequest,
  now: IsoMoment,
): { state: CustomsState; release: CustomsRelease } {
  const number = nextReleaseNumber(state.releases);
  const onSite = request.destination === 'site';
  const release: CustomsRelease = {
    number,
    productId: request.productId,
    quantity: request.quantity,
    takenFrom: allocate(request.productId, request.quantity, state),
    destination: request.destination,
    project: onSite ? request.project : null,
    receiver: onSite ? request.receiver : null,
    neededOn: onSite ? request.neededOn : null,
    requestedBy: request.requestedBy,
    status: 'open',
    currentStep: 2,
    waitingSince: now,
    done: [{ step: 1, doneAt: now, doneBy: request.requestedBy.name }],
    rejectReason: null,
    dudNumber: null,
    paymentProof: null,
    transport: null,
    receivedQuantity: null,
    receiptPhotos: [],
  };
  const own = ownReservation(state, request.productId, request.reservationId);
  const fulfils =
    own !== undefined && onSite && own.project.id === request.project?.id;
  return {
    release,
    state: {
      ...state,
      reservations: state.reservations.map((r) => {
        if (!fulfils || r.id !== own.id) {
          return r;
        }
        return request.quantity >= r.quantity
          ? { ...r, releaseNumber: number }
          : { ...r, quantity: r.quantity - request.quantity };
      }),
      releases: [...state.releases, release],
    },
  };
}

export interface StepInput {
  /** The step being done: it must be the release's current step. */
  step: StepNumber;
  by: string;
  at: IsoMoment;
  dudNumber?: string;
  paymentProof?: string;
  transport?: TransportDetails;
  receivedQuantity?: number;
  receiptPhotos?: string[];
}

/** Why a step cannot be completed with this input; null when it can. */
export function stepProblem(
  release: CustomsRelease | undefined,
  input: StepInput,
): string | null {
  if (!release) {
    return 'Dërgesa nuk u gjet.';
  }
  if (release.status !== 'open') {
    return 'Kjo dërgesë është mbyllur.';
  }
  if (input.step !== release.currentStep) {
    return 'Ky hap është kryer tashmë. Rifreskoni faqen.';
  }
  if (input.step === 3 && !input.paymentProof && !release.paymentProof) {
    return 'Ngarkoni dëshminë e pagesës.';
  }
  if (input.step === 4 && !input.dudNumber?.trim()) {
    return 'Shkruani numrin e DUD-it.';
  }
  if (
    input.step === 5 &&
    !(
      input.transport?.carrier.trim() &&
      input.transport.truckPlate.trim() &&
      input.transport.pickupOn
    )
  ) {
    return 'Shkruani transportuesin, targën dhe datën e marrjes.';
  }
  if (
    input.step === 6 &&
    !(
      Number.isInteger(input.receivedQuantity) &&
      Number(input.receivedQuantity) >= 0
    )
  ) {
    return 'Shkruani sasinë e pranuar.';
  }
  return null;
}

/**
 * The current step is done and the next one starts waiting. Step 4 takes
 * the quantity out of customs; step 6 closes the release as received with
 * the quantity that really arrived. Throws when the step is not the
 * current one or misses what it needs (see stepProblem).
 */
export function completeStep(
  state: CustomsState,
  number: string,
  input: StepInput,
): CustomsState {
  const problem = stepProblem(
    state.releases.find((r) => r.number === number),
    input,
  );
  if (problem) {
    throw new Error(problem);
  }
  return withRelease(state, number, (release) => {
    const step = release.currentStep;
    const last = step === LAST_STEP;
    return {
      ...release,
      done: [...release.done, { step, doneAt: input.at, doneBy: input.by }],
      currentStep: last ? step : ((step + 1) as StepNumber),
      waitingSince: input.at,
      status: last ? 'received' : 'open',
      dudNumber: input.dudNumber ?? release.dudNumber,
      paymentProof: input.paymentProof ?? release.paymentProof,
      transport: input.transport ?? release.transport,
      receivedQuantity: last
        ? (input.receivedQuantity ?? release.quantity)
        : release.receivedQuantity,
      receiptPhotos: input.receiptPhotos ?? release.receiptPhotos,
    };
  });
}

/**
 * Step 2, rejected: the release closes and the reservation is freed.
 * Throws when the release is not waiting for approval, or has no reason.
 */
export function rejectRelease(
  state: CustomsState,
  number: string,
  reason: string,
): CustomsState {
  const release = state.releases.find((r) => r.number === number);
  if (!release || release.status !== 'open' || release.currentStep !== 2) {
    throw new Error('Kjo kërkesë nuk pret më aprovim.');
  }
  if (!reason.trim()) {
    throw new Error('Shkruani arsyen e refuzimit.');
  }
  return withRelease(state, number, (r) => ({
    ...r,
    status: 'rejected',
    rejectReason: reason.trim(),
  }));
}

/** Until step 4 is done the goods are still in customs, so it can stop. */
export const canCancel = (release: CustomsRelease) => holdsStock(release);

/** Throws once the goods have left customs, or the release is closed. */
export function cancelRelease(
  state: CustomsState,
  number: string,
): CustomsState {
  const release = state.releases.find((r) => r.number === number);
  if (!release || !canCancel(release)) {
    throw new Error('Malli ka dalë nga dogana: kërkesa nuk anulohet më.');
  }
  return withRelease(state, number, (r) => ({ ...r, status: 'cancelled' }));
}

/** What the destination gained: the quantity really received, at step 6. */
export const arrivedQuantity = (release: CustomsRelease) =>
  release.status === 'received'
    ? (release.receivedQuantity ?? release.quantity)
    : 0;

/** Received less (or more) than was sent: opens a problem on the project. */
export const receiptDifference = (release: CustomsRelease) =>
  release.status === 'received'
    ? (release.receivedQuantity ?? release.quantity) - release.quantity
    : 0;
