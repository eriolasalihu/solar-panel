// What screen 1 shows, worked out from the customs state: the product
// rows, the projects waiting for material and the "Vëmendje" list.

import {
  daysBetween,
  holdsStock,
  kwpOf,
  leftInShipment,
  quantitiesOf,
} from './customsMath';
import { midSentence } from './customsText';
import type {
  CustomsProduct,
  CustomsRelease,
  CustomsShipment,
  CustomsState,
  IsoDay,
  ProjectRef,
  Quantities,
} from './types';

const needText = (days: number) => {
  if (days === 0) {
    return 'e do materialin sot';
  }
  return days > 0
    ? `e do materialin për ${days} ditë`
    : `e donte materialin para ${-days} ditësh`;
};

/** Days before the site date when unreleased material raises a warning. */
export const WARNING_DAYS = 14;

/** Stock held for someone: a reservation, or a release before step 4. */
export interface Hold {
  key: string;
  productId: number;
  /** Null for a release going to a depot. */
  project: ProjectRef | null;
  quantity: number;
  neededOn: IsoDay | null;
  /** The reservation to fulfil, while no release was requested. */
  reservationId: number | null;
  /** The open release, once requested. */
  release: CustomsRelease | null;
}

export interface ProductRow {
  product: CustomsProduct;
  quantities: Quantities;
  kwp: number;
  /** The product's shipments that still have stock, oldest first. */
  shipments: CustomsShipment[];
  holds: Hold[];
}

export interface WaitingProject {
  key: string;
  project: ProjectRef;
  product: CustomsProduct;
  quantity: number;
  neededOn: IsoDay | null;
  reservationId: number | null;
  release: CustomsRelease | null;
}

export interface Attention {
  key: string;
  level: 'red' | 'amber';
  /** The bold start of the line. */
  lead: string;
  rest: string;
}

/** Every hold on customs stock: open reservations, then waiting releases. */
export function holdsOf(state: CustomsState): Hold[] {
  return [
    ...state.reservations
      .filter((r) => r.releaseNumber === null)
      .map((r) => ({
        key: `r${r.id}`,
        productId: r.productId,
        project: r.project,
        quantity: r.quantity,
        neededOn: r.neededOn,
        reservationId: r.id,
        release: null,
      })),
    ...state.releases.filter(holdsStock).map((release) => ({
      key: release.number,
      productId: release.productId,
      project: release.project,
      quantity: release.quantity,
      neededOn: release.neededOn,
      reservationId: null,
      release,
    })),
  ];
}

export function productRows(state: CustomsState): ProductRow[] {
  const holds = holdsOf(state);
  return state.products.map((product) => {
    const quantities = quantitiesOf(product.id, state);
    return {
      product,
      quantities,
      kwp: kwpOf(quantities.inCustoms, product.watts),
      shipments: state.shipments
        .filter(
          (s) =>
            s.productId === product.id && leftInShipment(s, state.releases) > 0,
        )
        .sort((a, b) => a.arrivedOn.localeCompare(b.arrivedOn)),
      holds: holds.filter((h) => h.productId === product.id),
    };
  });
}

/** The releases still on their way (not received, rejected or cancelled). */
export const openReleases = (state: CustomsState) =>
  state.releases.filter((r) => r.status === 'open');

/** One entry per project with a reservation or an open release. */
export function waitingProjects(state: CustomsState): WaitingProject[] {
  const productOf = (id: number) => state.products.find((p) => p.id === id);
  const reserved = state.reservations
    .filter((r) => r.releaseNumber === null)
    .map((r) => ({
      key: `r${r.id}`,
      project: r.project,
      productId: r.productId,
      quantity: r.quantity,
      neededOn: r.neededOn,
      reservationId: r.id,
      release: null as CustomsRelease | null,
    }));
  const releasing = openReleases(state).flatMap((release) =>
    release.project
      ? [
          {
            key: release.number,
            project: release.project,
            productId: release.productId,
            quantity: release.quantity,
            neededOn: release.neededOn,
            reservationId: null,
            release,
          },
        ]
      : [],
  );
  return [...releasing, ...reserved].flatMap(({ productId, ...entry }) => {
    const product = productOf(productId);
    return product ? [{ ...entry, product }] : [];
  });
}

/**
 * "Vëmendje": a document is missing on a shipment that has an open release
 * (red); reserved material is needed on site within 14 days but no release
 * was requested (amber).
 */
export function attentionList(state: CustomsState, today: IsoDay): Attention[] {
  const releasing = new Set(
    state.releases
      .filter(holdsStock)
      .flatMap((r) => r.takenFrom.map((t) => t.shipment)),
  );
  const missing = state.shipments
    .filter((s) => releasing.has(s.number))
    .flatMap((s) =>
      s.documents
        .filter((d) => d.state === 'missing')
        .map((d) => ({
          key: `${s.number}-${d.name}`,
          level: 'red' as const,
          lead: `Mungon ${midSentence(d.name)}`,
          rest: ` për ${s.number}. Ngarkoje para se Erza ta hapë DUD-in.`,
        })),
    );
  const soon = state.reservations
    .filter((r) => r.releaseNumber === null)
    .flatMap((r) => {
      const days = daysBetween(today, r.neededOn);
      if (days > WARNING_DAYS) {
        return [];
      }
      return [
        {
          key: `soon-${r.id}`,
          level: 'amber' as const,
          lead: r.project.title,
          rest: ` ${needText(days)} dhe ai është ende në doganë.`,
        },
      ];
    });
  return [...missing, ...soon];
}
