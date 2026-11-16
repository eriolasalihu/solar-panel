import { describe, expect, it } from 'vitest';
import {
  isTurnOf,
  mayCancel,
  seesAmounts,
  type CustomsPerson,
} from './customsAccess';
import type { CustomsRelease, StepNumber } from './types';

const person = (over: Partial<CustomsPerson>): CustomsPerson => ({
  id: 99,
  name: 'X',
  isAdmin: false,
  managesStock: false,
  isFinance: false,
  ...over,
});
const admin = person({
  id: 1,
  name: 'Vigan',
  isAdmin: true,
  managesStock: true,
});
const besi = person({ id: 17, name: 'Besi', managesStock: true });
const erza = person({ id: 19, name: 'Erza', isFinance: true });
const rroni = person({ id: 16, name: 'Rroni' });
const agoni = person({ id: 18, name: 'Agoni' });

const release = (over: Partial<CustomsRelease> = {}): CustomsRelease => ({
  number: 'ZHD-0001',
  productId: 1,
  quantity: 400,
  takenFrom: [{ shipment: 'DRG-2026-014', quantity: 400 }],
  destination: 'site',
  project: { id: 5, title: 'Projekti A', kind: null },
  receiver: 'Rroni',
  neededOn: '2026-11-21',
  requestedBy: { id: 18, name: 'Agoni' },
  status: 'open',
  currentStep: 2,
  waitingSince: '2026-11-16T09:00:00Z',
  done: [],
  rejectReason: null,
  dudNumber: null,
  paymentProof: null,
  transport: null,
  receivedQuantity: null,
  receiptPhotos: [],
  ...over,
});
const at = (step: StepNumber, over: Partial<CustomsRelease> = {}) =>
  release({ currentStep: step, ...over });

describe('amounts in €', () => {
  it('are for Admin and Financa only', () => {
    expect(seesAmounts(admin)).toBe(true);
    expect(seesAmounts(erza)).toBe(true);
    expect(seesAmounts(besi)).toBe(false);
    expect(seesAmounts(agoni)).toBe(false);
  });
});

describe('whose turn it is', () => {
  it('step 2: Besi or an admin approves', () => {
    expect(isTurnOf(besi, at(2))).toBe(true);
    expect(isTurnOf(admin, at(2))).toBe(true);
    expect(isTurnOf(erza, at(2))).toBe(false);
    expect(isTurnOf(agoni, at(2))).toBe(false);
  });
  it('nobody approves their own request, admins included', () => {
    const byBesi = at(2, { requestedBy: { id: 17, name: 'Besi' } });
    expect(isTurnOf(besi, byBesi)).toBe(false);
    expect(isTurnOf(admin, byBesi)).toBe(true);
    const byAdmin = at(2, { requestedBy: { id: 1, name: 'Vigan' } });
    expect(isTurnOf(admin, byAdmin)).toBe(false);
    expect(isTurnOf(besi, byAdmin)).toBe(true);
  });
  it('steps 3 and 4: Financa (or an admin)', () => {
    for (const step of [3, 4] as const) {
      expect(isTurnOf(erza, at(step))).toBe(true);
      expect(isTurnOf(admin, at(step))).toBe(true);
      expect(isTurnOf(besi, at(step))).toBe(false);
      expect(isTurnOf(rroni, at(step))).toBe(false);
    }
  });
  it('step 5: Besi arranges transport', () => {
    expect(isTurnOf(besi, at(5))).toBe(true);
    expect(isTurnOf(erza, at(5))).toBe(false);
  });
  it('step 6 on site: the chosen receiver only', () => {
    expect(isTurnOf(rroni, at(6))).toBe(true);
    expect(isTurnOf(agoni, at(6))).toBe(false);
    expect(isTurnOf(besi, at(6))).toBe(false);
    expect(isTurnOf(admin, at(6))).toBe(true);
  });
  it('step 6 at a depot: Besi', () => {
    const depot = at(6, {
      destination: 'main_depot',
      project: null,
      receiver: null,
    });
    expect(isTurnOf(besi, depot)).toBe(true);
    expect(isTurnOf(rroni, depot)).toBe(false);
  });
  it("a closed release is nobody's turn", () => {
    for (const status of ['rejected', 'cancelled', 'received'] as const) {
      expect(isTurnOf(admin, at(3, { status }))).toBe(false);
    }
  });
});

describe('cancel', () => {
  it('the one who asked, or an admin, until step 4 is done', () => {
    expect(mayCancel(agoni, at(3))).toBe(true);
    expect(mayCancel(admin, at(4))).toBe(true);
    expect(mayCancel(rroni, at(3))).toBe(false);
    expect(mayCancel(besi, at(3))).toBe(false);
  });
  it('not once the goods have left customs, or when closed', () => {
    expect(mayCancel(agoni, at(5))).toBe(false);
    expect(mayCancel(admin, at(6))).toBe(false);
    expect(mayCancel(admin, at(2, { status: 'rejected' }))).toBe(false);
  });
  it('a release with no known requester is not "mine"', () => {
    const seeded = at(3, { requestedBy: { id: null, name: 'Vigan' } });
    expect(mayCancel(person({ id: null }), seeded)).toBe(false);
  });
});
