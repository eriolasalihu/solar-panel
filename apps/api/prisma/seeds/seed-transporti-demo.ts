// DEMO data for Transporti (local use only): the sample of the design boards
// (canvas/project: Main, Plani, Projekti), so every screen has something to
// show.
//
//   npm run seed:transporti:demo            create it (removes an older run first)
//   npm run seed:transporti:demo:remove     remove it again
//
// On the demo projects already in the database:
//   "Demo · Fabrika Ferizaj" (Terreni kulm demo) plays «Fabrika Vushtrri»:
//     phase 7.4, KR-118 (10 pallets, no plan), KR-120 (a return), TR-042
//     today, TR-039 delivered with 4 broken panels and an open claim, and
//     closed trips (€1.180 of a €1.600 budget)
//   "Parku Solar Drenas": KR-119, TR-041 on the road, TR-043 from customs
//     tomorrow (waits for the release)
//   "Parku Solar Klinë": TR-040 delivered this week
// plus the three vehicles, the site profiles and a draft offer per project
// with a transport line (the budget).
//
// Rows are written straight, not through the services: demo trips move no
// stock (no OUT movement). Open requests do reserve, as real ones would.
// Recognisable by the numbers below, the vehicle names, ZHD-DEMO-TR and the
// offers OF-DEMO-TR-*.
//
// Production only with an explicit opt-in (Eriola, 2026-12-04, "just to see
// on production how it goes"):
//   TRANSPORTI_DEMO_IN_PRODUCTION=yes npm run seed:transporti:demo
// There it uses only demo projects (the kulm demo Ferizaj, the ground demos
// Rahovec and Podujevë), demo products (DEMO-OF-* and DEMO-TR-*), the real
// people's accounts (Bes, Agon, Rron, Erza), carriers named "(demo)", and
// writes no offers and no photo files (uploads live on Render's disk).
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import {
  FinanceSupplierStatus,
  FinanceSupplierType,
  CustomsDestination,
  CustomsReleaseStatus,
  DamageLocation,
  DamageStatus,
  OfferPriceSource,
  OfferProjectType,
  OfferQtySource,
  OfferStartKind,
  OfferStatus,
  PrismaClient,
  ProductCategory,
  StockUnit,
  TransportClaimStatus,
  TransportKind,
  TransportLineCondition,
  TransportPhotoKind,
  TransportReceipt,
  TransportRequestStatus,
  TransportStatus,
  TransportTruckAccess,
  TransportUnloading,
} from '@prisma/client';

try {
  process.loadEnvFile();
} catch {
  // No .env file: the variables come from the environment.
}

/** A 1×1 transparent PNG: the demo photo of the return KR-120. */
const DEMO_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);
const url = process.env.DATABASE_URL ?? '';
const PROD = process.env.NODE_ENV === 'production' || /neon\.tech/i.test(url);
if (PROD && process.env.TRANSPORTI_DEMO_IN_PRODUCTION !== 'yes') {
  throw new Error(
    'Transporti demo data goes to production only with TRANSPORTI_DEMO_IN_PRODUCTION=yes.',
  );
}

/** Who plays Besi, Agoni, Rroni and Erza (production names differ). */
const PEOPLE: Record<string, string> = PROD
  ? { Besi: 'Bes', Agoni: 'Agon', Rroni: 'Rron', Erza: 'Erza' }
  : { Besi: 'Besi', Agoni: 'Agoni', Rroni: 'Rroni', Erza: 'Erza' };
/** The three demo projects: «Fabrika Vushtrri», «Drenas», «Klinë». */
const PROJECT_CODES = PROD
  ? ['TERRENI-KULM-DEMO-FERIZAJ', 'PRJ-2026-013', 'PRJ-2026-014']
  : ['TERRENI-KULM-DEMO-FERIZAJ', 'TERRENI-DEMO-DRENAS', 'TERRENI-DEMO-KLINE'];
const CARRIERS = PROD
  ? ['Transportuesi A (demo)', 'Transportuesi B (demo)']
  : ['Transportuesi A', 'Transportuesi B'];
/** Production: demo products only. */
const DEMO_SUPPLIER = 'Furnitori demo (Ofertat)';
const DEMO_PRODUCTS = {
  panel: 'DEMO-OF-PNL-580N',
  inverter: 'DEMO-OF-INV-100K',
  construction: 'DEMO-TR-KON',
  cable: 'DEMO-TR-KAB',
};

const prisma = new PrismaClient();

