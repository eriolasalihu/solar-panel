import { describe, expect, it } from 'vitest';
import { sendRequest } from './customsMath';
import {
  countOf,
  midSentence,
  ofPerson,
  stepOwner,
  toPerson,
} from './customsText';
import {
  attentionList,
  holdsOf,
  productRows,
  waitingProjects,
} from './customsView';
import type { CustomsState } from './types';

const TODAY = '2026-11-16';
const state = (): CustomsState => ({
  products: [
    { id: 1, name: 'Panel 520 W', sku: 'PNL-520', watts: 520 },
    { id: 2, name: 'Kabllo', sku: 'KBL-6', watts: null },
  ],
  shipments: [
    {
      number: 'DRG-2026-014',
      productId: 1,
      quantity: 1000,
      supplier: null,
      container: null,
      arrivedOn: '2026-11-14',
      dudOpened: false,
      storageCostPerDay: null,
      documents: [
        { name: 'CMR', state: 'missing' },
        { name: 'Certifikata e origjinës', state: 'missing' },
        { name: 'Fatura', state: 'uploaded' },
      ],
    },
    {
      number: 'DRG-2026-015',
      productId: 2,
      quantity: 300,
      supplier: null,
      container: null,
      arrivedOn: '2026-11-16',
      dudOpened: false,
      storageCostPerDay: null,
      documents: [{ name: 'CMR', state: 'missing' }],
    },
  ],
  reservations: [
    {
      id: 1,
      productId: 2,
      project: { id: 7, title: 'Projekti B', kind: 'industri' },
      quantity: 50,
      neededOn: '2026-11-29',
      releaseNumber: null,
    },
  ],
  releases: [],
  settings: {},
});
const withRelease = (s: CustomsState) =>
  sendRequest(
    s,
    {
      productId: 1,
      quantity: 400,
      destination: 'site',
      project: { id: 5, title: 'Projekti A', kind: null },
      receiver: 'Rroni',
      neededOn: '2026-11-21',
      reservationId: null,
      requestedBy: { id: 9, name: 'Vigan' },
    },
    '2026-11-16T09:00:00Z',
  ).state;

describe('screen 1 view', () => {
  it('a row per product, with kWp only where there are watts', () => {
    const rows = productRows(withRelease(state()));
    expect(rows.map((r) => [r.product.sku, r.kwp, r.quantities.free])).toEqual([
      ['PNL-520', 520, 600],
      ['KBL-6', 0, 250],
    ]);
    expect(rows[0]?.holds.map((h) => h.release?.number)).toEqual(['ZHD-0001']);
    expect(rows[1]?.holds.map((h) => h.reservationId)).toEqual([1]);
  });
  it('holds: open reservations and releases before step 4', () => {
    expect(holdsOf(withRelease(state())).map((h) => h.quantity)).toEqual([
      50, 400,
    ]);
  });
  it('waiting projects: releases first, then reservations', () => {
    expect(
      waitingProjects(withRelease(state())).map((w) => w.project.title),
    ).toEqual(['Projekti A', 'Projekti B']);
  });
  it('a depot release is no waiting project', () => {
    const s = sendRequest(
      state(),
      {
        productId: 1,
        quantity: 100,
        destination: 'main_depot',
        project: null,
        receiver: null,
        neededOn: null,
        reservationId: null,
        requestedBy: { id: 9, name: 'Vigan' },
      },
      '2026-11-16T09:00:00Z',
    ).state;
    expect(waitingProjects(s).map((w) => w.project.title)).toEqual([
      'Projekti B',
    ]);
  });
});

describe('"Vëmendje"', () => {
  it('red only for a shipment with an open release', () => {
    expect(
      attentionList(state(), TODAY).filter((a) => a.level === 'red'),
    ).toEqual([]);
    const red = attentionList(withRelease(state()), TODAY).filter(
      (a) => a.level === 'red',
    );
    expect(red.map((a) => a.lead)).toEqual([
      'Mungon CMR',
      'Mungon certifikata e origjinës',
    ]);
    expect(red[0]?.rest).toContain('DRG-2026-014');
  });
  it('amber within 14 days, with the right words', () => {
    const amber = (today: string) =>
      attentionList(state(), today)
        .filter((a) => a.level === 'amber')
        .map((a) => `${a.lead}${a.rest}`);
    expect(amber('2026-11-14')).toEqual([]);
    expect(amber('2026-11-16')).toEqual([
      'Projekti B e do materialin për 13 ditë dhe ai është ende në doganë.',
    ]);
    expect(amber('2026-11-29')).toEqual([
      'Projekti B e do materialin sot dhe ai është ende në doganë.',
    ]);
    expect(amber('2026-12-01')).toEqual([
      'Projekti B e donte materialin para 2 ditësh dhe ai është ende në doganë.',
    ]);
  });
});

describe('texts', () => {
  it('names in a sentence', () => {
    expect(midSentence('CMR')).toBe('CMR');
    expect(midSentence('Fatura')).toBe('fatura');
    expect(ofPerson('Erza')).toBe('Erzës');
    expect(ofPerson('Besi')).toBe('Besit');
    expect(toPerson('Erza')).toBe('Erzën');
    expect(toPerson('Rroni')).toBe('Rronin');
  });
  it('one and many', () => {
    expect(countOf(1, 'produkt', 'produkte')).toBe('1 produkt');
    expect(countOf(2, 'produkt', 'produkte')).toBe('2 produkte');
  });
  it('step 2 goes to an admin when Besi asked', () => {
    const base = { destination: 'site', receiver: 'Rroni' } as const;
    expect(
      stepOwner(2, { ...base, requestedBy: { id: 18, name: 'Agoni' } }),
    ).toBe('Besi');
    expect(
      stepOwner(2, {
        ...base,
        requestedBy: { id: 17, name: 'Besi', managesStock: true },
      }),
    ).toBe('Admini');
    expect(stepOwner(6, { ...base, requestedBy: { id: 1, name: 'X' } })).toBe(
      'Rroni',
    );
  });
});
