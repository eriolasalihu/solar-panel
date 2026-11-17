import { describe, expect, it } from 'vitest';
import {
  allocate,
  arrivedQuantity,
  cancelRelease,
  canCancel,
  clampQuantity,
  completeStep,
  customsDue,
  customsSum,
  daysInCustoms,
  freeAfterRequest,
  fulfilledReservation,
  kwpOf,
  nextReleaseNumber,
  quantitiesOf,
  receiptDifference,
  rejectRelease,
  requestLimit,
  sendRequest,
  stepProblem,
  totalQuantities,
  type StepInput,
} from './customsMath';
import type { CustomsState, ReleaseRequest, StepNumber } from './types';

const NOW = '2026-11-16T09:00:00.000Z';
const PNL520 = 1;
const PNL560 = 2;

/** The design's example: two products, 1.000 pieces each, one reservation. */
const state = (): CustomsState => ({
  products: [
    { id: PNL520, name: 'Panel 520 W', sku: 'PNL-520', watts: 520 },
    { id: PNL560, name: 'Panel 560 W', sku: 'PNL-560B', watts: 560 },
  ],
  shipments: [
    {
      number: 'DRG-2026-014',
      productId: PNL520,
      quantity: 1000,
      supplier: null,
      container: null,
      arrivedOn: '2026-11-14',
      dudOpened: false,
      storageCostPerDay: null,
      documents: [],
    },
    {
      number: 'DRG-2026-015',
      productId: PNL560,
      quantity: 1000,
      supplier: null,
      container: null,
      arrivedOn: '2026-11-15',
      dudOpened: false,
      storageCostPerDay: null,
      documents: [],
    },
  ],
  reservations: [
    {
      id: 1,
      productId: PNL560,
      project: { id: 7, title: 'Projekti B', kind: null },
      quantity: 250,
      neededOn: '2026-11-28',
      releaseNumber: null,
    },
  ],
  releases: [],
  settings: {
    [PNL520]: { customsValue: 62, dutyRate: 0.1, vatRate: 0.18 },
    [PNL560]: { customsValue: 68, dutyRate: 0.1, vatRate: 0.18 },
  },
});

const request = (over: Partial<ReleaseRequest> = {}): ReleaseRequest => ({
  productId: PNL520,
  quantity: 400,
  destination: 'site',
  project: { id: 5, title: 'Projekti A', kind: null },
  receiver: 'Rroni',
  neededOn: '2026-11-21',
  reservationId: null,
  requestedBy: { id: 9, name: 'Vigan' },
  ...over,
});

/** What each step needs to be completed. */
const stepInput = (
  step: StepNumber,
  over: Partial<StepInput> = {},
): StepInput => ({
  step,
  by: 'X',
  at: NOW,
  ...(step === 3 && { paymentProof: 'pagesa.pdf' }),
  ...(step === 4 && { dudNumber: 'DUD-1' }),
  ...(step === 5 && {
    transport: {
      carrier: 'Trans',
      truckPlate: '01-123-AB',
      driverPhone: '',
      pickupOn: '2026-11-18',
      cost: null,
    },
  }),
  ...(step === 6 && { receivedQuantity: 400 }),
  ...over,
});

/** Sends a request and does `steps` more steps on it. */
const after = (steps: number, over: Partial<ReleaseRequest> = {}) => {
  const sent = sendRequest(state(), request(over), NOW);
  let current = sent.state;
  for (let i = 0; i < steps; i += 1) {
    current = completeStep(
      current,
      sent.release.number,
      stepInput((i + 2) as StepNumber),
    );
  }
  return { state: current, number: sent.release.number };
};
const releaseOf = (s: CustomsState, number: string) => {
  const found = s.releases.find((r) => r.number === number);
  if (!found) {
    throw new Error(`no release ${number}`);
  }
  return found;
};

