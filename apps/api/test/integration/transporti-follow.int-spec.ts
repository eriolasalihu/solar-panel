import {
  FinanceSupplierType,
  StockRole,
  TerreniRole,
  UserKind,
} from '@prisma/client';
import { addCalendarDays, kosovoDay } from '../../src/common/kosovo-time';
import { TransportiFollowService } from '../../src/modules/transporti/transporti-follow.service';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

// A PNG by its first bytes (the storage checks the content, not the name).
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64, 1),
]);

const SIG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

/** A moment at hh:mm Kosovo time (CET/CEST) on a Kosovo day. */
const at = (day: string, hhmm: string) => {
  for (const offset of ['+01:00', '+02:00']) {
    const d = new Date(`${day}T${hhmm}:00${offset}`);
    if (kosovoDay(d) === day) {
      const shown = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Belgrade',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(d);
      if (shown === hhmm) return d;
    }
  }
  throw new Error(`no ${day} ${hhmm}`);
};

/** L2 step 4: the loader's two photos before «U ngarkua». */
async function snap(
  t: TestApp,
  who: number,
  tripId: number,
  kinds: string[] = ['NGARKESA', 'RRIPAT'],
) {
  for (const kind of kinds) {
    await t
      .as(who)
      .upload(
        `/transporti/${tripId}/foto`,
        'photo',
        { buffer: PNG, name: `${kind.toLowerCase()}.png` },
        { kind },
      )
      .expect(201);
  }
}

