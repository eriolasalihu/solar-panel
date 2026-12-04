import {
  CustomsReleaseStatus,
  Prisma,
  TransportKind,
  TransportMissingOutcome,
  TransportRequestStatus,
  TransportStatus,
} from '@prisma/client';
import { RELEASE_STEP } from '../customs/customs.permissions';
import { loadOf, Packing } from './shared/transporti-load';

// What the Transporti routes read and how they show it: the includes, and
// the request and trip as the pages get them. Prices are in the views; the
// service drops them for whoever may not see them (hideCost).

export type Tx = Prisma.TransactionClient;

export const person = { select: { id: true, fullName: true } } as const;
/** The site's receivers on the fletëdërgesa: with the phone (L2). */
export const contact = {
  select: { id: true, fullName: true, phone: true },
} as const;

export const packingSelect = {
  piecesPerPallet: true,
  palletWeightKg: true,
  palletStackable: true,
} as const;

export const productSelect = {
  id: true,
  name: true,
  sku: true,
  unit: true,
  category: true,
  ...packingSelect,
  transportHandling: true,
  handlingManualUrl: true,
} as const;

const lineInclude = {
  product: { select: productSelect },
  damageReport: { select: { id: true, status: true } },
} as const;

export const releaseSelect = {
  id: true,
  number: true,
  status: true,
  currentStep: true,
  waitingSince: true,
  quantity: true,
  productId: true,
  projectId: true,
  destination: true,
  /** The DUD numbers of step 4 (blueprint §9: the trip's DUD reference). */
  allocations: { select: { dudNumber: true } },
} as const;

export const requestInclude = {
  lines: { include: lineInclude, orderBy: { id: 'asc' } },
  requestedBy: person,
  receiver: person,
  fromWarehouse: { select: { id: true, name: true } },
  fromSupplier: { select: { id: true, name: true } },
  toWarehouse: { select: { id: true, name: true } },
  customsRelease: { select: releaseSelect },
  phase: {
    select: {
      id: true,
      code: true,
      planStart: true,
      templatePhase: { select: { nr: true, shortTitle: true, title: true } },
    },
  },
  _count: { select: { photos: true } },
} as const;

export const vehicleSelect = {
  id: true,
  name: true,
  carrier: true,
  size: true,
  maxKg: true,
  palletPlaces: true,
  hasCrane: true,
  priceCents: true,
  ratePerKmCents: true,
  carrierSupplierId: true,
  note: true,
  active: true,
} as const;

export const tripInclude = {
  requests: {
    include: requestInclude,
    where: { status: { not: TransportRequestStatus.ANULUAR } },
    orderBy: { id: 'asc' },
  },
  project: { select: { id: true, title: true, code: true } },
  fromWarehouse: { select: { id: true, name: true } },
  toWarehouse: { select: { id: true, name: true } },
  customsRelease: { select: releaseSelect },
  vehicleRef: { select: vehicleSelect },
  plannedBy: person,
  readyBy: person,
  loadedBy: person,
  receivedBy: person,
  closedBy: person,
  issue: { select: { id: true, title: true, status: true } },
  depotLines: {
    include: { product: { select: productSelect } },
    orderBy: { id: 'asc' },
  },
  fromSupplier: { select: { id: true, name: true } },
  carrierSupplier: { select: { id: true, name: true } },
  bill: {
    select: {
      id: true,
      supplierNo: true,
      issuedOn: true,
      netEur: true,
      grossEur: true,
    },
  },
  photos: {
    select: { id: true, kind: true, createdAt: true },
    orderBy: { id: 'asc' },
  },
} satisfies Prisma.TransportInclude;

export type RequestRow = Prisma.TransportRequestGetPayload<{
  include: typeof requestInclude;
}>;
export type TripRow = Prisma.TransportGetPayload<{
  include: typeof tripInclude;
}>;
type LineRow = RequestRow['lines'][number];
type ReleaseRow = NonNullable<RequestRow['customsRelease']>;

