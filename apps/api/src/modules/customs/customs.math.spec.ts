import {
  allocate,
  balanceHolds,
  customsDue,
  customsSum,
  CustomsRecords,
  daysInCustoms,
  inProcessOfShipment,
  kwpOf,
  leftInShipment,
  onRoadOf,
  openOfReservation,
  quantitiesOf,
  ReleaseRecord,
  requestLimit,
  shipmentBalance,
} from './customs.math';

const PANEL = 1;

const shipment = (id: number, quantity: number, arrivedOn: string) => ({
  id,
  productId: PANEL,
  quantity,
  arrivedOn,
});

const release = (
  over: Partial<ReleaseRecord> & { id: number },
): ReleaseRecord => ({
  productId: PANEL,
  quantity: 0,
  status: 'ACTIVE',
  currentStep: 2,
  reservationId: null,
  receivedQuantity: null,
  allocations: [],
  ...over,
});

const records = (over: Partial<CustomsRecords> = {}): CustomsRecords => ({
  shipments: [shipment(1, 1000, '2026-10-01'), shipment(2, 1000, '2026-10-20')],
  reservations: [],
  releases: [],
  ...over,
});

describe('quantities', () => {
  it('nothing asked: all in customs is free', () => {
    expect(quantitiesOf(PANEL, records())).toEqual({
      inCustoms: 2000,
      reserved: 0,
      free: 2000,
    });
  });

  it('a request becomes Rezervuar; step 4 takes it out of customs', () => {
    const asked = records({
      releases: [release({ id: 1, quantity: 400, currentStep: 2 })],
    });
    expect(quantitiesOf(PANEL, asked)).toEqual({
      inCustoms: 2000,
      reserved: 400,
      free: 1600,
    });
    const released = records({
      releases: [
        release({
          id: 1,
          quantity: 400,
          currentStep: 5,
          allocations: [{ shipmentId: 1, quantity: 400 }],
        }),
      ],
    });
    expect(quantitiesOf(PANEL, released)).toEqual({
      inCustoms: 1600,
      reserved: 0,
      free: 1600,
    });
    expect(onRoadOf(PANEL, released)).toBe(400);
    expect(leftInShipment(released.shipments[0], released.releases)).toBe(600);
  });

  it('a release made from a reservation does not raise Rezervuar', () => {
    const reserved = records({
      reservations: [
        { id: 7, productId: PANEL, quantity: 250, removed: false },
      ],
    });
    expect(quantitiesOf(PANEL, reserved).reserved).toBe(250);
    const asked = {
      ...reserved,
      releases: [release({ id: 1, quantity: 250, reservationId: 7 })],
    };
    expect(quantitiesOf(PANEL, asked).reserved).toBe(250);
    expect(openOfReservation(asked.reservations[0], asked.releases)).toBe(0);
  });

  it('cancelling or rejecting it makes the reservation whole again', () => {
    for (const status of ['CANCELLED', 'REJECTED'] as const) {
      const state = records({
        reservations: [
          { id: 7, productId: PANEL, quantity: 250, removed: false },
        ],
        releases: [release({ id: 1, quantity: 250, reservationId: 7, status })],
      });
      expect(openOfReservation(state.reservations[0], state.releases)).toBe(
        250,
      );
      expect(quantitiesOf(PANEL, state).reserved).toBe(250);
    }
  });

  it('a partial request leaves the rest of the reservation', () => {
    const state = records({
      reservations: [
        { id: 7, productId: PANEL, quantity: 250, removed: false },
      ],
      releases: [release({ id: 1, quantity: 100, reservationId: 7 })],
    });
    expect(openOfReservation(state.reservations[0], state.releases)).toBe(150);
    expect(quantitiesOf(PANEL, state).reserved).toBe(250);
  });

  it('a removed reservation holds nothing', () => {
    const state = records({
      reservations: [{ id: 7, productId: PANEL, quantity: 250, removed: true }],
    });
    expect(quantitiesOf(PANEL, state).reserved).toBe(0);
  });

  it('free never goes below 0', () => {
    const state = records({
      shipments: [shipment(1, 100, '2026-10-01')],
      reservations: [
        { id: 7, productId: PANEL, quantity: 150, removed: false },
      ],
    });
    expect(quantitiesOf(PANEL, state).free).toBe(0);
  });
});

describe('what a request may ask for', () => {
  const state = records({
    shipments: [shipment(1, 1000, '2026-10-01')],
    reservations: [
      { id: 7, productId: PANEL, quantity: 250, removed: false },
      { id: 8, productId: PANEL, quantity: 400, removed: false },
    ],
  });

  it('the free quantity', () => {
    expect(requestLimit(PANEL, null, state)).toBe(350);
  });

  it('plus the open part of its own reservation', () => {
    expect(requestLimit(PANEL, 7, state)).toBe(600);
  });

  it('never more than what is in customs', () => {
    expect(requestLimit(PANEL, 7, state)).toBeLessThanOrEqual(1000);
  });
});

