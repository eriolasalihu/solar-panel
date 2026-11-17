// ============================ MOCK DATA ============================
// EVERYTHING in this file is example data for the UI round of "Stoku
// doganor" (U22–U24). Nothing here is saved: it lives in the browser's
// memory and is gone on refresh. The real API replaces this file (see
// customsApi.ts, the only file that imports it, and "Round 2" in
// docs/STOKU-DOGANOR.md).
//
// REAL (passed in, not from here): the products in customs, their codes,
// quantities, last arrival day, watts and supplier, and the projects.
// MOCK (made up here): shipment numbers and documents, reservations,
// releases and their steps, customs value per piece, duty and VAT rates,
// who receives on site.
// ===================================================================

import {
  cancelRelease,
  completeStep,
  type CustomsProduct,
  type CustomsRelease,
  type CustomsReservation,
  type CustomsShipment,
  type CustomsState,
  type IsoDay,
  type ProductCustomsSettings,
  type ProjectRef,
  rejectRelease,
  type ReleaseRequest,
  sendRequest,
  type StepInput,
} from '@/components/stock/customs/model';

/** The real data the mock is built around. */
export interface RealCustomsInput {
  products: (CustomsProduct & {
    quantity: number;
    lastAt: IsoDay | null;
    supplier: string | null;
  })[];
  projects: ProjectRef[];
  today: IsoDay;
}

/** MOCK: the people who may receive on site (open decision 5). */
export const MOCK_RECEIVERS = ['Rroni', 'Agoni'];

/** MOCK: Kosovo's general import rates; the real ones are not confirmed. */
const MOCK_DUTY_RATE = 0.1;
const MOCK_VAT_RATE = 0.18;
/** MOCK: customs value per piece, €. */
const MOCK_CUSTOMS_VALUES = [62, 68];

const MOCK_DOCUMENTS = [
  'Fatura',
  'Packing list',
  'CMR',
  'Certifikata e origjinës',
];

const addDays = (day: IsoDay, n: number): IsoDay =>
  new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

/** MOCK: a round share of a quantity (40 % of 1.000 → 400). */
const share = (quantity: number, part: number) => {
  const step = quantity >= 200 ? 50 : 1;
  return Math.max(1, Math.round((quantity * part) / step) * step);
};

// MOCK: each product keeps the place it was first seen in, so its shipment
// number, documents and customs value do not move when the real list is
// re-sorted (it comes most-stock-first) or grows.
const places = new Map<number, number>();
const placeOf = (productId: number) => {
  const known = places.get(productId);
  if (known !== undefined) {
    return known;
  }
  places.set(productId, places.size);
  return places.size - 1;
};
const shipmentNumber = (productId: number, today: IsoDay) =>
  `DRG-${today.slice(0, 4)}-${String(14 + placeOf(productId)).padStart(3, '0')}`;

/** MOCK: one shipment per product, holding its whole real quantity. */
const shipmentsOf = (input: RealCustomsInput): CustomsShipment[] =>
  input.products.map((product) => ({
    number: shipmentNumber(product.id, input.today),
    productId: product.id,
    quantity: product.quantity,
    supplier: product.supplier,
    container: null,
    arrivedOn: product.lastAt ?? input.today,
    dudOpened: false,
    storageCostPerDay: null,
    documents: MOCK_DOCUMENTS.map((name, i) => ({
      name,
      // MOCK: the first shipment misses its last document.
      state:
        placeOf(product.id) === 0 && i === MOCK_DOCUMENTS.length - 1
          ? 'missing'
          : 'uploaded',
    })),
  }));

const settingsOf = (
  input: RealCustomsInput,
): Record<number, ProductCustomsSettings> =>
  Object.fromEntries(
    input.products.map((product) => [
      product.id,
      {
        customsValue:
          MOCK_CUSTOMS_VALUES[
            placeOf(product.id) % MOCK_CUSTOMS_VALUES.length
          ] ?? 62,
        dutyRate: MOCK_DUTY_RATE,
        vatRate: MOCK_VAT_RATE,
      },
    ]),
  );