export const packingOf = (p: {
  piecesPerPallet: number | null;
  palletWeightKg: number | null;
  palletStackable: boolean | null;
}): Packing => ({
  piecesPerPallet: p.piecesPerPallet,
  palletWeightKg: p.palletWeightKg,
  palletStackable: p.palletStackable,
});

export const dayOf = (d: Date) => d.toISOString().slice(0, 10);

/** Depot trips carry their own lines, not a project's requests. */
export const isDepotKind = (k: TransportKind) =>
  k === TransportKind.HYRJE_NE_DEPO || k === TransportKind.MES_DEPOVE;
export const tabLink = (projectId: number) =>
  `/projects/${projectId}?tab=transport`;
export const loadPath = (id: number) => `/transporti/${id}/ngarko`;
export const receivePath = (id: number) => `/transporti/${id}/prano`;
export const planPath = (requestId: number) =>
  `/transporti/kerkesat/${requestId}/planifiko`;
export const BOARD_LINK = '/stock?stoku=transporti';

const WEEKDAYS = [
  'e diel',
  'e hënë',
  'e martë',
  'e mërkurë',
  'e enjte',
  'e premte',
  'e shtunë',
];
/** "e premte 27.11" */
export const dayWords = (day: string) => {
  const d = new Date(`${day}T00:00:00Z`);
  return `${WEEKDAYS[d.getUTCDay()]} ${day.slice(8, 10)}.${day.slice(5, 7)}`;
};

/** Pallets of a line: asked, or worked out from its pieces. */
const linePallets = (line: LineRow) =>
  line.pallets ??
  (line.product.piecesPerPallet
    ? Math.ceil(line.quantity / line.product.piecesPerPallet)
    : null);

/** Straight from customs: has the release passed "Zhdoganimi" (step 4)? */
export const customsCleared = (r: ReleaseRow | null) =>
  !r ||
  r.status === CustomsReleaseStatus.COMPLETED ||
  r.currentStep > RELEASE_STEP;

/** "DUD 12345, 12346": the customs declarations a release came through. */
export const dudOf = (r: { allocations: { dudNumber: string | null }[] }) => {
  const nums = [
    ...new Set(
      r.allocations.map((a) => a.dudNumber).filter((n): n is string => !!n),
    ),
  ];
  return nums.length ? nums.join(', ') : null;
};

const releaseView = (r: ReleaseRow | null) =>
  r && {
    id: r.id,
    number: r.number,
    status: r.status,
    step: r.currentStep,
    cleared: customsCleared(r),
    waitingSince: r.waitingSince.toISOString(),
    dud: dudOf(r),
  };

/** The maker's lines for the person at the truck (rule 7). */
const handlingOf = (p: {
  transportHandling: string[];
  handlingManualUrl: string | null;
}) => ({ handling: p.transportHandling, manualUrl: p.handlingManualUrl });