describe('quantities', () => {
  it('I lirë = Në doganë − Rezervuar', () => {
    expect(quantitiesOf(PNL560, state())).toEqual({
      inCustoms: 1000,
      reserved: 250,
      free: 750,
    });
    expect(quantitiesOf(PNL520, state())).toEqual({
      inCustoms: 1000,
      reserved: 0,
      free: 1000,
    });
  });
  it('never goes below 0 when more is reserved than is there', () => {
    const s = state();
    s.reservations.push({
      id: 2,
      productId: PNL560,
      project: { id: 8, title: 'C', kind: null },
      quantity: 900,
      neededOn: '2026-12-01',
      releaseNumber: null,
    });
    expect(quantitiesOf(PNL560, s).free).toBe(0);
  });
  it('adds up over every product', () => {
    expect(totalQuantities(state())).toEqual({
      inCustoms: 2000,
      reserved: 250,
      free: 1750,
    });
  });
  it('kWp = pieces × watt ÷ 1000', () => {
    expect(kwpOf(400, 520)).toBe(208);
    expect(kwpOf(250, 560)).toBe(140);
    expect(kwpOf(10, null)).toBe(0);
  });
  it('days in customs = today − arrival', () => {
    expect(daysInCustoms('2026-11-14', '2026-11-15')).toBe(1);
    expect(daysInCustoms('2026-11-15', '2026-11-15')).toBe(0);
  });
});

describe('customsSum', () => {
  it("the design's example: 24.800,00 € gives 7.390,40 €", () => {
    expect(
      customsSum(400, { customsValue: 62, dutyRate: 0.1, vatRate: 0.18 }),
    ).toEqual({ value: 24800, duty: 2480, vat: 4910.4, toPay: 7390.4 });
  });
  it('250 × 68,00 € gives 5.066,00 €', () => {
    expect(
      customsSum(250, { customsValue: 68, dutyRate: 0.1, vatRate: 0.18 }),
    ).toEqual({ value: 17000, duty: 1700, vat: 3366, toPay: 5066 });
  });
  it('"Dogana për t\'u paguar" is the sum for all still in customs', () => {
    // 1.000 × 62 → 18.476,00 €; 1.000 × 68 → 20.264,00 €
    expect(customsDue(state())).toBe(38740);
  });
});

describe('when the numbers move', () => {
  it('step 1, request sent: Rezervuar plus the quantity', () => {
    const { state: s } = after(0);
    expect(quantitiesOf(PNL520, s)).toEqual({
      inCustoms: 1000,
      reserved: 400,
      free: 600,
    });
  });
  it('step 2, rejected: Rezervuar minus the quantity', () => {
    const sent = after(0);
    const s = rejectRelease(sent.state, sent.number, 'Nuk ka kamion');
    expect(releaseOf(s, sent.number)).toMatchObject({
      status: 'rejected',
      rejectReason: 'Nuk ka kamion',
    });
    expect(quantitiesOf(PNL520, s)).toEqual({
      inCustoms: 1000,
      reserved: 0,
      free: 1000,
    });
  });
  it('cancelled before release: Rezervuar minus the quantity', () => {
    const sent = after(2);
    expect(canCancel(releaseOf(sent.state, sent.number))).toBe(true);
    const s = cancelRelease(sent.state, sent.number);
    expect(quantitiesOf(PNL520, s).reserved).toBe(0);
    expect(quantitiesOf(PNL520, s).inCustoms).toBe(1000);
  });
  it('steps 2 and 3 change nothing', () => {
    expect(quantitiesOf(PNL520, after(2).state)).toEqual({
      inCustoms: 1000,
      reserved: 400,
      free: 600,
    });
  });
  it('step 4, released: Në doganë and Rezervuar minus the quantity', () => {
    const { state: s, number } = after(3);
    expect(releaseOf(s, number).currentStep).toBe(5);
    expect(quantitiesOf(PNL520, s)).toEqual({
      inCustoms: 600,
      reserved: 0,
      free: 600,
    });
    expect(arrivedQuantity(releaseOf(s, number))).toBe(0);
  });
  it('after release there is no cancel', () => {
    const sent = after(3);
    expect(canCancel(releaseOf(sent.state, sent.number))).toBe(false);
    expect(() => cancelRelease(sent.state, sent.number)).toThrow();
  });
  it('step 6, receipt: the destination gains what really arrived', () => {
    const sent = after(4);
    const s = completeStep(
      sent.state,
      sent.number,
      stepInput(6, { by: 'Rroni', receivedQuantity: 396 }),
    );
    const release = releaseOf(s, sent.number);
    expect(release.status).toBe('received');
    expect(arrivedQuantity(release)).toBe(396);
    expect(receiptDifference(release)).toBe(-4);
    expect(quantitiesOf(PNL520, s)).toEqual({
      inCustoms: 600,
      reserved: 0,
      free: 600,
    });
  });
});