/** MOCK: the design's opening picture, on the real products and projects. */
function seed(input: RealCustomsInput): {
  reservations: CustomsReservation[];
  releases: CustomsRelease[];
} {
  const [first, second] = input.products;
  const [projectA, projectB] = input.projects;
  const reservations: CustomsReservation[] = [];
  const releases: CustomsRelease[] = [];
  if (first && projectA) {
    const quantity = share(first.quantity, 0.4);
    const shipment = shipmentNumber(first.id, input.today);
    reservations.push({
      id: 1,
      productId: first.id,
      project: projectA,
      quantity,
      neededOn: addDays(input.today, 6),
      releaseNumber: 'ZHD-0007',
    });
    releases.push({
      number: 'ZHD-0007',
      productId: first.id,
      quantity,
      takenFrom: [{ shipment, quantity }],
      destination: 'site',
      project: projectA,
      receiver: MOCK_RECEIVERS[0] ?? null,
      neededOn: addDays(input.today, 6),
      requestedBy: { id: null, name: 'Vigan' },
      status: 'open',
      currentStep: 3,
      waitingSince: `${input.today}T09:05:00`,
      done: [
        {
          step: 1,
          doneAt: `${addDays(input.today, -1)}T16:20:00`,
          doneBy: 'Vigan',
        },
        { step: 2, doneAt: `${input.today}T09:05:00`, doneBy: 'Besi' },
      ],
      rejectReason: null,
      dudNumber: null,
      paymentProof: null,
      transport: null,
      receivedQuantity: null,
      receiptPhotos: [],
    });
  }
  if (second && projectB) {
    reservations.push({
      id: 2,
      productId: second.id,
      project: projectB,
      quantity: share(second.quantity, 0.25),
      neededOn: addDays(input.today, 13),
      releaseNumber: null,
    });
  }
  return { reservations, releases };
}

// ---- In memory only: gone on refresh. ----
let stored: {
  reservations: CustomsReservation[];
  releases: CustomsRelease[];
} | null = null;
let lastInput: RealCustomsInput | null = null;

const build = (input: RealCustomsInput): CustomsState => {
  // Places first, in the order of the first answer.
  input.products.forEach((product) => placeOf(product.id));
  stored ??= seed(input);
  lastInput = input;
  return {
    products: input.products.map(({ id, name, sku, watts }) => ({
      id,
      name,
      sku,
      watts,
    })),
    shipments: shipmentsOf(input),
    settings: settingsOf(input),
    reservations: stored.reservations,
    releases: stored.releases,
  };
};

const current = (): CustomsState => {
  if (!lastInput) {
    throw new Error('Stoku doganor nuk është ngarkuar ende.');
  }
  return build(lastInput);
};

const keep = (state: CustomsState) => {
  stored = { reservations: state.reservations, releases: state.releases };
};

export const mockLoad = (input: RealCustomsInput) => build(input);

export const mockSendRequest = (request: ReleaseRequest, now: string) => {
  const result = sendRequest(current(), request, now);
  keep(result.state);
  return result.release;
};

export const mockCompleteStep = (number: string, input: StepInput) =>
  keep(completeStep(current(), number, input));

export const mockReject = (number: string, reason: string) =>
  keep(rejectRelease(current(), number, reason));

export const mockCancel = (number: string) =>
  keep(cancelRelease(current(), number));

export const mockReserve = (
  reservation: Omit<CustomsReservation, 'id' | 'releaseNumber'>,
) => {
  const state = current();
  keep({
    ...state,
    reservations: [
      ...state.reservations,
      {
        ...reservation,
        id: Math.max(0, ...state.reservations.map((r) => r.id)) + 1,
        releaseNumber: null,
      },
    ],
  });
};

// ---- "Ruaj si draft": one unsent request, in memory only. ----
let draft: ReleaseRequest | null = null;
export const mockSaveDraft = (request: ReleaseRequest | null) => {
  draft = request;
};
export const mockDraft = () => draft;