export function requestView(r: RequestRow) {
  const lines = r.lines.map((l) => ({
    id: l.id,
    product: {
      id: l.product.id,
      name: l.product.name,
      sku: l.product.sku,
      unit: l.product.unit,
      category: l.product.category,
      packing: packingOf(l.product),
      ...handlingOf(l.product),
    },
    pallets: linePallets(l),
    quantity: l.quantity,
    condition: l.condition,
    loaded: l.loadedQuantity,
    received: l.receivedQuantity,
    damaged: l.damagedQuantity,
    damageStatus: l.damageReport?.status ?? null,
    /** loaded − received, still "në rrugë" while missingOutcome is null. */
    missing:
      l.loadedQuantity !== null && l.receivedQuantity !== null
        ? l.loadedQuantity - l.receivedQuantity
        : 0,
    missingOutcome: l.missingOutcome as TransportMissingOutcome | null,
    missingNote: l.missingNote,
  }));
  return {
    id: r.id,
    number: r.number,
    kind: r.kind,
    status: r.status,
    projectId: r.projectId,
    neededBy: r.neededBy ? dayOf(r.neededBy) : null,
    unloading: r.unloading,
    note: r.note,
    from: r.fromWarehouse,
    /** Straight from a Furnitor (no depot). */
    fromSupplier: r.fromSupplier,
    to: r.toWarehouse,
    customsRelease: releaseView(r.customsRelease),
    phase: r.phase && {
      id: r.phase.id,
      code: r.phase.code,
      nr: r.phase.templatePhase.nr,
      title: r.phase.templatePhase.shortTitle || r.phase.templatePhase.title,
      planStart: r.phase.planStart ? dayOf(r.phase.planStart) : null,
    },
    emptyPallets: r.emptyPallets,
    /** «Kthe material»: photos of what goes back. */
    photoCount: r._count.photos,
    receiver: r.receiver,
    requestedBy: r.requestedBy,
    createdAt: r.createdAt.toISOString(),
    transportId: r.transportId,
    cancelReason: r.cancelReason,
    load: loadOf(
      lines.map((l) => ({
        pallets: l.pallets,
        quantity: l.quantity,
        packing: l.product.packing,
      })),
    ),
    lines,
  };
}

export type RequestView = ReturnType<typeof requestView>;

/**
 * One trip. `lines` are what it takes to the site; `returnLines` what a
 * return riding on it brings back. `photos` carry no link here: the
 * service signs them (TransportiPhotosService.urls).
 */