describe('requests', () => {
  it('a request from a reservation moves it, without counting twice', () => {
    const sent = sendRequest(
      state(),
      request({
        productId: PNL560,
        quantity: 250,
        reservationId: 1,
        project: { id: 7, title: 'Projekti B', kind: null },
      }),
      NOW,
    );
    expect(quantitiesOf(PNL560, sent.state)).toEqual({
      inCustoms: 1000,
      reserved: 250,
      free: 750,
    });
  });
  it('the limit is the free quantity, plus the reservation it fulfils', () => {
    expect(requestLimit(PNL560, null, state())).toBe(750);
    expect(requestLimit(PNL560, 1, state())).toBe(1000);
    expect(requestLimit(PNL520, 1, state())).toBe(1000);
  });
  it('holds the quantity between 0 and the limit', () => {
    expect(clampQuantity(-5, 750)).toBe(0);
    expect(clampQuantity(900, 750)).toBe(750);
    expect(clampQuantity(250.7, 750)).toBe(250);
    expect(clampQuantity(Number.NaN, 750)).toBe(0);
  });
  it('a depot request carries no project', () => {
    const sent = sendRequest(
      state(),
      request({ destination: 'main_depot' }),
      NOW,
    );
    expect(sent.release).toMatchObject({
      project: null,
      receiver: null,
      neededOn: null,
    });
  });
  it('numbers releases in order', () => {
    expect(nextReleaseNumber([])).toBe('ZHD-0001');
    expect(after(0).number).toBe('ZHD-0001');
    const s = after(0).state;
    expect(nextReleaseNumber(s.releases)).toBe('ZHD-0002');
  });
});

describe('allocate: oldest shipment first', () => {
  const twoShipments = () => {
    const s = state();
    s.shipments.push({
      ...s.shipments[0]!,
      number: 'DRG-2026-020',
      quantity: 500,
      arrivedOn: '2026-11-20',
    });
    return s;
  };
  it('takes from the oldest shipment', () => {
    expect(allocate(PNL520, 400, twoShipments())).toEqual([
      { shipment: 'DRG-2026-014', quantity: 400 },
    ]);
  });
  it('continues with the next when one is not enough', () => {
    expect(allocate(PNL520, 1200, twoShipments())).toEqual([
      { shipment: 'DRG-2026-014', quantity: 1000 },
      { shipment: 'DRG-2026-020', quantity: 200 },
    ]);
  });
  it('leaves alone what another open release already holds', () => {
    const sent = sendRequest(twoShipments(), request({ quantity: 900 }), NOW);
    expect(allocate(PNL520, 300, sent.state)).toEqual([
      { shipment: 'DRG-2026-014', quantity: 100 },
      { shipment: 'DRG-2026-020', quantity: 200 },
    ]);
  });
});