describe('allocation', () => {
  it('takes from the oldest shipment, then the next', () => {
    expect(allocate(PANEL, 1200, records())).toEqual([
      { shipmentId: 1, quantity: 1000 },
      { shipmentId: 2, quantity: 200 },
    ]);
  });

  it('leaves alone what other approved releases hold', () => {
    const state = records({
      releases: [
        release({
          id: 1,
          quantity: 900,
          currentStep: 3,
          allocations: [{ shipmentId: 1, quantity: 900 }],
        }),
      ],
    });
    expect(inProcessOfShipment(1, state.releases)).toBe(900);
    expect(allocate(PANEL, 300, state)).toEqual([
      { shipmentId: 1, quantity: 100 },
      { shipmentId: 2, quantity: 200 },
    ]);
  });
});

describe('kWp and the customs sum', () => {
  it('600 panels of 520 W plus 1.000 panels of 560 W are 872 kWp', () => {
    expect((kwpOf(600, 520) ?? 0) + (kwpOf(1000, 560) ?? 0)).toBe(872);
  });

  it('a panel with no watt value has no kWp ("—"), not 0', () => {
    expect(kwpOf(1600, null)).toBeNull();
  });

  it('follows the formula of round 1', () => {
    const rates = { customsValue: 62, dutyRate: 0.1, vatRate: 0.18 };
    expect(customsSum(100, rates)).toEqual({
      value: 6200,
      duty: 620,
      vat: 1227.6,
      toPay: 1847.6,
    });
  });

  it('is unknown ("—") while a value or a rate is missing', () => {
    expect(customsSum(100, undefined)).toBeNull();
    expect(
      customsSum(100, { customsValue: 62, dutyRate: null, vatRate: 0.18 }),
    ).toBeNull();
  });

  it('the total leaves out products without settings', () => {
    const state = records({
      shipments: [
        shipment(1, 100, '2026-10-01'),
        { id: 2, productId: 2, quantity: 50, arrivedOn: '2026-10-01' },
      ],
    });
    const rates = { customsValue: 62, dutyRate: 0.1, vatRate: 0.18 };
    expect(
      customsDue([PANEL, 2], state, (id) => (id === PANEL ? rates : null)),
    ).toEqual({ total: 1847.6, missing: 1 });
  });

  it('days in customs: today minus the arrival date', () => {
    expect(daysInCustoms('2026-10-01', '2026-11-17')).toBe(47);
    expect(daysInCustoms('2026-11-20', '2026-11-17')).toBe(0);
  });
});

describe('the balance check', () => {
  // arrived = në doganë + në rrugë + received + differences, per shipment.
  const lifecycle: ReleaseRecord[][] = [
    [],
    [release({ id: 1, quantity: 400, currentStep: 2 })],
    [
      release({
        id: 1,
        quantity: 400,
        currentStep: 3,
        allocations: [{ shipmentId: 1, quantity: 400 }],
      }),
    ],
    [
      release({
        id: 1,
        quantity: 400,
        currentStep: 5,
        allocations: [{ shipmentId: 1, quantity: 400 }],
      }),
    ],
    [
      release({
        id: 1,
        quantity: 400,
        status: 'COMPLETED',
        currentStep: 6,
        receivedQuantity: 398,
        allocations: [{ shipmentId: 1, quantity: 400 }],
      }),
    ],
    [
      // Two shipments, a shortage, one on the road, one cancelled.
      release({
        id: 1,
        quantity: 1200,
        status: 'COMPLETED',
        currentStep: 6,
        receivedQuantity: 1190,
        allocations: [
          { shipmentId: 1, quantity: 1000 },
          { shipmentId: 2, quantity: 200 },
        ],
      }),
      release({
        id: 2,
        quantity: 300,
        currentStep: 6,
        allocations: [{ shipmentId: 2, quantity: 300 }],
      }),
      release({
        id: 3,
        quantity: 100,
        status: 'CANCELLED',
        currentStep: 3,
        allocations: [{ shipmentId: 2, quantity: 100 }],
      }),
    ],
  ];

  it.each(lifecycle.map((releases, i) => [i, releases] as const))(
    'holds for every shipment (case %i)',
    (_i, releases) => {
      for (const s of records().shipments) {
        expect(balanceHolds(s, releases)).toBe(true);
      }
    },
  );

  it('a receipt of 398 out of 400 leaves a difference of 2', () => {
    const [first] = records().shipments;
    expect(shipmentBalance(first, lifecycle[4])).toEqual({
      arrived: 1000,
      inCustoms: 600,
      onRoad: 0,
      received: 398,
      difference: 2,
    });
  });

  it('a shortage is counted on the last shipment of the release', () => {
    const [first, second] = records().shipments;
    expect(shipmentBalance(first, lifecycle[5]).difference).toBe(0);
    expect(shipmentBalance(second, lifecycle[5])).toEqual({
      arrived: 1000,
      inCustoms: 500,
      onRoad: 300,
      received: 190,
      difference: 10,
    });
  });
});
