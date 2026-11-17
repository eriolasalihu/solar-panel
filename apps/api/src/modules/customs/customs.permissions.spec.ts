import {
  CustomsDestination,
  CustomsReleaseStatus,
  StockRole,
} from '@prisma/client';
import {
  can,
  canCancel,
  canCompleteStep,
  canCorrectStep,
  canUndoStep,
  CUSTOMS_ACTIONS,
  CustomsAction,
  CustomsUser,
  rolesOf,
  stepRole,
  StepRelease,
} from './customs.permissions';

const login = (
  id: number,
  stockRole: StockRole,
  customsFinance = false,
): CustomsUser => ({ id, stockRole, customsFinance });

// Today's holders of each role.
const vigan = login(1, StockRole.ADMIN);
const besi = login(2, StockRole.MANAGER);
const erza = login(3, StockRole.VIEWER, true);
const rroni = login(4, StockRole.REQUESTER);
const agoni = login(5, StockRole.REQUESTER);
const viewer = login(6, StockRole.VIEWER);

const release = (over: Partial<StepRelease> = {}): StepRelease => ({
  status: CustomsReleaseStatus.ACTIVE,
  currentStep: 2,
  destination: CustomsDestination.SITE,
  requestedById: rroni.id,
  ...over,
});

describe('customs roles', () => {
  it('come from the stock role, with Financa on top', () => {
    expect(rolesOf(vigan)).toEqual(['ADMIN']);
    expect(rolesOf(besi)).toEqual(['LOGISTICS']);
    expect(rolesOf(erza)).toEqual(['FINANCE']);
    expect(rolesOf(rroni)).toEqual(['ENGINEER']);
    expect(rolesOf(viewer)).toEqual([]);
    expect(rolesOf(login(9, StockRole.MANAGER, true))).toEqual([
      'LOGISTICS',
      'FINANCE',
    ]);
  });
});

describe('actions outside the six steps (spec section 6)', () => {
  // [action, Admin, Logjistikë, Financa, Inxhinier]
  const table: [CustomsAction, boolean, boolean, boolean, boolean][] = [
    ['writeShipment', true, true, false, false],
    ['uploadShipmentDocument', true, true, true, false],
    ['reserve', true, true, false, false],
    ['changeSettings', true, false, true, false],
    ['changeDestination', true, true, false, false],
    ['undoStep', true, false, false, false],
    ['correctShipmentQuantity', true, false, false, false],
    ['request', true, true, false, true],
    ['seeAmounts', true, false, true, false],
    ['seeTransportCost', true, true, true, false],
    ['prepareTransport', true, true, false, false],
  ];

  it.each(table)('%s', (action, admin, logistics, finance, engineer) => {
    expect(can(vigan, action)).toBe(admin);
    expect(can(besi, action)).toBe(logistics);
    expect(can(erza, action)).toBe(finance);
    expect(can(rroni, action)).toBe(engineer);
    expect(can(viewer, action)).toBe(false);
  });

  it('covers every action in the table', () => {
    expect(table.map(([action]) => action).sort()).toEqual(
      Object.keys(CUSTOMS_ACTIONS).sort(),
    );
  });
});

describe('whose turn a step is', () => {
  it('follows the six steps', () => {
    const site = release();
    const depot = release({ destination: CustomsDestination.MAIN_DEPOT });
    expect(stepRole(2, site)).toBe('LOGISTICS');
    expect(stepRole(2, site, true)).toBe('ADMIN');
    expect(stepRole(3, site)).toBe('FINANCE');
    expect(stepRole(4, site)).toBe('FINANCE');
    expect(stepRole(5, site)).toBe('LOGISTICS');
    expect(stepRole(6, site)).toBe('ENGINEER');
    expect(stepRole(6, depot)).toBe('LOGISTICS');
  });

  it('lets each role complete only its own steps', () => {
    const site = release();
    const doers = (step: number, r = site) =>
      [vigan, besi, erza, rroni, agoni, viewer]
        .filter((u) => canCompleteStep(u, step, r))
        .map((u) => u.id);
    expect(doers(2)).toEqual([vigan.id, besi.id]);
    expect(doers(3)).toEqual([vigan.id, erza.id]);
    expect(doers(4)).toEqual([vigan.id, erza.id]);
    expect(doers(5)).toEqual([vigan.id, besi.id]);
    // On site either engineer confirms the receipt.
    expect(doers(6)).toEqual([vigan.id, rroni.id, agoni.id]);
    expect(
      doers(6, release({ destination: CustomsDestination.SECOND_DEPOT })),
    ).toEqual([vigan.id, besi.id]);
    // Step 1 is the request itself; there is no step 7.
    expect(doers(1)).toEqual([]);
    expect(doers(7)).toEqual([]);
  });

  it('never lets the stock manager approve his own request', () => {
    const own = release({ requestedById: besi.id });
    expect(canCompleteStep(besi, 2, own)).toBe(false);
    expect(canCompleteStep(vigan, 2, own)).toBe(true);
  });

  it('lets an admin approve his own request', () => {
    expect(
      canCompleteStep(vigan, 2, release({ requestedById: vigan.id })),
    ).toBe(true);
  });
});

describe('cancel', () => {
  it('the person who asked, until customs is paid', () => {
    expect(canCancel(rroni, release({ currentStep: 2 }))).toBe(true);
    expect(canCancel(rroni, release({ currentStep: 3 }))).toBe(true);
    expect(canCancel(rroni, release({ currentStep: 4 }))).toBe(false);
    expect(canCancel(agoni, release({ currentStep: 2 }))).toBe(false);
    expect(canCancel(besi, release({ currentStep: 2 }))).toBe(false);
  });

  it('an admin until the release, nobody after it', () => {
    expect(canCancel(vigan, release({ currentStep: 4 }))).toBe(true);
    expect(canCancel(vigan, release({ currentStep: 5 }))).toBe(false);
    expect(canCancel(vigan, release({ currentStep: 6 }))).toBe(false);
  });

  it('never a closed release', () => {
    for (const status of [
      CustomsReleaseStatus.COMPLETED,
      CustomsReleaseStatus.REJECTED,
      CustomsReleaseStatus.CANCELLED,
    ]) {
      expect(canCancel(vigan, release({ status }))).toBe(false);
    }
  });
});

describe('corrections and undo', () => {
  it('the one who completed a step, until the next is completed', () => {
    // Erza paid (step 3); the release waits at step 4.
    expect(canCorrectStep(erza, 3, release({ currentStep: 4 }), erza.id)).toBe(
      true,
    );
    expect(canCorrectStep(erza, 3, release({ currentStep: 5 }), erza.id)).toBe(
      false,
    );
    expect(canCorrectStep(besi, 3, release({ currentStep: 4 }), erza.id)).toBe(
      false,
    );
  });

  it('an admin at any time', () => {
    expect(
      canCorrectStep(
        vigan,
        3,
        release({ status: CustomsReleaseStatus.COMPLETED, currentStep: 6 }),
        erza.id,
      ),
    ).toBe(true);
  });

  it('only an admin takes a step back, while not yet received', () => {
    expect(canUndoStep(vigan, release({ currentStep: 4 }))).toBe(true);
    expect(canUndoStep(besi, release({ currentStep: 4 }))).toBe(false);
    expect(canUndoStep(vigan, release({ currentStep: 2 }))).toBe(false);
    expect(
      canUndoStep(
        vigan,
        release({ status: CustomsReleaseStatus.COMPLETED, currentStep: 6 }),
      ),
    ).toBe(false);
  });
});