const Y = '2026';
const KR = (n: number) => `KR-${Y}-${n}`;
const TR = (n: number) => `TR-${Y}-0${n}`;
const FD = (n: number) => `FD-${Y}-${n}`;
const REQUESTS = [
  101, 103, 106, 108, 110, 113, 114, 115, 116, 117, 118, 119, 120, 121,
].map(KR);
const TRIPS = [21, 24, 28, 31, 34, 39, 40, 41, 42, 43].map(TR);
const VEHICLES = ['Furgoni i ACE-s', 'rimorkio 13,6 m', 'kamion me vinç'];
const RELEASE = 'ZHD-DEMO-TR';
const OFFERS = ['OF-DEMO-TR-1', 'OF-DEMO-TR-2'];

/** A tiny white PNG: a signature placeholder. */
const SIG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

/** Today in Kosovo, YYYY-MM-DD. */
const today = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Belgrade',
}).format(new Date());
const dayDate = (d: string) => new Date(`${d}T00:00:00Z`);
const addDays = (d: string, n: number) => {
  const x = dayDate(d);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};
/** The next working day after `d` (n of them). */
const workdays = (d: string, n: number) => {
  let x = d;
  let left = Math.abs(n);
  while (left > 0) {
    x = addDays(x, n > 0 ? 1 : -1);
    const wd = dayDate(x).getUTCDay();
    if (wd !== 0 && wd !== 6) left -= 1;
  }
  return x;
};
const at = (d: string, hm: string) => new Date(`${d}T${hm}:00+01:00`);

async function remove() {
  const trips = await prisma.transport.findMany({
    where: { number: { in: TRIPS } },
    select: { id: true, issueId: true },
  });
  const lines = await prisma.transportRequestLine.findMany({
    where: { request: { number: { in: REQUESTS } } },
    select: { damageReportId: true },
  });
  await prisma.transportRequest.deleteMany({
    where: { number: { in: REQUESTS } },
  });
  await prisma.transport.deleteMany({ where: { number: { in: TRIPS } } });
  const reports = lines
    .map((l) => l.damageReportId)
    .filter((x): x is number => !!x);
  if (reports.length) {
    await prisma.damageReport.deleteMany({ where: { id: { in: reports } } });
  }
  const issues = trips.map((t) => t.issueId).filter((x): x is number => !!x);
  if (issues.length) {
    await prisma.projectIssue.deleteMany({ where: { id: { in: issues } } });
  }
  await prisma.customsRelease.deleteMany({ where: { number: RELEASE } });
  await prisma.transportVehicle.deleteMany({
    where: { name: { in: VEHICLES } },
  });
  const projects = await demoProjects(false);
  if (projects) {
    await prisma.transportSiteProfile.deleteMany({
      where: {
        projectId: {
          in: [projects.vushtrri.id, projects.drenas.id, projects.kline.id],
        },
      },
    });
    // The material list the seed gave the kulm demo (it had none).
    await prisma.projectItem.deleteMany({
      where: {
        projectId: projects.vushtrri.id,
        productId: { in: await productIds() },
      },
    });
  }
  // Offers refuse a delete (rule A-14): triggers off for this transaction.
  const offers = await prisma.offer.findMany({
    where: { number: { in: OFFERS } },
    select: { id: true },
  });
  if (offers.length) {
    const ids = offers.map((o) => o.id);
    await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(
        'SET LOCAL session_replication_role = replica',
      );
      await tx.offer.updateMany({
        where: { id: { in: ids } },
        data: { currentVersionId: null },
      });
      await tx.offerLine.deleteMany({
        where: { version: { offerId: { in: ids } } },
      });
      await tx.offerVersion.deleteMany({ where: { offerId: { in: ids } } });
      await tx.offer.deleteMany({ where: { id: { in: ids } } });
    });
  }
  // The numbers go back to the highest one left.
  for (const [prefix, model] of [
    ['KR', 'transportRequest'],
    ['TR', 'transport'],
  ] as const) {
    const key = `${prefix}-${Y}`;
    const rows =
      model === 'transport'
        ? await prisma.transport.findMany({ select: { number: true } })
        : await prisma.transportRequest.findMany({ select: { number: true } });
    const last = Math.max(
      0,
      ...rows
        .map((r) => r.number)
        .filter((n) => n.startsWith(`${key}-`))
        .map((n) => Number(n.slice(key.length + 1))),
    );
    await prisma.transportCounter.upsert({
      where: { key },
      create: { key, last },
      update: { last },
    });
  }
  const fdKey = `FD-${Y}`;
  const fds = await prisma.transport.findMany({
    select: { deliveryNote: true },
  });
  const fdLast = Math.max(
    0,
    ...fds
      .map((r) => r.deliveryNote)
      .filter((n) => n.startsWith(`${fdKey}-`))
      .map((n) => Number(n.slice(fdKey.length + 1))),
  );
  await prisma.transportCounter.upsert({
    where: { key: fdKey },
    create: { key: fdKey, last: fdLast },
    update: { last: fdLast },
  });
}

