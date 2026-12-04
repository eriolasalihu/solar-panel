import { BadRequestException } from '@nestjs/common';
import {
  FinanceSupplierType,
  OfferStatus,
  TransportKind,
  TransportRequestStatus,
  TransportStatus,
} from '@prisma/client';
import { loadOf } from './shared/transporti-load';
import { packingOf, packingSelect, tripCost, Tx } from './transporti-views';

// "Kostoja e transportit" (rule 8): the budget comes from the transport
// line of the project's offer; what is spent and planned from the trips'
// agreed prices and extras.

const DEAD_OFFERS: OfferStatus[] = [
  OfferStatus.E_ANULUAR,
  OfferStatus.E_REFUZUAR,
  OfferStatus.E_SKADUAR,
];

/**
 * §7 Financa: a carrier is a Furnitor of type "transport & shpedicion", so
 * its bills meet its trips. A carrier only typed is matched to one by name;
 * none: ACE's own vehicle.
 */
export async function carrierFurnitor(
  db: Tx,
  supplierId: number | null,
  typed: string | null,
): Promise<{ carrier: string | null; carrierSupplierId: number | null }> {
  if (!supplierId && !typed) return { carrier: null, carrierSupplierId: null };
  const supplier = supplierId
    ? await db.supplier.findUnique({
        where: { id: supplierId },
        select: { id: true, name: true, supplierType: true },
      })
    : await db.supplier.findFirst({
        where: {
          name: { equals: typed!, mode: 'insensitive' },
          supplierType: FinanceSupplierType.TRANSPORT,
        },
        select: { id: true, name: true, supplierType: true },
      });
  if (!supplier) {
    throw new BadRequestException(
      supplierId
        ? 'Furnitori nuk u gjet.'
        : `«${typed}» nuk është te Financa → Furnitorët si «transport & shpedicion». Shtojeni atje, pastaj zgjidheni.`,
    );
  }
  if (supplier.supplierType !== FinanceSupplierType.TRANSPORT) {
    throw new BadRequestException(
      'Transportuesi duhet të jetë Furnitor i llojit «transport & shpedicion».',
    );
  }
  return { carrier: supplier.name, carrierSupplierId: supplier.id };
}

/** A cost group of the offer that is transport ("transport_dogane"). */
export const isTransportGroup = (key: string) => /transport/i.test(key);

/**
 * Per project: the transport budget in cents, from its offer (the accepted
 * one, else the newest live one): the sum of its transport lines. Projects
 * without such an offer are missing from the map.
 */
export async function transportBudgets(db: Tx, projectIds: number[]) {
  const out = new Map<number, number>();
  if (!projectIds.length) return out;
  const offers = await db.offer.findMany({
    where: {
      projectId: { in: projectIds },
      status: { notIn: DEAD_OFFERS },
      currentVersionId: { not: null },
    },
    select: {
      projectId: true,
      status: true,
      currentVersionId: true,
      updatedAt: true,
    },
    orderBy: { updatedAt: 'desc' },
  });
  // The accepted offer, else the newest live one (offers come newest first).
  const chosen = new Map<number, number>();
  for (const projectId of projectIds) {
    const mine = offers.filter((o) => o.projectId === projectId);
    const offer =
      mine.find((o) => o.status === OfferStatus.E_PRANUAR) ?? mine[0];
    if (offer?.currentVersionId) chosen.set(projectId, offer.currentVersionId);
  }
  if (!chosen.size) return out;
  const lines = await db.offerLine.findMany({
    where: {
      versionId: { in: [...chosen.values()] },
      excluded: false,
      unitCostCents: { not: null },
    },
    select: {
      versionId: true,
      costGroupKey: true,
      qty: true,
      unitCostCents: true,
    },
  });
  const byVersion = new Map<number, number>();
  for (const l of lines) {
    if (!isTransportGroup(l.costGroupKey)) continue;
    const cents = Number(l.qty) * Number(l.unitCostCents);
    byVersion.set(l.versionId, (byVersion.get(l.versionId) ?? 0) + cents);
  }
  for (const [projectId, versionId] of chosen) {
    const sum = byVersion.get(versionId);
    if (sum !== undefined) out.set(projectId, Math.round(sum));
  }
  return out;
}

export interface CostTrip {
  status: TransportStatus;
  priceCents: number | null;
  extraCents: number | null;
  extraReason: string | null;
  number: string;
  vehicle: string;
  carrier: string | null;
  /** The vehicle's kind (§2a.8: the cost split by kind of vehicle). */
  vehicleRef?: { size: string; hasCrane: boolean } | null;
  /** This project's part of the trip (pallets; 1 when the trip is its own). */
  share?: number;
}

