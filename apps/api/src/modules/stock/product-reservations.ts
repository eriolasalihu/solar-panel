/**
 * «Të zëna për projekte» on a product, one line each: who holds the
 * material, for which project, since when, who asked for it.
 *
 * The same two sources as heldQuantities() (stock-quantities.ts), so the
 * lines always add up to the tile's number:
 * - an approved stock request («kerkese»), reserved when it was approved;
 * - a Transporti request from the depot not loaded yet («transport»),
 *   reserved as soon as it was sent.
 */

type Person = { id: number; fullName: string };

export type ReservationKind = 'kerkese' | 'transport';
/** MIRATUAR: an approved request. KERKUAR / PLANIFIKUAR: a Transporti request. */
export type ReservationStatus = 'MIRATUAR' | 'KERKUAR' | 'PLANIFIKUAR';

export interface Reservation {
  kind: ReservationKind;
  /** «Kërkesë #12» or the Transporti number, KR-2026-004. */
  ref: string;
  status: ReservationStatus;
  project: { id: number; title: string } | null;
  quantity: number;
  /** When it was asked for (yyyy-MM-dd). */
  requestedAt: string;
  requestedBy: Person | null;
  /** A request: when and by whom it was approved (that is when it was reserved). */
  approvedAt: string | null;
  approvedBy: Person | null;
  /** A Transporti request: the day it is needed on site. */
  neededBy: string | null;
  note: string | null;
}

export interface ProductReservations {
  total: number;
  /** Newest reservation first. */
  entries: Reservation[];
}

/** Since when it is held: the approval for a request, the request itself for Transporti. */
const since = (r: Reservation) => r.approvedAt ?? r.requestedAt;

export function listReservations(rows: Reservation[]): ProductReservations {
  const entries = rows
    .filter((r) => r.quantity > 0)
    .sort(
      (a, b) =>
        since(b).localeCompare(since(a)) || b.ref.localeCompare(a.ref, 'sq'),
    );
  return {
    total: entries.reduce((n, r) => n + r.quantity, 0),
    entries,
  };
}