async function demoProjects(required = true) {
  const [vushtrri, drenas, kline] = await Promise.all(
    PROJECT_CODES.map((code) => prisma.project.findUnique({ where: { code } })),
  );
  // Production: never a real project.
  if (
    PROD &&
    [vushtrri, drenas, kline].some((p) => p && !/^Demo/.test(p.title))
  ) {
    throw new Error('A production project picked for the demo is not a demo.');
  }
  if (!vushtrri || !drenas || !kline) {
    if (!required) return null;
    throw new Error(
      'The Terreni demo projects are missing: run npm run seed:terreni:demo and seed:terreni:kulm:demo first.',
    );
  }
  return { vushtrri, drenas, kline };
}

/** The four products of the demo: by id locally, demo ones in production. */
async function products() {
  if (!PROD) {
    const byId = (id: number) =>
      prisma.product.findUniqueOrThrow({ where: { id } });
    return {
      panel: await byId(42),
      inverter: await byId(49),
      construction: await byId(51),
      cable: await byId(52),
    };
  }
  const supplier = await prisma.supplier.findFirstOrThrow({
    where: { name: DEMO_SUPPLIER },
  });
  const find = (sku: string) =>
    prisma.product.findUniqueOrThrow({ where: { sku } });
  const make = (
    sku: string,
    name: string,
    category: ProductCategory,
    unit: StockUnit,
  ) =>
    prisma.product.upsert({
      where: { sku },
      create: {
        sku,
        name,
        category,
        unit,
        supplierId: supplier.id,
        unitCost: 0,
        salePrice: 0,
      },
      update: {},
    });
  return {
    panel: await find(DEMO_PRODUCTS.panel),
    inverter: await find(DEMO_PRODUCTS.inverter),
    construction: await make(
      DEMO_PRODUCTS.construction,
      'Konstruksion demo (Transporti)',
      ProductCategory.MOUNTING,
      StockUnit.PIECE,
    ),
    cable: await make(
      DEMO_PRODUCTS.cable,
      'Kabllo DC demo (Transporti)',
      ProductCategory.CABLE,
      StockUnit.METER,
    ),
  };
}