/** "Kamion me vinç", "Rimorkio", "Kamion", "Furgon". */
export const vehicleKindLabel = (
  ref: { size: string; hasCrane: boolean } | null | undefined,
  fallback: string,
) =>
  !ref
    ? fallback
    : ref.hasCrane
      ? 'Kamion me vinç'
      : ref.size === 'TRAILER'
        ? 'Rimorkio'
        : ref.size === 'FURGON'
          ? 'Furgon'
          : 'Kamion';

interface ShareRequest {
  projectId: number;
  kind: TransportKind;
  lines: {
    pallets: number | null;
    quantity: number;
    product: Parameters<typeof packingOf>[0];
  }[];
}

/**
 * Rule 8 / step 6: one truck that served two projects is split by pallets
 * (by lines when no pallet is known). A return riding along costs nothing
 * extra: only what the trip was planned for counts.
 */
export function projectShare(
  trip: { kind: TransportKind; projectId: number | null },
  requests: ShareRequest[],
  projectId: number,
): number {
  const counted = requests.filter((r) =>
    trip.kind === TransportKind.KTHIM
      ? r.kind === TransportKind.KTHIM
      : r.kind !== TransportKind.KTHIM,
  );
  const projects = new Set(counted.map((r) => r.projectId));
  if (projects.size <= 1) return trip.projectId === projectId ? 1 : 0;
  const size = (rs: ShareRequest[]) => {
    const load = loadOf(
      rs.flatMap((r) =>
        r.lines.map((l) => ({
          pallets: l.pallets,
          quantity: l.quantity,
          packing: packingOf(l.product),
        })),
      ),
    );
    return load.pallets || rs.reduce((s, r) => s + r.lines.length, 0);
  };
  const all = size(counted);
  if (!all) return trip.projectId === projectId ? 1 : 0;
  return size(counted.filter((r) => r.projectId === projectId)) / all;
}

/** Every trip that served these projects, with each project's share. */
export async function costTripsOf(db: Tx, projectIds: number[]) {
  const out = new Map<number, CostTrip[]>();
  if (!projectIds.length) return out;
  const trips = await db.transport.findMany({
    where: {
      OR: [
        { projectId: { in: projectIds } },
        { requests: { some: { projectId: { in: projectIds } } } },
      ],
    },
    select: {
      kind: true,
      projectId: true,
      status: true,
      priceCents: true,
      extraCents: true,
      extraReason: true,
      number: true,
      vehicle: true,
      carrier: true,
      vehicleRef: { select: { size: true, hasCrane: true } },
      requests: {
        where: { status: { not: TransportRequestStatus.ANULUAR } },
        select: {
          projectId: true,
          kind: true,
          lines: {
            select: {
              pallets: true,
              quantity: true,
              product: { select: packingSelect },
            },
          },
        },
      },
    },
  });
  for (const t of trips) {
    const served = new Set([
      ...(t.projectId ? [t.projectId] : []),
      ...t.requests.map((r) => r.projectId),
    ]);
    for (const projectId of served) {
      if (!projectIds.includes(projectId)) continue;
      const share = projectShare(t, t.requests, projectId);
      if (!share) continue;
      const list = out.get(projectId) ?? [];
      list.push({ ...t, share });
      out.set(projectId, list);
    }
  }
  return out;
}

/** "Kostoja e transportit" of one project, from its trips and budget. */
export function projectCost(trips: CostTrip[], budgetCents: number | null) {
  const live = trips.filter((t) => t.status !== TransportStatus.ANULUAR);
  let spent = 0;
  let count = 0;
  const byVehicle = new Map<string, { cents: number; trips: number }>();
  const extras: { number: string; cents: number; reason: string | null }[] = [];
  for (const t of live) {
    const full = tripCost(t);
    if (full === null) continue;
    const cost = Math.round(full * (t.share ?? 1));
    spent += cost;
    count += 1;
    const key = vehicleKindLabel(t.vehicleRef, t.vehicle);
    const v = byVehicle.get(key) ?? { cents: 0, trips: 0 };
    v.cents += cost;
    v.trips += 1;
    byVehicle.set(key, v);
    if (t.extraCents) {
      extras.push({
        number: t.number,
        cents: Math.round(t.extraCents * (t.share ?? 1)),
        reason: t.extraReason,
      });
    }
  }
  return {
    budgetCents,
    /** Spent and planned: every live trip with a price. */
    spentCents: spent,
    trips: count,
    leftCents: budgetCents === null ? null : budgetCents - spent,
    byVehicle: [...byVehicle.entries()]
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.cents - a.cents),
    extras,
  };
}

export type ProjectCost = ReturnType<typeof projectCost>;