export function tripView(t: TripRow) {
  const requests = t.requests.map(requestView);
  const out = requests.filter((r) => r.kind !== TransportKind.KTHIM);
  const back = requests.filter((r) => r.kind === TransportKind.KTHIM);
  const flat = (rs: RequestView[]) =>
    rs.flatMap((r) => r.lines.map((l) => ({ ...l, requestNumber: r.number })));
  const depot = isDepotKind(t.kind);
  const lines = depot
    ? t.depotLines.map((l) => ({
        id: l.id,
        product: {
          id: l.product.id,
          name: l.product.name,
          sku: l.product.sku,
          unit: l.product.unit,
          category: l.product.category,
          packing: packingOf(l.product),
          ...handlingOf(l.product),
        },
        pallets: l.product.piecesPerPallet
          ? Math.ceil(l.quantity / l.product.piecesPerPallet)
          : null,
        quantity: l.quantity,
        condition: null,
        loaded: l.loadedQuantity,
        received: l.receivedQuantity,
        damaged: null as number | null,
        damageStatus: null,
        missing:
          l.loadedQuantity !== null && l.receivedQuantity !== null
            ? l.loadedQuantity - l.receivedQuantity
            : 0,
        missingOutcome: null as TransportMissingOutcome | null,
        missingNote: null as string | null,
        requestNumber: t.number,
      }))
    : flat(t.kind === TransportKind.KTHIM ? back : out);
  const returnLines = t.kind === TransportKind.KTHIM ? [] : flat(back);
  const summary = (ls: typeof lines) =>
    loadOf(
      ls.map((l) => ({
        pallets: l.pallets,
        quantity: l.quantity,
        packing: l.product.packing,
      })),
    );
  const release = releaseView(t.customsRelease);
  return {
    id: t.id,
    number: t.number,
    deliveryNote: t.deliveryNote,
    kind: t.kind,
    status: t.status,
    project: t.project,
    from: t.fromWarehouse,
    to: t.toWarehouse,
    customsRelease: release,
    /** «Pret zhdoganimin»: no loading before the release passes step 4. */
    waitsCustoms:
      t.kind === TransportKind.DIREKT_NGA_DOGANA &&
      !!release &&
      !release.cleared,
    day: dayOf(t.day),
    loadAt: t.loadAt,
    windowFrom: t.windowFrom,
    windowTo: t.windowTo,
    craneFrom: t.craneFrom,
    craneTo: t.craneTo,
    distanceKm: t.distanceKm,
    fromSupplier: t.fromSupplier,
    carrierSupplier: t.carrierSupplier,
    /** «E mbajtur», «E kthyer», «Me vonesë»: beside the state. */
    held: t.heldAt
      ? { at: t.heldAt.toISOString(), reason: t.heldReason }
      : null,
    bounced: t.bouncedAt
      ? { at: t.bouncedAt.toISOString(), reason: t.bounceReason }
      : null,
    late:
      !!t.lateNotifiedAt && t.status === TransportStatus.NE_RRUGE
        ? t.lateNotifiedAt.toISOString()
        : null,
    bill: t.bill && {
      id: t.bill.id,
      number: t.bill.supplierNo,
      issuedOn: dayOf(t.bill.issuedOn),
      netCents: Math.round(Number(t.bill.netEur) * 100),
      grossCents: Math.round(Number(t.bill.grossEur) * 100),
    },
    vehicleId: t.vehicleId,
    vehicle: t.vehicle,
    vehicleInfo: t.vehicleRef,
    carrier: t.carrier,
    driverName: t.driverName,
    plate: t.plate,
    note: t.note,
    priceCents: t.priceCents as number | null,
    extraCents: t.extraCents as number | null,
    extraReason: t.extraReason as string | null,
    closedAt: t.closedAt?.toISOString() ?? null,
    closedBy: t.closedBy,
    plannedBy: t.plannedBy,
    plannedAt: t.plannedAt.toISOString(),
    readyAt: t.readyAt?.toISOString() ?? null,
    readyBy: t.readyBy,
    readyNote: t.readyNote,
    loadedAt: t.loadedAt?.toISOString() ?? null,
    loadedBy: t.loadedBy,
    driverSigned: !!t.driverSignatureImage || !!t.driverSignature,
    receivedAt: t.receivedAt?.toISOString() ?? null,
    receivedBy: t.receivedBy,
    receipt: t.receipt,
    receiptNote: t.receiptNote,
    receiverSigned: !!t.receiverSignatureImage || !!t.receiverSignature,
    cancelReason: t.cancelReason,
    issue: t.issue,
    claim: t.claimStatus && {
      status: t.claimStatus,
      openedAt: t.claimOpenedAt?.toISOString() ?? null,
      closedAt: t.claimClosedAt?.toISOString() ?? null,
      resolution: t.claimResolution,
    },
    photoCount: t.photos.length,
    receivers: [
      ...new Map(out.map((r) => [r.receiver.id, r.receiver])).values(),
    ],
    requests: requests.map((r) => ({
      id: r.id,
      number: r.number,
      kind: r.kind,
      projectId: r.projectId,
      requestedBy: r.requestedBy,
      phase: r.phase,
      neededBy: r.neededBy,
    })),
    load: summary(lines),
    lines,
    returnLoad: returnLines.length ? summary(returnLines) : null,
    returnLines,
    /** A return riding on the trip is still to be counted in at the depot. */
    returnWaiting: returnLines.some(
      (l) => l.loaded !== null && l.received === null,
    ),
    emptyPallets: back.reduce((s, r) => s + (r.emptyPallets ?? 0), 0),
  };
}

export type TripView = ReturnType<typeof tripView>;

/** The trip's cost: agreed price plus the extra (null when not priced). */
export const tripCost = (t: {
  priceCents: number | null;
  extraCents: number | null;
}) =>
  t.priceCents === null && t.extraCents === null
    ? null
    : (t.priceCents ?? 0) + (t.extraCents ?? 0);

/** Drops prices for whoever may not see them ("Agoni sees quantities"). */
export function hideCost<T extends Partial<TripView>>(t: T, seeCost: boolean) {
  if (seeCost) return t;
  return {
    ...t,
    priceCents: null,
    extraCents: null,
    extraReason: null,
    vehicleInfo: t.vehicleInfo
      ? { ...t.vehicleInfo, priceCents: null, ratePerKmCents: null }
      : t.vehicleInfo,
    bill: null,
  };
}