// Transporti, what goes wrong and what follows (blueprint §5–§8): the trip
// held at 16:00, the late truck, «E kthyer», missing pieces "në rrugë",
// depot trips, one truck for two projects, Erza's bills, the field
// reporter, the crane's hours.
describe('Transporti · when something goes wrong (real database)', () => {
  let t: TestApp;
  let follow: TransportiFollowService;
  let besi: number;
  let engineer: number;
  let receiver: number;
  let erza: number;
  const before = process.env.TRANSPORTI_V1;
  const today = kosovoDay(new Date());
  const tomorrow = addCalendarDays(today, 1);

  beforeAll(async () => {
    process.env.TRANSPORTI_V1 = 'true';
    t = await startTestApp();
    follow = t.app.get(TransportiFollowService);
    besi = (await t.fixtures.user(StockRole.MANAGER)).id;
    engineer = (await t.fixtures.user(StockRole.VIEWER)).id;
    await t.prisma.user.update({
      where: { id: engineer },
      data: { terreniRole: TerreniRole.INXHINIER },
    });
    receiver = (await t.fixtures.user(StockRole.VIEWER)).id;
    erza = (await t.fixtures.user(StockRole.VIEWER)).id;
    await t.prisma.user.update({
      where: { id: erza },
      data: { customsFinance: true },
    });
  });
  afterAll(async () => {
    process.env.TRANSPORTI_V1 = before;
    await t.app.close();
  });

  async function setup(receiverId = receiver) {
    const project = await t.fixtures.project();
    const panel = await t.fixtures.product(1000);
    await t.prisma.product.update({
      where: { id: panel.id },
      data: {
        piecesPerPallet: 36,
        palletWeightKg: 1170,
        palletStackable: false,
      },
    });
    await t.prisma.projectItem.create({
      data: {
        projectId: project.id,
        productId: panel.id,
        quantity: 720,
        unitPrice: 150,
      },
    });
    await t
      .as(engineer)
      .put(`/transporti/projects/${project.id}/objekti`, {
        truckAccess: 'TRAILER',
        unloading: 'PIRUN',
        palletPlace: 'Para halles',
        receiverId,
        receivingHours: '07:00–15:00',
      })
      .expect(200);
    return { project, panel };
  }

  async function ask(projectId: number, productId: number, pallets = 2) {
    const res = await t
      .as(engineer)
      .post(`/transporti/projects/${projectId}/kerkesat`, {
        lines: [{ productId, pallets, quantity: 1 }],
        neededBy: addCalendarDays(today, 3),
      })
      .expect(201);
    return res.body.request as { id: number };
  }

  async function plan(requestIds: number[], extra: object = {}) {
    const res = await t
      .as(besi)
      .post('/transporti/planifiko', {
        requestIds,
        day: tomorrow,
        windowFrom: '07:00',
        windowTo: '09:00',
        vehicle: 'Kamion',
        ...extra,
      })
      .expect(201);
    return res.body as { id: number; lines: { id: number }[] };
  }

  async function loadIt(trip: { id: number; lines: { id: number }[] }) {
    await t.as(receiver).post(`/transporti/${trip.id}/gati`).expect(200);
    await snap(t, besi, trip.id);
    await t
      .as(besi)
      .post(`/transporti/${trip.id}/ngarko`, {
        checkedLineIds: trip.lines.map((l) => l.id),
        driverName: 'Driton',
        plate: '01-123-AB',
        signature: SIG,
      })
      .expect(200);
  }

  it('holds a trip with no «Gati» by 16:00, and «Gati» or another day ends it', async () => {
    const { project, panel } = await setup();
    const trip = await plan([(await ask(project.id, panel.id)).id]);

    expect(await follow.holdUnready(at(today, '15:30'))).toBe(0);
    expect(await follow.holdUnready(at(today, '16:05'))).toBeGreaterThan(0);
    let view = await t.as(besi).get(`/transporti/${trip.id}`).expect(200);
    expect(view.body.held).not.toBeNull();

    const decisions = await t.as(besi).get('/transporti/vendimet').expect(200);
    expect(
      decisions.body.find((d: { key: string }) => d.key === `HELD-${trip.id}`),
    ).toBeDefined();

    // Besi moves it: the hold ends, the new day needs a new «Gati».
    view = await t
      .as(besi)
      .post(`/transporti/${trip.id}/dite`, {
        day: addCalendarDays(today, 2),
        windowFrom: '08:00',
        windowTo: '10:00',
      })
      .expect(200);
    expect(view.body.held).toBeNull();
    expect(view.body.day).toBe(addCalendarDays(today, 2));
    await t
      .as(engineer)
      .post(`/transporti/${trip.id}/dite`, {
        day: tomorrow,
        windowFrom: '08:00',
        windowTo: '10:00',
      })
      .expect(403);

    // Held again; «Gati» ends it.
    await t.prisma.transport.update({
      where: { id: trip.id },
      data: { heldAt: new Date(), heldReason: 'test' },
    });
    view = await t.as(receiver).post(`/transporti/${trip.id}/gati`).expect(200);
    expect(view.body.held).toBeNull();
  });

  it('tells Besi once when a truck is two hours past its window', async () => {
    const { project, panel } = await setup();
    const trip = await plan([(await ask(project.id, panel.id)).id]);
    await loadIt(trip);
    await t.prisma.transport.update({
      where: { id: trip.id },
      data: { day: new Date(`${today}T00:00:00Z`) },
    });
    expect(await follow.flagLate(at(today, '10:30'))).toBe(0);
    expect(await follow.flagLate(at(today, '11:05'))).toBeGreaterThan(0);
    expect(await follow.flagLate(at(today, '11:10'))).toBe(0);
    const view = await t.as(besi).get(`/transporti/${trip.id}`).expect(200);
    expect(view.body.late).not.toBeNull();
    const note = await t.prisma.notification.findFirst({
      where: { userId: besi, type: 'TRANSPORT_LATE' },
    });
    expect(note).not.toBeNull();
  });

  it('«E kthyer» keeps the load on the truck; missing pieces stay on the road until settled', async () => {
    const { project, panel } = await setup();
    const trip = await plan([(await ask(project.id, panel.id)).id]);
    await loadIt(trip);

    await t
      .as(receiver)
      .post(`/transporti/${trip.id}/kthyer`, {
        reason: 'Pirun i prishur',
        extraCents: 8000,
      })
      .expect(200);
    const lineId = trip.lines[0].id;
    await t
      .as(receiver)
      .post(`/transporti/${trip.id}/prano`, {
        lines: [{ lineId, received: 72, damaged: 0 }],
        signature: SIG,
      })
      .expect(400);
    let view = await t
      .as(besi)
      .post(`/transporti/${trip.id}/dite`, {
        day: tomorrow,
        windowFrom: '07:00',
        windowTo: '09:00',
      })
      .expect(200);
    expect(view.body.bounced).toBeNull();
    expect(view.body.status).toBe('NE_RRUGE');
    expect(view.body.extraCents).toBe(8000);

    // 36 of 72 arrive.
    await t
      .as(receiver)
      .post(`/transporti/${trip.id}/prano`, {
        lines: [{ lineId, received: 36, damaged: 0 }],
        note: 'Një paletë mungon',
        signature: SIG,
      })
      .expect(200);
    let tab = await t
      .as(besi)
      .get(`/transporti/projects/${project.id}`)
      .expect(200);
    let row = tab.body.material.find(
      (m: { product: { id: number } }) => m.product.id === panel.id,
    );
    expect(row).toMatchObject({ onSite: 36, onRoad: 36, missing: 0 });

    await t
      .as(engineer)
      .post(`/transporti/rreshtat/${lineId}/mungesa`, {
        outcome: 'HUMBEN',
        note: 'Ankesë te transportuesi',
      })
      .expect(403);
    view = await t
      .as(besi)
      .post(`/transporti/rreshtat/${lineId}/mungesa`, {
        outcome: 'HUMBEN',
        note: 'Ankesë te transportuesi',
      })
      .expect(200);
    expect(view.body.lines[0].missingOutcome).toBe('HUMBEN');
    tab = await t
      .as(besi)
      .get(`/transporti/projects/${project.id}`)
      .expect(200);
    row = tab.body.material.find(
      (m: { product: { id: number } }) => m.product.id === panel.id,
    );
    expect(row).toMatchObject({ onSite: 36, onRoad: 0, missing: 36 });
    await t
      .as(besi)
      .post(`/transporti/rreshtat/${lineId}/mungesa`, {
        outcome: 'ARRITEN',
        note: 'dy herë',
      })
      .expect(400);
  });

  it('a depot trip from a Furnitor puts the goods into stock at the depot', async () => {
    const panel = await t.fixtures.product(10);
    const depot = await t.prisma.warehouse.create({
      data: { name: `Depo IT ${panel.id}` },
    });
    const supplier = await t.prisma.supplier.create({
      data: { name: `Furnitor IT ${panel.id}`, country: 'Kosovo' },
    });
    const created = await t
      .as(besi)
      .post('/transporti/depo', {
        kind: 'HYRJE_NE_DEPO',
        fromSupplierId: supplier.id,
        toWarehouseId: depot.id,
        lines: [{ productId: panel.id, quantity: 50 }],
        day: tomorrow,
        windowFrom: '08:00',
        windowTo: '10:00',
        vehicle: 'Furgoni',
      })
      .expect(201);
    const trip = created.body;
    expect(trip.kind).toBe('HYRJE_NE_DEPO');
    expect(trip.can.ready).toBe(false);
    const depotLoad = {
      checkedLineIds: trip.lines.map((l: { id: number }) => l.id),
      driverName: 'Arben',
      plate: '02-222-BB',
      signature: SIG,
    };
    // A depot trip needs the two photos too.
    const noPhotos = await t
      .as(besi)
      .post(`/transporti/${trip.id}/ngarko`, depotLoad)
      .expect(400);
    expect(noPhotos.body.message).toMatch(/fotot/);
    await snap(t, besi, trip.id);
    await t
      .as(besi)
      .post(`/transporti/${trip.id}/ngarko`, depotLoad)
      .expect(200);
    expect(await t.fixtures.stockOf(panel.id)).toBe(10);
    await t
      .as(besi)
      .post(`/transporti/${trip.id}/prano`, {
        lines: [{ lineId: trip.lines[0].id, received: 50, damaged: 0 }],
        signature: SIG,
      })
      .expect(200);
    expect(await t.fixtures.stockOf(panel.id)).toBe(60);
  });

  it('one truck for two projects splits the cost by pallets', async () => {
    const a = await setup();
    const b = await setup();
    const trip = await plan([(await ask(a.project.id, a.panel.id, 3)).id], {
      priceCents: 40_000,
    });
    const second = await ask(b.project.id, b.panel.id, 1);
    await t
      .as(besi)
      .post(`/transporti/kerkesat/${second.id}/bashko/${trip.id}`)
      .expect(200);
    const tabA = await t
      .as(besi)
      .get(`/transporti/projects/${a.project.id}`)
      .expect(200);
    const tabB = await t
      .as(besi)
      .get(`/transporti/projects/${b.project.id}`)
      .expect(200);
    expect(tabA.body.cost.spentCents).toBe(30_000);
    expect(tabB.body.cost.spentCents).toBe(10_000);
    expect(tabB.body.trips.map((x: { id: number }) => x.id)).toContain(trip.id);
  });

  it('Erza matches a carrier’s bill to its closed trips', async () => {
    const carrier = await t.prisma.supplier.create({
      data: {
        name: `Transportuesi IT ${Date.now()}`,
        supplierType: FinanceSupplierType.TRANSPORT,
      },
    });
    const other = await t.prisma.supplier.create({
      data: { name: `Jo transport ${Date.now()}` },
    });
    await t
      .as(besi)
      .post('/transporti/automjetet', {
        name: 'rimorkio',
        carrierSupplierId: other.id,
        size: 'TRAILER',
        maxKg: 24000,
        palletPlaces: 33,
        hasCrane: false,
      })
      .expect(400);
    const vehicle = await t
      .as(besi)
      .post('/transporti/automjetet', {
        name: 'rimorkio',
        carrierSupplierId: carrier.id,
        size: 'TRAILER',
        maxKg: 24000,
        palletPlaces: 33,
        hasCrane: false,
        priceCents: 30_000,
      })
      .expect(201);
    expect(vehicle.body.carrier).toBe(carrier.name);

    const { project, panel } = await setup();
    const trip = await plan([(await ask(project.id, panel.id)).id], {
      vehicleId: vehicle.body.id,
    });
    await loadIt(trip);
    await t
      .as(receiver)
      .post(`/transporti/${trip.id}/prano`, {
        lines: [{ lineId: trip.lines[0].id, received: 72, damaged: 0 }],
        signature: SIG,
      })
      .expect(200);
    await t
      .as(besi)
      .post(`/transporti/${trip.id}/mbyll`, { priceCents: 30_000 })
      .expect(200);

    const bill = await t.prisma.financeBill.create({
      data: {
        supplierId: carrier.id,
        supplierNo: 'F-77',
        issuedOn: new Date(`${today}T00:00:00Z`),
        netEur: 320,
        vatEur: 57.6,
        grossEur: 377.6,
        tag: 'COMPANY',
      },
    });
    await t.as(engineer).get('/transporti/faturat').expect(403);
    const before = await t.as(erza).get('/transporti/faturat').expect(200);
    expect(before.body.unmatched.map((x: { id: number }) => x.id)).toContain(
      trip.id,
    );
    const after = await t
      .as(erza)
      .post('/transporti/faturat/perputh', {
        billId: bill.id,
        transportIds: [trip.id],
      })
      .expect(200);
    const row = after.body.bills.find((b: { id: number }) => b.id === bill.id);
    expect(row).toMatchObject({ tripsCents: 30_000, differenceCents: 2_000 });
  });

  it('a field reporter receives for the own site only, without prices', async () => {
    const reporter = (await t.fixtures.user(StockRole.VIEWER)).id;
    await t.prisma.user.update({
      where: { id: reporter },
      data: { kind: UserKind.FIELD_WORKER, phone: `+3834411${reporter}` },
    });
    const own = await setup(reporter);
    const trip = await plan([(await ask(own.project.id, own.panel.id)).id], {
      priceCents: 12_000,
    });
    const other = await setup();
    const otherTrip = await plan([
      (await ask(other.project.id, other.panel.id)).id,
    ]);

    const me = await t.as(reporter).get('/transporti/me').expect(200);
    expect(me.body.can.receiveOwn).toBe(true);
    await t.as(reporter).get('/transporti/tabela').expect(403);
    await t
      .as(reporter)
      .get(`/transporti/projects/${own.project.id}`)
      .expect(403);
    const sot = await t.as(reporter).get('/transporti/sot').expect(200);
    expect(sot.body.receive.map((c: { id: number }) => c.id)).toEqual([
      trip.id,
    ]);
    const view = await t.as(reporter).get(`/transporti/${trip.id}`).expect(200);
    expect(view.body.priceCents).toBeNull();
    await t.as(reporter).get(`/transporti/${otherTrip.id}`).expect(403);
    await t.as(reporter).post(`/transporti/${trip.id}/gati`).expect(200);
    const phases = await t
      .as(reporter)
      .get(`/transporti/projects/${own.project.id}/fazat`)
      .expect(200);
    expect(Array.isArray(phases.body)).toBe(true);
    await t
      .as(reporter)
      .get(`/transporti/projects/${other.project.id}/fazat`)
      .expect(403);
  });

  it('a roof’s crane hours must meet the truck’s window', async () => {
    const { project, panel } = await setup();
    const request = await ask(project.id, panel.id);
    await t
      .as(besi)
      .post('/transporti/planifiko', {
        requestIds: [request.id],
        day: tomorrow,
        windowFrom: '07:00',
        windowTo: '09:00',
        vehicle: 'Kamion',
        craneFrom: '10:00',
        craneTo: '12:00',
      })
      .expect(400);
    const trip = await plan([request.id], {
      craneFrom: '07:00',
      craneTo: '10:00',
    });
    expect(trip).toMatchObject({ craneFrom: '07:00', craneTo: '10:00' });
  });

  it('loads only with the two photos; a supplier trip reserves and takes no depot stock', async () => {
    const { project, panel } = await setup();
    const supplier = await t.prisma.supplier.create({
      data: { name: `Furnitori T${Date.now()}` },
    });
    const asked = await t
      .as(engineer)
      .post(`/transporti/projects/${project.id}/kerkesat`, {
        lines: [{ productId: panel.id, pallets: 4, quantity: 1 }],
        fromWarehouseId: null,
        fromSupplierId: supplier.id,
        neededBy: addCalendarDays(today, 3),
      })
      .expect(201);
    expect(asked.body.request.fromSupplier).toMatchObject({ id: supplier.id });
    const catalog = await t
      .as(engineer)
      .get(`/transporti/projects/${project.id}/katalogu`)
      .expect(200);
    const row = catalog.body.products.find(
      (p: { id: number }) => p.id === panel.id,
    );
    expect(row.free).toBe(1000); // nothing reserved in the depot

    const trip = await plan([asked.body.request.id]);
    await t.as(receiver).post(`/transporti/${trip.id}/gati`).expect(200);
    const load = {
      checkedLineIds: trip.lines.map((l) => l.id),
      driverName: 'Driton',
      plate: '01-123-AB',
      signature: SIG,
    };
    const blocked = await t
      .as(besi)
      .post(`/transporti/${trip.id}/ngarko`, load)
      .expect(400);
    expect(blocked.body.message).toMatch(/fotot/);
    await snap(t, besi, trip.id, ['NGARKESA']);
    await t.as(besi).post(`/transporti/${trip.id}/ngarko`, load).expect(400);
    await snap(t, besi, trip.id, ['RRIPAT']);
    const loaded = await t
      .as(besi)
      .post(`/transporti/${trip.id}/ngarko`, load)
      .expect(200);
    expect(loaded.body.fromSupplier).toMatchObject({ id: supplier.id });
    expect(await t.fixtures.stockOf(panel.id)).toBe(1000);
  });

  it('a route price wins; the cost splits by kind and forecasts the open requests', async () => {
    const { project, panel } = await setup();
    const carrierZ = await t.prisma.supplier.create({
      data: {
        name: `Transportuesi Z ${Date.now()}`,
        supplierType: FinanceSupplierType.TRANSPORT,
      },
    });
    const vehicle = await t
      .as(besi)
      .post('/transporti/automjetet', {
        name: `Rimorkio R${Date.now()}`,
        carrier: null,
        size: 'TRAILER',
        maxKg: 24_000,
        palletPlaces: 20,
        hasCrane: false,
        priceCents: 30_000,
        ratePerKmCents: null,
        carrierSupplierId: carrierZ.id,
        note: null,
        active: true,
        routePrices: [{ projectId: project.id, priceCents: 22_000 }],
      })
      .expect(201);
    const list = await t.as(besi).get('/transporti/automjetet').expect(200);
    const row = list.body.find((v: { id: number }) => v.id === vehicle.body.id);
    expect(row.routePrices).toEqual([
      expect.objectContaining({ projectId: project.id, priceCents: 22_000 }),
    ]);
    const viewer = await t
      .as(engineer)
      .get('/transporti/automjetet')
      .expect(200);
    expect(
      viewer.body.find((v: { id: number }) => v.id === vehicle.body.id)
        ?.routePrices ?? [],
    ).toEqual([]);

    const first = await ask(project.id, panel.id, 4);
    const trip = await t
      .as(besi)
      .post('/transporti/planifiko', {
        requestIds: [first.id],
        day: tomorrow,
        windowFrom: '07:00',
        windowTo: '09:00',
        vehicleId: vehicle.body.id,
      })
      .expect(201);
    expect(trip.body.priceCents).toBe(22_000);

    const open = await ask(project.id, panel.id, 2);
    await t.prisma.terreniTable.create({
      data: {
        projectId: project.id,
        block: 'A',
        nr: 1,
        label: 'A1',
        panelsMounted: 36,
      },
    });
    const tab = await t
      .as(besi)
      .get(`/transporti/projects/${project.id}`)
      .expect(200);
    expect(tab.body.mountedPanels).toBe(36);
    expect(tab.body.cost.byVehicle[0]).toMatchObject({
      name: 'Rimorkio',
      cents: 22_000,
    });
    expect(tab.body.cost.forecast.requests).toEqual([
      expect.objectContaining({ number: expect.any(String) }),
    ]);
    // The same site: the open request may ride on the planned truck.
    const forPlan = await t
      .as(besi)
      .get(`/transporti/kerkesat/${open.id}`)
      .expect(200);
    const same = forPlan.body.sharedTrips.find(
      (x: { id: number }) => x.id === trip.body.id,
    );
    expect(same).toMatchObject({ sameSite: true });
  });

  it('a field reporter asks for a return with a photo; the photo rides to the trip', async () => {
    const reporter = (await t.fixtures.user(StockRole.VIEWER)).id;
    await t.prisma.user.update({
      where: { id: reporter },
      data: { kind: UserKind.FIELD_WORKER, phone: `+3834422${reporter}` },
    });
    const own = await setup(reporter);
    const other = await setup();
    await t.prisma.terreniMember.create({
      data: { projectId: own.project.id, userId: reporter, role: 'RAPORTUES' },
    });
    const depot = await t.prisma.warehouse.create({
      data: { name: `Depo K${Date.now()}` },
    });
    await t
      .as(reporter)
      .get(`/transporti/projects/${own.project.id}/katalogu`)
      .expect(200);
    await t
      .as(reporter)
      .get(`/transporti/projects/${other.project.id}/katalogu`)
      .expect(403);
    await t
      .as(reporter)
      .post(`/transporti/projects/${other.project.id}/kthim`, {
        lines: [],
        emptyPallets: 2,
        toWarehouseId: depot.id,
      })
      .expect(403);
    const back = await t
      .as(reporter)
      .post(`/transporti/projects/${own.project.id}/kthim`, {
        lines: [],
        emptyPallets: 3,
        toWarehouseId: depot.id,
      })
      .expect(201);
    await t
      .as(reporter)
      .upload(`/transporti/kerkesat/${back.body.id}/foto`, 'photo', {
        buffer: PNG,
        name: 'kthim.png',
      })
      .expect(201);
    const trip = await plan([back.body.id]);
    expect(
      await t.prisma.transportPhoto.count({ where: { transportId: trip.id } }),
    ).toBe(1);
  });

  it('Stoku sees the five places; Doganor finds the trip of its release', async () => {
    const { project, panel } = await setup();
    const trip = await plan([(await ask(project.id, panel.id)).id]);
    await loadIt(trip);
    const places = await t
      .as(besi)
      .get(`/transporti/vendet/${panel.id}`)
      .expect(200);
    expect(places.body).toMatchObject({
      depot: { quantity: 1000 - 72 },
      onRoad: { quantity: 72 },
      customs: { quantity: 0 },
    });
    expect(places.body.onRoad.trips[0]).toMatchObject({ id: trip.id });

    const unknown = await t
      .as(besi)
      .get('/transporti/dogana/ZHD-NUK-KA')
      .expect(200);
    expect(unknown.body).toEqual({ release: null, request: null, trip: null });
    const release = await t.prisma.customsRelease.create({
      data: {
        number: `ZHD-L${Date.now()}`,
        productId: panel.id,
        quantity: 36,
        destination: 'SITE',
        projectId: project.id,
        requestedById: besi,
        currentStep: 5,
      },
    });
    const request = await t
      .as(engineer)
      .post(`/transporti/projects/${project.id}/kerkesat`, {
        kind: 'DIREKT_NGA_DOGANA',
        customsReleaseId: release.id,
        lines: [],
        fromWarehouseId: null,
        neededBy: addCalendarDays(today, 3),
      })
      .expect(201);
    const customsTrip = await plan([request.body.request.id]);
    const link = await t
      .as(besi)
      .get(`/transporti/dogana/${release.number}`)
      .expect(200);
    expect(link.body.trip).toMatchObject({ id: customsTrip.id });
  });
});