describe('a request and its reservation', () => {
  const fromReservation = (over: Partial<ReleaseRequest>) =>
    sendRequest(
      state(),
      request({
        productId: PNL560,
        quantity: 250,
        reservationId: 1,
        project: { id: 7, title: 'Projekti B', kind: null },
        ...over,
      }),
      NOW,
    ).state;
  const openReserved = (s: CustomsState) =>
    s.reservations.filter((r) => r.releaseNumber === null);

  it('a part of it keeps the rest reserved', () => {
    const s = fromReservation({ quantity: 100 });
    expect(openReserved(s)).toMatchObject([{ id: 1, quantity: 150 }]);
    expect(quantitiesOf(PNL560, s)).toEqual({
      inCustoms: 1000,
      reserved: 250,
      free: 750,
    });
  });
  it('more than it takes the rest from the free stock', () => {
    const s = fromReservation({ quantity: 400 });
    expect(openReserved(s)).toEqual([]);
    expect(quantitiesOf(PNL560, s)).toMatchObject({ reserved: 400, free: 600 });
  });
  it('a depot request leaves the reservation alone', () => {
    const s = fromReservation({ destination: 'main_depot', quantity: 100 });
    expect(openReserved(s)).toMatchObject([{ id: 1, quantity: 250 }]);
    expect(quantitiesOf(PNL560, s).reserved).toBe(350);
  });
  it('a request for another project leaves it alone', () => {
    const s = fromReservation({
      project: { id: 5, title: 'Projekti A', kind: null },
      quantity: 100,
    });
    expect(openReserved(s)).toMatchObject([{ id: 1, quantity: 250 }]);
  });
  it('a request fulfils a reservation only on its own product, site and project', () => {
    const fits = {
      productId: PNL560,
      destination: 'site',
      projectId: 7,
    } as const;
    expect(fulfilledReservation(state(), 1, fits)).toBe(1);
    expect(
      fulfilledReservation(state(), 1, { ...fits, destination: 'main_depot' }),
    ).toBeNull();
    expect(
      fulfilledReservation(state(), 1, { ...fits, projectId: 5 }),
    ).toBeNull();
    expect(
      fulfilledReservation(state(), 1, { ...fits, productId: PNL520 }),
    ).toBeNull();
    expect(fulfilledReservation(state(), null, fits)).toBeNull();
    // Back on the reservation's own project and site, it fits again.
    expect(fulfilledReservation(state(), 1, fits)).toBe(1);
  });
  it('what stays free: the reservation is used first', () => {
    expect(freeAfterRequest(PNL560, 250, 1, state())).toBe(750);
    expect(freeAfterRequest(PNL560, 400, 1, state())).toBe(600);
    expect(freeAfterRequest(PNL560, 250, null, state())).toBe(500);
  });
  it('the limit never passes what is in customs when over-reserved', () => {
    const s = state();
    s.shipments[1]!.quantity = 200;
    s.reservations.push({
      id: 2,
      productId: PNL560,
      project: { id: 8, title: 'C', kind: null },
      quantity: 100,
      neededOn: '2026-12-01',
      releaseNumber: null,
    });
    // 200 in customs, 250 + 100 reserved: the other project keeps its 100.
    expect(requestLimit(PNL560, 1, s)).toBe(100);
    expect(requestLimit(PNL560, null, s)).toBe(0);
  });
});

describe('steps are checked', () => {
  it('only the current step can be completed', () => {
    const sent = after(0);
    expect(() => completeStep(sent.state, sent.number, stepInput(3))).toThrow();
    expect(() => completeStep(sent.state, 'ZHD-9999', stepInput(2))).toThrow();
  });
  it.each([
    [3, { paymentProof: undefined }, 'Ngarkoni dëshminë e pagesës.'],
    [4, { dudNumber: ' ' }, 'Shkruani numrin e DUD-it.'],
    [
      5,
      { transport: undefined },
      'Shkruani transportuesin, targën dhe datën e marrjes.',
    ],
    [6, { receivedQuantity: undefined }, 'Shkruani sasinë e pranuar.'],
  ] as const)('step %i needs its input', (step, missing, problem) => {
    const sent = after(step - 2);
    const release = releaseOf(sent.state, sent.number);
    expect(stepProblem(release, stepInput(step, missing))).toBe(problem);
    expect(stepProblem(release, stepInput(step))).toBeNull();
    // Nothing left customs or moved on while the input was refused.
    expect(() =>
      completeStep(sent.state, sent.number, stepInput(step, missing)),
    ).toThrow(problem);
  });
  it('a closed release takes no more steps', () => {
    const sent = after(0);
    const s = rejectRelease(sent.state, sent.number, 'Jo');
    expect(() => completeStep(s, sent.number, stepInput(2))).toThrow();
    expect(() => cancelRelease(s, sent.number)).toThrow();
  });
  it('reject is for step 2 only, with a reason', () => {
    const waiting = after(0);
    expect(() => rejectRelease(waiting.state, waiting.number, ' ')).toThrow();
    const paid = after(2);
    expect(() => rejectRelease(paid.state, paid.number, 'Jo')).toThrow();
  });
});

describe('after goods have left', () => {
  it('"Dogana për t\'u paguar" drops by the released part', () => {
    // 600 × 62 → 11.085,60 €; 1.000 × 68 → 20.264,00 €
    expect(customsDue(after(3).state)).toBe(31349.6);
  });
  it('the next request takes what the shipment still has', () => {
    const { state: s } = after(3);
    expect(allocate(PNL520, 700, s)).toEqual([
      { shipment: 'DRG-2026-014', quantity: 600 },
    ]);
  });
  it('rounds to cents', () => {
    expect(
      customsSum(3, { customsValue: 33.33, dutyRate: 0.1, vatRate: 0.18 }),
    ).toEqual({ value: 99.99, duty: 10, vat: 19.8, toPay: 29.8 });
  });
});