/** The ids of the demo's products, for removal (creates nothing). */
async function productIds() {
  if (!PROD) return [42, 49, 51, 52];
  const rows = await prisma.product.findMany({
    where: { sku: { in: Object.values(DEMO_PRODUCTS) } },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

/** The demo photo of the return KR-120 (local only). */
async function returnPhoto(requestId: number, userId: number) {
  const photoPath = `transport/kerkesa-${requestId}/demo.png`;
  const uploads = resolve(process.env.UPLOADS_DIR || './uploads');
  await mkdir(dirname(join(uploads, photoPath)), { recursive: true });
  await writeFile(join(uploads, photoPath), DEMO_PNG);
  await prisma.transportPhoto.create({
    data: {
      requestId,
      kind: TransportPhotoKind.KTHIM,
      storagePath: photoPath,
      mime: 'image/png',
      size: DEMO_PNG.length,
      createdById: userId,
    },
  });
}

async function user(role: string) {
  const name = PEOPLE[role]!;
  const u = await prisma.user.findFirst({ where: { fullName: name } });
  if (!u) throw new Error(`User "${name}" is missing.`);
  return u;
}

async function create() {
  const { vushtrri, drenas, kline } = (await demoProjects())!;
  const [besi, agoni, rroni, erza] = await Promise.all([
    user('Besi'),
    user('Agoni'),
    user('Rroni'),
    user('Erza'),
  ]);
  const depot =
    (await prisma.warehouse.findFirst({
      where: { name: 'Depoja Prishtinë' },
    })) ??
    (await prisma.warehouse.findFirstOrThrow({ orderBy: { id: 'asc' } }));
  // Panels (36 per pallet), inverter, construction, DC cable.
  const { panel, inverter, construction, cable } = await products();
  if (!panel.piecesPerPallet) {
    await prisma.product.update({
      where: { id: panel.id },
      data: {
        piecesPerPallet: 36,
        palletWeightKg: 1170,
        palletStackable: false,
      },
    });
  }

  const phase = (projectId: number, nr: string) =>
    prisma.terreniPhase.findFirst({
      where: { projectId, templatePhase: { nr } },
    });
  const phase74 = await phase(vushtrri.id, '7.4');
  const phase85 = await phase(drenas.id, '8.5');

  // ---- Automjetet ----
  // A carrier is a Furnitor of type "transport & shpedicion" (§7 Financa).
  const carrierOf = async (name: string) =>
    (await prisma.supplier.findFirst({
      where: { name, supplierType: FinanceSupplierType.TRANSPORT },
      select: { id: true },
    })) ??
    (await prisma.supplier.create({
      data: {
        name,
        country: 'Kosovo',
        supplierType: FinanceSupplierType.TRANSPORT,
      },
      select: { id: true },
    }));
  const carrierA = await carrierOf(CARRIERS[0]!);
  const carrierB = await carrierOf(CARRIERS[1]!);
  const [van, trailer, crane] = await Promise.all([
    prisma.transportVehicle.create({
      data: {
        name: VEHICLES[0],
        size: TransportTruckAccess.FURGON,
        maxKg: 1200,
        palletPlaces: 2,
        priceCents: 3500,
        note: 'Ngarkesa të vogla',
      },
    }),
    prisma.transportVehicle.create({
      data: {
        name: VEHICLES[1],
        carrier: CARRIERS[0],
        carrierSupplierId: carrierA.id,
        size: TransportTruckAccess.TRAILER,
        maxKg: 24000,
        palletPlaces: 20,
        priceCents: 16000,
        note: '20 paleta panelesh',
      },
    }),
    prisma.transportVehicle.create({
      data: {
        name: VEHICLES[2],
        carrier: CARRIERS[1],
        carrierSupplierId: carrierB.id,
        size: TransportTruckAccess.KAMION,
        maxKg: 12000,
        palletPlaces: 10,
        hasCrane: true,
        priceCents: 24000,
        ratePerKmCents: 120,
        note: 'Shkarkon vetë',
      },
    }),
  ]);

  // ---- Objekti: si pranohet materiali ----
  await prisma.transportSiteProfile.createMany({
    data: [
      {
        projectId: vushtrri.id,
        truckAccess: TransportTruckAccess.TRAILER,
        unloading: TransportUnloading.VINC,
        liftingNote: 'vinçi i objektit është i rezervuar 08:00–12:00',
        palletPlace: 'në kulm, në vendet e shënuara në planin e statikës',
        receiverId: rroni.id,
        backupReceiverId: agoni.id,
        receivingHours: '07:00–15:00, ditë pune',
        maxPalletsOnSite: 12,
        note: 'Rimorkio 13,6 m, nga porta kryesore.',
        updatedById: agoni.id,
      },
      {
        projectId: drenas.id,
        truckAccess: TransportTruckAccess.TRAILER,
        unloading: TransportUnloading.PIRUN,
        palletPlace: 'te kontejneri, në zhavorr',
        receiverId: agoni.id,
        receivingHours: '07:00–16:00',
        distanceKm: 38,
        updatedById: rroni.id,
      },
      {
        projectId: kline.id,
        truckAccess: TransportTruckAccess.KAMION,
        unloading: TransportUnloading.PIRUN,
        palletPlace: 'në hyrje të parcelës',
        receiverId: rroni.id,
        receivingHours: '08:00–15:00',
        distanceKm: 72,
        updatedById: rroni.id,
      },
    ],
  });

  // The kulm demo's material list (Projekti: «Duhen»).
  await prisma.projectItem.createMany({
    data: [
      {
        projectId: vushtrri.id,
        productId: panel.id,
        quantity: 1152,
        unitPrice: 0,
      },
      {
        projectId: vushtrri.id,
        productId: construction.id,
        quantity: 18,
        unitPrice: 0,
      },
      {
        projectId: vushtrri.id,
        productId: inverter.id,
        quantity: 2,
        unitPrice: 0,
      },
      {
        projectId: vushtrri.id,
        productId: cable.id,
        quantity: 400,
        unitPrice: 0,
      },
    ],
  });

  // ---- Trips ----
  type Line = {
    productId: number;
    quantity: number;
    pallets?: number | null;
    received?: number;
    damaged?: number;
    loaded?: boolean;
    condition?: TransportLineCondition;
  };
  let fd = 160;
  const trip = async (o: {
    n: number;
    kr: number;
    projectId: number;
    kind?: TransportKind;
    day: string;
    window: [string, string];
    loadAt?: string;
    vehicle: typeof van;
    price?: number;
    extra?: [number, string];
    status: TransportStatus;
    ready?: boolean;
    receipt?: TransportReceipt;
    receiptNote?: string;
    lines: Line[];
    requestedBy: number;
    receiverId: number;
    phaseId?: number | null;
    customsReleaseId?: number;
    unloading?: TransportUnloading;
  }) => {
    fd += 1;
    const loaded =
      o.status === TransportStatus.NE_RRUGE ||
      o.status === TransportStatus.DOREZUAR ||
      o.status === TransportStatus.MBYLLUR;
    const received =
      o.status === TransportStatus.DOREZUAR ||
      o.status === TransportStatus.MBYLLUR;
    const t = await prisma.transport.create({
      data: {
        number: TR(o.n),
        deliveryNote: FD(fd),
        kind: o.kind ?? TransportKind.DOREZIM_NE_OBJEKT,
        status: o.status,
        projectId: o.projectId,
        fromWarehouseId:
          o.kind === TransportKind.DIREKT_NGA_DOGANA ? null : depot.id,
        customsReleaseId: o.customsReleaseId,
        day: dayDate(o.day),
        loadAt: o.loadAt ?? null,
        windowFrom: o.window[0],
        windowTo: o.window[1],
        vehicleId: o.vehicle.id,
        vehicle: o.vehicle.name,
        carrier: o.vehicle.carrier,
        priceCents: o.price ?? o.vehicle.priceCents,
        extraCents: o.extra?.[0] ?? null,
        extraReason: o.extra?.[1] ?? null,
        plannedById: besi.id,
        plannedAt: at(addDays(o.day, -3), '10:00'),
        readyAt: o.ready || loaded ? at(addDays(o.day, -1), '16:00') : null,
        readyById: o.ready || loaded ? o.receiverId : null,
        loadedAt: loaded ? at(o.day, o.loadAt ?? '07:00') : null,
        loadedById: loaded ? besi.id : null,
        driverName: loaded ? 'Arben Hoxha' : null,
        plate: loaded ? '01-482-KS' : null,
        driverSignature: loaded ? 'Arben Hoxha' : null,
        driverSignatureImage: loaded ? SIG : null,
        receivedAt: received ? at(o.day, o.window[0]) : null,
        receivedById: received ? o.receiverId : null,
        receipt: received ? (o.receipt ?? TransportReceipt.NE_RREGULL) : null,
        receiptNote: o.receiptNote ?? null,
        receiverSignature: received ? 'Pranuesi' : null,
        receiverSignatureImage: received ? SIG : null,
        closedAt:
          o.status === TransportStatus.MBYLLUR
            ? at(addDays(o.day, 1), '12:00')
            : null,
        closedById: o.status === TransportStatus.MBYLLUR ? besi.id : null,
      },
    });
    const r = await prisma.transportRequest.create({
      data: {
        number: KR(o.kr),
        kind: o.kind ?? TransportKind.DOREZIM_NE_OBJEKT,
        projectId: o.projectId,
        fromWarehouseId:
          o.kind === TransportKind.DIREKT_NGA_DOGANA ? null : depot.id,
        customsReleaseId: o.customsReleaseId,
        phaseId: o.phaseId ?? null,
        neededBy: dayDate(o.day),
        unloading: o.unloading ?? TransportUnloading.PIRUN,
        receiverId: o.receiverId,
        status: TransportRequestStatus.PLANIFIKUAR,
        requestedById: o.requestedBy,
        transportId: t.id,
        createdAt: at(addDays(o.day, -5), '09:00'),
      },
    });
    for (const l of o.lines) {
      await prisma.transportRequestLine.create({
        data: {
          requestId: r.id,
          productId: l.productId,
          quantity: l.quantity,
          pallets: l.pallets ?? null,
          condition: l.condition ?? null,
          loadedQuantity: loaded ? l.quantity : null,
          receivedQuantity: received ? (l.received ?? l.quantity) : null,
          damagedQuantity: received ? (l.damaged ?? 0) : null,
        },
      });
    }
    return t;
  };

  const monday = addDays(today, -((dayDate(today).getUTCDay() + 6) % 7));
  const tomorrow = workdays(today, 1);

  // History of the kulm demo: €1.180 of €1.600 with TR-039 and TR-042.
  await trip({
    n: 21,
    kr: 101,
    projectId: vushtrri.id,
    day: workdays(today, -22),
    window: ['08:00', '10:00'],
    vehicle: crane,
    status: TransportStatus.MBYLLUR,
    lines: [{ productId: construction.id, quantity: 9, pallets: 9 }],
    requestedBy: agoni.id,
    receiverId: rroni.id,
    unloading: TransportUnloading.VINC,
  });
  await trip({
    n: 24,
    kr: 103,
    projectId: vushtrri.id,
    day: workdays(today, -20),
    window: ['08:00', '10:00'],
    vehicle: crane,
    status: TransportStatus.MBYLLUR,
    lines: [{ productId: construction.id, quantity: 9, pallets: 9 }],
    requestedBy: agoni.id,
    receiverId: rroni.id,
    unloading: TransportUnloading.VINC,
  });
  await trip({
    n: 28,
    kr: 106,
    projectId: vushtrri.id,
    day: workdays(today, -17),
    window: ['08:00', '10:00'],
    vehicle: trailer,
    price: 28000,
    status: TransportStatus.MBYLLUR,
    lines: [{ productId: panel.id, quantity: 432, pallets: 12 }],
    requestedBy: agoni.id,
    receiverId: rroni.id,
    unloading: TransportUnloading.VINC,
  });
  await trip({
    n: 31,
    kr: 108,
    projectId: vushtrri.id,
    day: workdays(today, -16),
    window: ['10:00', '12:00'],
    vehicle: crane,
    price: 15000,
    status: TransportStatus.MBYLLUR,
    lines: [{ productId: cable.id, quantity: 200 }],
    requestedBy: agoni.id,
    receiverId: rroni.id,
  });
  await trip({
    n: 34,
    kr: 110,
    projectId: vushtrri.id,
    day: workdays(today, -14),
    window: ['13:00', '14:00'],
    vehicle: van,
    status: TransportStatus.MBYLLUR,
    lines: [{ productId: cable.id, quantity: 100 }],
    requestedBy: agoni.id,
    receiverId: rroni.id,
  });
  // TR-039: 4 broken panels, an open claim with Transportuesi A.
  const t39 = await trip({
    n: 39,
    kr: 113,
    projectId: vushtrri.id,
    day: workdays(today, -5),
    window: ['08:00', '10:00'],
    loadAt: '07:00',
    vehicle: trailer,
    extra: [4000, 'pritje'],
    status: TransportStatus.DOREZUAR,
    receipt: TransportReceipt.ME_VEREJTJE,
    receiptNote: '1 paletë e dëmtuar · 4 copë të thyera. Kënd i shtypur.',
    lines: [{ productId: panel.id, quantity: 360, pallets: 10, damaged: 4 }],
    requestedBy: agoni.id,
    receiverId: rroni.id,
    phaseId: phase74?.id,
    unloading: TransportUnloading.VINC,
  });
  const issue = await prisma.projectIssue.create({
    data: {
      projectId: vushtrri.id,
      title: `${TR(39)}: 4 panele të thyera`,
      detail:
        '4 panele të thyera në një paletë me kënd të shtypur. Fotot dhe fletëdërgesa me vërejtje janë bashkangjitur.',
      createdById: rroni.id,
    },
  });
  const line39 = await prisma.transportRequestLine.findFirstOrThrow({
    where: { request: { transportId: t39.id } },
  });
  const report = await prisma.damageReport.create({
    data: {
      productId: panel.id,
      quantity: 4,
      location: DamageLocation.TRANSPORT,
      description: `${TR(39)}: 4 panele të thyera në pranim`,
      projectId: vushtrri.id,
      status: DamageStatus.REPORTED,
      reportedById: rroni.id,
    },
  });
  await prisma.transportRequestLine.update({
    where: { id: line39.id },
    data: { damageReportId: report.id },
  });
  await prisma.transport.update({
    where: { id: t39.id },
    data: {
      issueId: issue.id,
      claimStatus: TransportClaimStatus.HAPUR,
      claimOpenedAt: at(workdays(today, -5), '11:00'),
    },
  });

  // This week.
  // TR-040: one pallet short, not settled yet (shows "në rrugë"); crane hours.
  const t40 = await trip({
    n: 40,
    kr: 114,
    projectId: kline.id,
    day: monday < today ? addDays(monday, 1) : workdays(today, -1),
    window: ['09:00', '11:00'],
    vehicle: crane,
    status: TransportStatus.DOREZUAR,
    receipt: TransportReceipt.ME_VEREJTJE,
    receiptNote: 'Erdhën 5 paleta nga 6.',
    lines: [
      { productId: construction.id, quantity: 6, pallets: 6, received: 5 },
    ],
    requestedBy: rroni.id,
    receiverId: rroni.id,
  });
  // TR-041: on the road, the window passed long ago (late).
  const t41 = await trip({
    n: 41,
    kr: 115,
    projectId: drenas.id,
    day: today,
    window: ['09:00', '11:00'],
    loadAt: '07:00',
    vehicle: trailer,
    status: TransportStatus.NE_RRUGE,
    lines: [{ productId: panel.id, quantity: 720, pallets: 20 }],
    requestedBy: rroni.id,
    receiverId: agoni.id,
  });
  await trip({
    n: 42,
    kr: 116,
    projectId: vushtrri.id,
    day: today,
    window: ['13:00', '14:00'],
    loadAt: '12:00',
    vehicle: van,
    status: TransportStatus.PLANIFIKUAR,
    ready: true,
    lines: [
      { productId: inverter.id, quantity: 2 },
      { productId: cable.id, quantity: 100 },
    ],
    requestedBy: agoni.id,
    receiverId: rroni.id,
  });
  // TR-043: straight from customs, waits for the release (step 3 of 6).
  const release = await prisma.customsRelease.create({
    data: {
      number: RELEASE,
      productId: panel.id,
      quantity: 396,
      destination: CustomsDestination.SITE,
      projectId: drenas.id,
      receiverId: agoni.id,
      neededOn: dayDate(tomorrow),
      requestedById: besi.id,
      status: CustomsReleaseStatus.ACTIVE,
      currentStep: 3,
    },
  });
  // TR-043 was not ready at 16:00 the day before: held.
  const t43 = await trip({
    n: 43,
    kr: 117,
    projectId: drenas.id,
    kind: TransportKind.DIREKT_NGA_DOGANA,
    customsReleaseId: release.id,
    day: tomorrow,
    window: ['08:00', '10:00'],
    loadAt: '06:30',
    vehicle: trailer,
    status: TransportStatus.PLANIFIKUAR,
    lines: [{ productId: panel.id, quantity: 396, pallets: 11 }],
    requestedBy: rroni.id,
    receiverId: agoni.id,
  });

  // ---- The follow-up states ----
  await prisma.transport.update({
    where: { id: t40.id },
    data: { craneFrom: '09:00', craneTo: '10:30' },
  });
  await prisma.transport.update({
    where: { id: t41.id },
    data: { lateNotifiedAt: at(today, '13:05') },
  });
  await prisma.transport.update({
    where: { id: t43.id },
    data: {
      heldAt: at(today, '16:00'),
      heldReason: 'Objekti nuk tha «Gati për pranim» deri në 16:00.',
    },
  });

  // ---- Kërkesa pa plan ----
  await prisma.transportRequest.create({
    data: {
      number: KR(118),
      projectId: vushtrri.id,
      fromWarehouseId: depot.id,
      phaseId: phase74?.id ?? null,
      neededBy: dayDate(tomorrow),
      unloading: TransportUnloading.VINC,
      receiverId: rroni.id,
      requestedById: agoni.id,
      createdAt: at(workdays(today, -1), '15:30'),
      lines: { create: [{ productId: panel.id, quantity: 360, pallets: 10 }] },
    },
  });
  await prisma.transportRequest.create({
    data: {
      number: KR(119),
      projectId: drenas.id,
      fromWarehouseId: depot.id,
      phaseId: phase85?.id ?? null,
      neededBy: dayDate(workdays(today, 3)),
      unloading: TransportUnloading.PIRUN,
      receiverId: agoni.id,
      requestedById: rroni.id,
      createdAt: at(today, '08:10'),
      lines: {
        create: [
          { productId: inverter.id, quantity: 1 },
          { productId: cable.id, quantity: 400 },
        ],
      },
    },
  });
  const kr120 = await prisma.transportRequest.create({
    data: {
      number: KR(120),
      kind: TransportKind.KTHIM,
      projectId: vushtrri.id,
      toWarehouseId: depot.id,
      emptyPallets: 6,
      neededBy: null,
      unloading: TransportUnloading.VINC,
      receiverId: besi.id,
      requestedById: rroni.id,
      createdAt: at(today, '09:00'),
      lines: {
        create: [
          {
            productId: panel.id,
            quantity: 4,
            condition: TransportLineCondition.DEMTUAR,
          },
        ],
      },
    },
  });
  // A return goes with its photo (kind 5): a 1×1 picture under UPLOADS_DIR.
  // Not in production: the file would land on this machine, not on Render.
  if (!PROD) await returnPhoto(kr120.id, rroni.id);

  // KR-121: straight from a Furnitor to the site (nothing reserved in the depot).
  const vendor = PROD
    ? await prisma.supplier.findFirst({
        where: { name: DEMO_SUPPLIER },
        select: { id: true },
      })
    : await prisma.supplier.findFirst({
        where: {
          status: FinanceSupplierStatus.ACTIVE,
          OR: [
            { supplierType: null },
            { supplierType: { not: FinanceSupplierType.TRANSPORT } },
          ],
        },
        select: { id: true },
        orderBy: { id: 'asc' },
      });
  if (vendor) {
    await prisma.transportRequest.create({
      data: {
        number: KR(121),
        projectId: kline.id,
        fromSupplierId: vendor.id,
        neededBy: dayDate(workdays(today, 4)),
        unloading: TransportUnloading.PIRUN,
        receiverId: rroni.id,
        requestedById: rroni.id,
        createdAt: at(today, '10:15'),
        lines: {
          create: [{ productId: construction.id, quantity: 4, pallets: 4 }],
        },
      },
    });
  }
  // The crane truck's usual price to the kulm site (price per route).
  await prisma.transportRoutePrice.create({
    data: { vehicleId: crane.id, projectId: vushtrri.id, priceCents: 21000 },
  });

  // ---- The budget: a draft offer per project with a transport line ----
  // Production: no offers (they are permanent there, rule A-14).
  const budgets: [typeof vushtrri, string, number][] = PROD
    ? []
    : [
        [vushtrri, OFFERS[0], 160000],
        [drenas, OFFERS[1], 390000],
      ];
  for (const [project, number, cents] of budgets) {
    const offer = await prisma.offer.create({
      data: {
        number,
        year: Number(Y),
        projectId: project.id,
        clientName: `${project.title} (demo transporti)`,
        siteName: project.title,
        projectType: OfferProjectType.KULM,
        preparedById: erza.id,
        startKind: OfferStartKind.PROJECT,
        createdById: erza.id,
        status: OfferStatus.DRAFT,
      },
    });
    const version = await prisma.offerVersion.create({
      data: {
        offerId: offer.id,
        versionNo: 1,
        priceCents: BigInt(cents * 20),
        priceSource: OfferPriceSource.TYPED,
        targetMarginBp: 1500,
        standardPriceCents: BigInt(cents * 20),
        standardMarginBp: 1500,
        vatBp: 1800,
        paymentPlan: [],
        validityDays: 30,
        deliveryWeeks: 6,
        workmanshipWarrantyYears: 2,
        reserveBp: 0,
        createdById: erza.id,
      },
    });
    await prisma.offerLine.create({
      data: {
        versionId: version.id,
        sort: 1,
        key: 'transport',
        costGroupKey: 'transport',
        label: 'Transporti i materialit',
        qty: 1,
        unit: 'shërbim',
        qtySource: OfferQtySource.HAND,
        unitCostCents: cents,
        createdById: erza.id,
      },
    });
    await prisma.offer.update({
      where: { id: offer.id },
      data: { currentVersionId: version.id },
    });
  }

  // Next numbers: KR-…-122, TR-…-044, FD after the last one written.
  for (const [key, last] of [
    [`KR-${Y}`, 121],
    [`TR-${Y}`, 43],
    [`FD-${Y}`, fd],
  ] as const) {
    await prisma.transportCounter.upsert({
      where: { key },
      create: { key, last },
      update: { last },
    });
  }
  console.log(
    `Transporti demo: 3 vehicles, 3 site profiles, ${TRIPS.length} trips, 3 open requests (${KR(118)}, ${KR(119)}, ${KR(120)}).`,
  );
}

async function main() {
  await remove();
  if (process.argv.includes('--remove')) {
    console.log('Transporti demo removed.');
    return;
  }
  await create();
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
