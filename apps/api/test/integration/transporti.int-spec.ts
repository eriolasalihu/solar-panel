import { FinanceSupplierType, StockRole, TerreniRole } from '@prisma/client';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

/** A signature drawn on the phone (any PNG data URL). */
const SIG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

// A PNG by its first bytes (the storage checks the content, not the name).
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64, 1),
]);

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

const day = (offset: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

// Transporti step 1 (docs/transporti): one trip from the request to the
// receipt, with the stock moving by itself, and the rules that stop it.
describe('Transporti · step 1 (real database)', () => {
  let t: TestApp;
  let besi: number;
  let engineer: number;
  let receiver: number;
  let viewer: number;
  const before = process.env.TRANSPORTI_V1;

  beforeAll(async () => {
    process.env.TRANSPORTI_V1 = 'true';
    t = await startTestApp();
    besi = (await t.fixtures.user(StockRole.MANAGER)).id;
    engineer = (await t.fixtures.user(StockRole.VIEWER)).id;
    await t.prisma.user.update({
      where: { id: engineer },
      data: { terreniRole: TerreniRole.INXHINIER_ASISTENT },
    });
    receiver = (await t.fixtures.user(StockRole.VIEWER)).id;
    viewer = (await t.fixtures.user(StockRole.VIEWER)).id;
  });
  afterAll(async () => {
    process.env.TRANSPORTI_V1 = before;
    await t.app.close();
  });

  /** A project with 360 panels on its list, a site profile and 400 in the depot. */
  async function setup(stock = 400) {
    const project = await t.fixtures.project();
    const panel = await t.fixtures.product(stock);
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
        quantity: 360,
        unitPrice: 150,
      },
    });
    return { project, panel };
  }

  async function site(projectId: number) {
    await t
      .as(engineer)
      .put(`/transporti/projects/${projectId}/objekti`, {
        truckAccess: 'TRAILER',
        unloading: 'VINC',
        palletPlace: 'Para halles, në beton',
        receiverId: receiver,
        receivingHours: '07:00–15:00',
        maxPalletsOnSite: 12,
      })
      .expect(200);
  }

  const free = async (productId: number) => {
    const res = await t
      .as(besi)
      .get(`/stock/products/${productId}`)
      .expect(200);
    return (res.body as { free: number }).free;
  };

  it('is closed while the flag is off, except /me', async () => {
    process.env.TRANSPORTI_V1 = 'false';
    try {
      const me = await t.as(besi).get('/transporti/me').expect(200);
      expect(me.body.enabled).toBe(false);
      await t.as(besi).get('/transporti/sot').expect(404);
    } finally {
      process.env.TRANSPORTI_V1 = 'true';
    }
  });

  it('takes one trip from the request to the receipt, moving the stock', async () => {
    const { project, panel } = await setup();
    await site(project.id);

    // 1 · Ask: 10 pallets = 360 panels, reserved for the project.
    const asked = await t
      .as(engineer)
      .post(`/transporti/projects/${project.id}/kerkesat`, {
        lines: [{ productId: panel.id, pallets: 10, quantity: 1 }],
        neededBy: day(3),
      })
      .expect(201);
    const request = asked.body.request;
    expect(request.number).toMatch(/^KR-\d{4}-\d{3}$/);
    expect(request.lines[0].quantity).toBe(360);
    expect(request.load).toMatchObject({ pallets: 10, kg: 11_700 });
    expect(await t.fixtures.stockOf(panel.id)).toBe(400);
    expect(await free(panel.id)).toBe(40);

    // 2 · Plan: Besi only.
    const plan = {
      requestIds: [request.id],
      day: day(1),
      windowFrom: '07:00',
      windowTo: '09:00',
      vehicle: 'Transportuesi A · rimorkio',
    };
    await t.as(engineer).post('/transporti/planifiko', plan).expect(403);
    const planned = await t
      .as(besi)
      .post('/transporti/planifiko', plan)
      .expect(201);
    const trip = planned.body;
    expect(trip.number).toMatch(/^TR-/);
    expect(trip.deliveryNote).toMatch(/^FD-/);
    expect(trip.status).toBe('PLANIFIKUAR');
    expect(trip.proposal).toMatchObject({ kind: 'TRAILER', count: 1 });

    // 4 · No loading before the site says it is ready (rule 3).
    const load = {
      checkedLineIds: trip.lines.map((l: { id: number }) => l.id),
      driverName: 'Driton',
      plate: '01-123-ab',
      signature: SIG,
    };
    await t.as(besi).post(`/transporti/${trip.id}/ngarko`, load).expect(400);

    // 3 · The day before: the receiver taps "Gati për pranim".
    await t.as(viewer).post(`/transporti/${trip.id}/gati`).expect(403);
    await t.as(receiver).post(`/transporti/${trip.id}/gati`).expect(200);
    await snap(t, besi, trip.id);

    // Every line must be ticked.
    await t
      .as(besi)
      .post(`/transporti/${trip.id}/ngarko`, { ...load, checkedLineIds: [] })
      .expect(400);
    const loaded = await t
      .as(besi)
      .post(`/transporti/${trip.id}/ngarko`, load)
      .expect(200);
    expect(loaded.body.status).toBe('NE_RRUGE');
    expect(loaded.body.plate).toBe('01-123-AB');
    // Out of the depot; the reservation went with it.
    expect(await t.fixtures.stockOf(panel.id)).toBe(40);
    expect(await free(panel.id)).toBe(40);
    const movement = await t.prisma.stockMovement.findFirstOrThrow({
      where: { productId: panel.id, transportId: trip.id },
    });
    expect(movement).toMatchObject({ type: 'OUT', quantity: -360 });

    const sot = await t.as(receiver).get('/transporti/sot').expect(200);
    expect(sot.body.receive.map((c: { id: number }) => c.id)).toContain(
      trip.id,
    );

    // 5 · Receive: one pallet broken (36), signed with a remark.
    const lineId = trip.lines[0].id;
    await t
      .as(receiver)
      .post(`/transporti/${trip.id}/prano`, {
        lines: [{ lineId, received: 360, damaged: 36 }],
        signature: SIG,
      })
      .expect(400); // the remark is missing
    // §6: no damage without a photo of it.
    await t
      .as(receiver)
      .post(`/transporti/${trip.id}/prano`, {
        lines: [{ lineId, received: 360, damaged: 36 }],
        note: 'Një paletë me xhama të thyer.',
        signature: SIG,
      })
      .expect(400);
    await snap(t, receiver, trip.id, ['PALETA', 'PANELET']);
    const received = await t
      .as(receiver)
      .post(`/transporti/${trip.id}/prano`, {
        lines: [{ lineId, received: 360, damaged: 36 }],
        note: 'Një paletë me xhama të thyer, foto te fletëdërgesa.',
        signature: SIG,
      })
      .expect(200);
    expect(received.body).toMatchObject({
      status: 'DOREZUAR',
      receipt: 'ME_VEREJTJE',
    });
    // The damage waits for the stock's decision; depot stock unchanged.
    const damage = await t.prisma.damageReport.findFirstOrThrow({
      where: { productId: panel.id, projectId: project.id },
    });
    expect(damage).toMatchObject({
      quantity: 36,
      location: 'TRANSPORT',
      status: 'REPORTED',
    });
    expect(await t.fixtures.stockOf(panel.id)).toBe(40);

    // The project's tab: 324 usable on site, 36 broken still to send.
    const tab = await t
      .as(viewer)
      .get(`/transporti/projects/${project.id}`)
      .expect(200);
    const row = tab.body.material.find(
      (m: { product: { id: number } }) => m.product.id === panel.id,
    );
    expect(row).toMatchObject({
      needed: 360,
      onSite: 360,
      damaged: 36,
      onRoad: 0,
      asked: 0,
      toSend: 36,
      state: 'PROBLEM',
    });
    expect(tab.body.problems).toHaveLength(1);
    expect(tab.body.numbers.panels).toMatchObject({
      needed: 360,
      onSite: 324,
      pallets: 9,
      palletsNeeded: 10,
    });
    // A carrier was named: no carrier claim here (vehicle typed, carrier
    // empty), but the problem is opened in the project.
    expect(tab.body.problems[0].issue).toMatchObject({ status: 'OPEN' });
    // A viewer sees no prices.
    expect(tab.body.cost).toBeNull();
  });

  it('never reserves more than is free', async () => {
    const { project, panel } = await setup(100);
    await site(project.id);
    const res = await t
      .as(engineer)
      .post(`/transporti/projects/${project.id}/kerkesat`, {
        lines: [{ productId: panel.id, pallets: 3, quantity: 1 }],
        neededBy: day(2),
      })
      .expect(409);
    expect(res.body.message).toMatch(/të lira vetëm 100/);
    expect(await free(panel.id)).toBe(100);
  });

  it('refuses a request before the site profile exists', async () => {
    const { project, panel } = await setup();
    await t
      .as(engineer)
      .post(`/transporti/projects/${project.id}/kerkesat`, {
        lines: [{ productId: panel.id, quantity: 36 }],
        neededBy: day(2),
        receiverId: receiver,
      })
      .expect(400);
    await t
      .as(viewer)
      .put(`/transporti/projects/${project.id}/objekti`, {
        truckAccess: 'KAMION',
        unloading: 'PIRUN',
        palletPlace: 'Te porta',
        receiverId: receiver,
        receivingHours: '08–16',
      })
      .expect(403);
  });

  it('frees the stock when a request is cancelled, and a cancelled trip sends it back to wait', async () => {
    const { project, panel } = await setup();
    await site(project.id);
    const ask = () =>
      t
        .as(engineer)
        .post(`/transporti/projects/${project.id}/kerkesat`, {
          lines: [{ productId: panel.id, pallets: 2, quantity: 1 }],
          neededBy: day(4),
        })
        .expect(201)
        .then((r) => r.body.request as { id: number });

    const first = await ask();
    expect(await free(panel.id)).toBe(328);
    await t
      .as(viewer)
      .post(`/transporti/kerkesat/${first.id}/anulo`, { reason: 'Gabim' })
      .expect(403);
    await t
      .as(engineer)
      .post(`/transporti/kerkesat/${first.id}/anulo`, { reason: 'U shty faza' })
      .expect(200);
    expect(await free(panel.id)).toBe(400);

    const second = await ask();
    const trip = (
      await t
        .as(besi)
        .post('/transporti/planifiko', {
          requestIds: [second.id],
          day: day(1),
          windowFrom: '10:00',
          windowTo: '12:00',
          vehicle: 'Furgoni i ACE-s',
        })
        .expect(201)
    ).body as { id: number };
    // A planned request is cancelled through its trip.
    await t
      .as(engineer)
      .post(`/transporti/kerkesat/${second.id}/anulo`, { reason: 'x x x' })
      .expect(400);
    await t
      .as(besi)
      .post(`/transporti/${trip.id}/anulo`, { reason: 'Kamioni u prish' })
      .expect(200);
    const tab = await t
      .as(engineer)
      .get(`/transporti/projects/${project.id}`)
      .expect(200);
    expect(tab.body.requests.map((r: { id: number }) => r.id)).toEqual([
      second.id,
    ]);
    // Still reserved while it waits for a new plan.
    expect(await free(panel.id)).toBe(328);
  });

  it('plans a request only once when two planners press at the same time', async () => {
    const { project, panel } = await setup();
    await site(project.id);
    const { body } = await t
      .as(engineer)
      .post(`/transporti/projects/${project.id}/kerkesat`, {
        lines: [{ productId: panel.id, pallets: 1, quantity: 1 }],
        neededBy: day(2),
      })
      .expect(201);
    const plan = {
      requestIds: [body.request.id],
      day: day(1),
      windowFrom: '07:00',
      windowTo: '08:00',
      vehicle: 'Furgoni',
    };
    const results = await Promise.all([
      t.as(besi).post('/transporti/planifiko', plan),
      t.as(besi).post('/transporti/planifiko', plan),
    ]);
    // The loser sees it planned (400) or loses the race at the update (409).
    const statuses = results.map((r) => r.status).sort();
    expect(statuses[0]).toBe(201);
    expect([400, 409]).toContain(statuses[1]);
    expect(
      await t.prisma.transport.count({
        where: { requests: { some: { id: body.request.id } } },
      }),
    ).toBe(1);
  });

  it('adds broken pieces to a request that still waits, reserving them', async () => {
    const { project, panel } = await setup();
    await site(project.id);
    const { body } = await t
      .as(engineer)
      .post(`/transporti/projects/${project.id}/kerkesat`, {
        lines: [{ productId: panel.id, pallets: 1, quantity: 1 }],
        neededBy: day(3),
      })
      .expect(201);
    const id = body.request.id as number;
    await t
      .as(viewer)
      .post(`/transporti/kerkesat/${id}/shto`, {
        productId: panel.id,
        quantity: 4,
      })
      .expect(403);
    await t
      .as(engineer)
      .post(`/transporti/kerkesat/${id}/shto`, {
        productId: panel.id,
        quantity: 4,
      })
      .expect(200);
    const plan = await t.as(besi).get(`/transporti/kerkesat/${id}`).expect(200);
    expect(plan.body.request.lines[0]).toMatchObject({
      quantity: 40,
      pallets: 2,
    });
    expect(plan.body.site).toMatchObject({
      palletPlace: 'Para halles, në beton',
    });
    expect(plan.body.project.id).toBe(project.id);
    expect(await free(panel.id)).toBe(360);
    // More than is free is refused.
    await t
      .as(engineer)
      .post(`/transporti/kerkesat/${id}/shto`, {
        productId: panel.id,
        quantity: 361,
      })
      .expect(409);
  });

  // ---------- Besi's board, vehicles, prices, claims (the Main and Plani boards) ----------

  it('plans from Besi’s vehicles, puts the price on the project and opens a claim for damage', async () => {
    const { project, panel } = await setup();
    await site(project.id);
    const vehicle = (body: object) =>
      t
        .as(besi)
        .post('/transporti/automjetet', body)
        .expect(201)
        .then((r) => r.body as { id: number });
    await t
      .as(engineer)
      .post('/transporti/automjetet', {
        name: 'Furgoni',
        size: 'FURGON',
        maxKg: 1200,
        palletPlaces: 2,
        hasCrane: false,
      })
      .expect(403);
    const van = await vehicle({
      name: 'Furgoni i ACE-s',
      size: 'FURGON',
      maxKg: 1200,
      palletPlaces: 2,
      hasCrane: false,
    });
    // §7: a carrier is a Furnitor of type transport; a typed name that is
    // not one is refused, one that is gets matched.
    await t
      .as(besi)
      .post('/transporti/automjetet', {
        name: 'pa furnitor',
        carrier: `Askush ${Date.now()}`,
        size: 'KAMION',
        maxKg: 1000,
        palletPlaces: 1,
        hasCrane: false,
      })
      .expect(400);
    const carrierA = `Transportuesi A ${Date.now()}`;
    await t.prisma.supplier.create({
      data: { name: carrierA, supplierType: FinanceSupplierType.TRANSPORT },
    });
    const trailer = await vehicle({
      name: 'rimorkio 13,6 m',
      carrier: carrierA,
      size: 'TRAILER',
      maxKg: 24_000,
      palletPlaces: 20,
      hasCrane: false,
      priceCents: 16_000,
    });
    const { body } = await t
      .as(engineer)
      .post(`/transporti/projects/${project.id}/kerkesat`, {
        lines: [{ productId: panel.id, pallets: 10, quantity: 1 }],
        neededBy: day(3),
      })
      .expect(201);
    const requestId = body.request.id as number;

    // The plan page ranks them: the van is too small, the trailer proposed.
    const plan = await t
      .as(besi)
      .get(`/transporti/kerkesat/${requestId}`)
      .expect(200);
    const fits = (
      plan.body.vehicles as { vehicle: { id: number }; fit: string }[]
    )
      .filter((v) => [van.id, trailer.id].includes(v.vehicle.id))
      .map((v) => [v.vehicle.id, v.fit]);
    expect(fits).toEqual([
      [van.id, 'NUK_MJAFTON'],
      [trailer.id, 'PROPOZIM'],
    ]);
    expect(plan.body.nextNumbers.trip).toMatch(/^TR-/);

    // Besi's board: the request waits, with the proposed vehicle; not for engineers.
    await t.as(engineer).get('/transporti/tabela').expect(403);
    const board = await t.as(besi).get('/transporti/tabela').expect(200);
    const row = board.body.unplanned.find(
      (r: { id: number }) => r.id === requestId,
    );
    expect(row).toMatchObject({ what: expect.stringContaining('360') });
    expect(board.body.days).toHaveLength(7);

    const trip = (
      await t
        .as(besi)
        .post('/transporti/planifiko', {
          requestIds: [requestId],
          day: day(1),
          loadAt: '07:00',
          windowFrom: '08:00',
          windowTo: '10:00',
          vehicleId: trailer.id,
        })
        .expect(201)
    ).body;
    expect(trip).toMatchObject({
      vehicle: 'rimorkio 13,6 m',
      carrier: carrierA,
      priceCents: 16_000,
      loadAt: '07:00',
    });

    // Agoni sees quantities, not prices.
    const asEngineer = await t
      .as(engineer)
      .get(`/transporti/projects/${project.id}`)
      .expect(200);
    expect(asEngineer.body.trips[0].priceCents).toBeNull();
    expect(asEngineer.body.cost).toBeNull();

    await t.as(receiver).post(`/transporti/${trip.id}/gati`).expect(200);
    await snap(t, besi, trip.id);
    // A drawn signature is required.
    await t
      .as(besi)
      .post(`/transporti/${trip.id}/ngarko`, {
        checkedLineIds: trip.lines.map((l: { id: number }) => l.id),
        driverName: 'Driton',
        plate: '01-123-AB',
        signature: 'Driton',
      })
      .expect(400);
    await t
      .as(besi)
      .post(`/transporti/${trip.id}/ngarko`, {
        checkedLineIds: trip.lines.map((l: { id: number }) => l.id),
        driverName: 'Driton',
        plate: '01-123-AB',
        signature: SIG,
      })
      .expect(200);
    await snap(t, receiver, trip.id, ['PALETA', 'PANELET']);
    const received = await t
      .as(receiver)
      .post(`/transporti/${trip.id}/prano`, {
        lines: [{ lineId: trip.lines[0].id, received: 360, damaged: 4 }],
        note: 'Një paletë me kënd të shtypur, 4 panele të thyera.',
        signature: SIG,
      })
      .expect(200);
    // A carrier's truck: the claim is prepared, the problem opened.
    expect(received.body.claim).toMatchObject({ status: 'HAPUR' });
    expect(received.body.issue).toMatchObject({ status: 'OPEN' });
    expect(received.body.receiverSignatureImage).toBe(SIG);

    // Closing: an extra needs its reason.
    await t
      .as(besi)
      .post(`/transporti/${trip.id}/mbyll`, {
        priceCents: 16_000,
        extraCents: 4_000,
      })
      .expect(400);
    const closed = await t
      .as(besi)
      .post(`/transporti/${trip.id}/mbyll`, {
        priceCents: 16_000,
        extraCents: 4_000,
        extraReason: 'Pritje 2 orë te objekti',
      })
      .expect(200);
    expect(closed.body.status).toBe('MBYLLUR');
    const asBesi = await t
      .as(besi)
      .get(`/transporti/projects/${project.id}`)
      .expect(200);
    expect(asBesi.body.cost).toMatchObject({
      spentCents: 20_000,
      trips: 1,
      extras: [{ cents: 4_000, reason: 'Pritje 2 orë te objekti' }],
    });
    expect(asBesi.body.problems[0].claim).toMatchObject({ status: 'HAPUR' });

    const settled = await t
      .as(besi)
      .post(`/transporti/${trip.id}/ankesa/mbyll`, {
        resolution: 'Transportuesi i pagoi 4 panelet.',
      })
      .expect(200);
    expect(settled.body.claim).toMatchObject({ status: 'MBYLLUR' });
  });

  // ---------- Kthe material (rule 6: it rides on a truck that is there anyway) ----------

  it('brings a return back on the same truck and counts it into the depot', async () => {
    const { project, panel } = await setup();
    await site(project.id);
    const depot = await t.prisma.warehouse.create({
      data: { name: `Depo kthimi ${Date.now()}` },
    });
    const delivery = (
      await t
        .as(engineer)
        .post(`/transporti/projects/${project.id}/kerkesat`, {
          lines: [{ productId: panel.id, pallets: 2, quantity: 1 }],
          neededBy: day(3),
        })
        .expect(201)
    ).body.request as { id: number; number: string };
    await t
      .as(viewer)
      .post(`/transporti/projects/${project.id}/kthim`, {
        lines: [{ productId: panel.id, quantity: 10, condition: 'MIRE' }],
        toWarehouseId: depot.id,
      })
      .expect(403);
    const back = (
      await t
        .as(engineer)
        .post(`/transporti/projects/${project.id}/kthim`, {
          lines: [
            { productId: panel.id, quantity: 10, condition: 'MIRE' },
            { productId: panel.id, quantity: 4, condition: 'DEMTUAR' },
          ],
          emptyPallets: 6,
          toWarehouseId: depot.id,
        })
        .expect(201)
    ).body as { id: number; kind: string; neededBy: string | null };
    expect(back).toMatchObject({ kind: 'KTHIM', neededBy: null });
    // A return reserves nothing.
    expect(await free(panel.id)).toBe(328);

    const board = await t.as(besi).get('/transporti/tabela').expect(200);
    const row = board.body.unplanned.find(
      (r: { id: number }) => r.id === back.id,
    );
    expect(row).toMatchObject({
      chip: `Bashkoje me ${delivery.number}`,
      joinWith: { kind: 'REQUEST', id: delivery.id },
      what: expect.stringContaining('6 paleta bosh'),
    });

    // Kind 5: a return goes with its photo; without it, no plan.
    const planBoth = () =>
      t.as(besi).post('/transporti/planifiko', {
        requestIds: [delivery.id, back.id],
        day: day(1),
        windowFrom: '08:00',
        windowTo: '10:00',
        vehicle: 'Kamion',
      });
    expect((await planBoth().expect(400)).body.message).toContain('foto');
    await t
      .as(engineer)
      .upload(`/transporti/kerkesat/${back.id}/foto`, 'photo', {
        buffer: PNG,
        name: 'kthim.png',
      })
      .expect(201);
    const trip = (await planBoth().expect(201)).body;
    expect(trip.kind).toBe('DOREZIM_NE_OBJEKT');
    expect(trip.lines).toHaveLength(1);
    expect(trip.returnLines).toHaveLength(2);
    expect(trip.emptyPallets).toBe(6);

    await t.as(receiver).post(`/transporti/${trip.id}/gati`).expect(200);
    await snap(t, besi, trip.id);
    // The photos of the load (the loader's).
    await t
      .as(viewer)
      .upload(
        `/transporti/${trip.id}/foto`,
        'photo',
        { buffer: PNG, name: 'a.png' },
        { kind: 'NGARKESA' },
      )
      .expect(403);
    const photo = await t
      .as(besi)
      .upload(
        `/transporti/${trip.id}/foto`,
        'photo',
        { buffer: PNG, name: 'a.png' },
        { kind: 'NGARKESA' },
      )
      .expect(201);
    expect(photo.body.label).toBe('Ngarkesa nga prapa');
    await t.as(besi).public(photo.body.url).expect(200);
    await t
      .as(besi)
      .public(photo.body.url.replace(/sig=[0-9a-f]+/, `sig=${'0'.repeat(64)}`))
      .expect(403);

    await t
      .as(besi)
      .post(`/transporti/${trip.id}/ngarko`, {
        checkedLineIds: trip.lines.map((l: { id: number }) => l.id),
        driverName: 'Driton',
        plate: '01-123-AB',
        signature: SIG,
      })
      .expect(200);
    expect(await t.fixtures.stockOf(panel.id)).toBe(328);

    const [good, broken] = trip.returnLines as { id: number }[];
    const received = await t
      .as(receiver)
      .post(`/transporti/${trip.id}/prano`, {
        lines: [{ lineId: trip.lines[0].id, received: 72, damaged: 0 }],
        handedOver: [
          { lineId: good!.id, quantity: 10 },
          { lineId: broken!.id, quantity: 4 },
        ],
        signature: SIG,
      })
      .expect(200);
    expect(received.body.returnWaiting).toBe(true);
    expect(received.body.can.receiveReturn).toBe(false); // the receiver is not the depot

    await t
      .as(receiver)
      .post(`/transporti/${trip.id}/kthimi`, {
        lines: [{ lineId: good!.id, quantity: 10 }],
      })
      .expect(403);
    const counted = await t
      .as(besi)
      .post(`/transporti/${trip.id}/kthimi`, {
        lines: [
          { lineId: good!.id, quantity: 10 },
          { lineId: broken!.id, quantity: 4 },
        ],
      })
      .expect(200);
    expect(counted.body.returnWaiting).toBe(false);
    // Back in: 14 more in the depot, the 4 broken ones held as «Dëmtuar».
    expect(await t.fixtures.stockOf(panel.id)).toBe(342);
    expect(await free(panel.id)).toBe(338);
    const damage = await t.prisma.damageReport.findFirstOrThrow({
      where: { productId: panel.id, location: 'WAREHOUSE' },
    });
    expect(damage).toMatchObject({ quantity: 4, status: 'REPORTED' });

    const tab = await t
      .as(engineer)
      .get(`/transporti/projects/${project.id}`)
      .expect(200);
    const material = tab.body.material.find(
      (m: { product: { id: number } }) => m.product.id === panel.id,
    );
    expect(material).toMatchObject({ onSite: 58, damaged: 0 });
  });

  // ---------- Direkt nga dogana (rule 6, and «Pret zhdoganimin») ----------

  it('carries a customs release straight to the site, loading only after clearance', async () => {
    const { project, panel } = await setup(0);
    await site(project.id);
    const release = await t.prisma.customsRelease.create({
      data: {
        number: `ZHD-T${Date.now()}`,
        productId: panel.id,
        quantity: 72,
        destination: 'SITE',
        projectId: project.id,
        requestedById: besi,
        currentStep: 4,
      },
    });
    const ask = () =>
      t.as(engineer).post(`/transporti/projects/${project.id}/kerkesat`, {
        kind: 'DIREKT_NGA_DOGANA',
        customsReleaseId: release.id,
        neededBy: day(3),
      });
    const asked = await ask().expect(201);
    // Nothing in the depot, nothing reserved: the goods are at customs.
    expect(asked.body.request).toMatchObject({
      kind: 'DIREKT_NGA_DOGANA',
      customsRelease: { id: release.id, cleared: false },
    });
    expect(asked.body.request.lines[0].quantity).toBe(72);
    await ask().expect(409);

    const trip = (
      await t
        .as(besi)
        .post('/transporti/planifiko', {
          requestIds: [asked.body.request.id],
          day: day(1),
          windowFrom: '08:00',
          windowTo: '10:00',
          vehicle: 'Rimorkio',
        })
        .expect(201)
    ).body;
    expect(trip).toMatchObject({
      kind: 'DIREKT_NGA_DOGANA',
      waitsCustoms: true,
    });
    await t.as(receiver).post(`/transporti/${trip.id}/gati`).expect(200);
    await snap(t, besi, trip.id);
    const load = {
      checkedLineIds: trip.lines.map((l: { id: number }) => l.id),
      driverName: 'Driton',
      plate: '01-123-AB',
      signature: SIG,
    };
    const blocked = await t
      .as(besi)
      .post(`/transporti/${trip.id}/ngarko`, load)
      .expect(400);
    expect(blocked.body.message).toMatch(/zhdoganimin/);

    await t.prisma.customsRelease.update({
      where: { id: release.id },
      data: { currentStep: 5 },
    });
    const loaded = await t
      .as(besi)
      .post(`/transporti/${trip.id}/ngarko`, load)
      .expect(200);
    expect(loaded.body.status).toBe('NE_RRUGE');
    // Not from the depot: no stock movement.
    expect(
      await t.prisma.stockMovement.count({ where: { transportId: trip.id } }),
    ).toBe(0);
    expect(await t.fixtures.stockOf(panel.id)).toBe(0);
    // Stoku → Doganor: loaded is step 5 done, the release waits for receipt.
    expect(
      await t.prisma.customsRelease.findUniqueOrThrow({
        where: { id: release.id },
        select: { status: true, currentStep: true },
      }),
    ).toEqual({ status: 'ACTIVE', currentStep: 6 });
    // The five places count the truck once, not also as "released".
    const onTheWay = await t
      .as(besi)
      .get(`/transporti/vendet/${panel.id}`)
      .expect(200);
    expect(onTheWay.body.onRoad.quantity).toBe(72);
    expect(onTheWay.body.customs.released).toBe(0);

    // Received with 2 missing: the release is completed with 70.
    await t
      .as(receiver)
      .post(`/transporti/${trip.id}/prano`, {
        lines: [{ lineId: trip.lines[0].id, received: 70, damaged: 0 }],
        note: 'Mungojnë 2 panele.',
        signature: SIG,
      })
      .expect(200);
    const closed = await t.prisma.customsRelease.findUniqueOrThrow({
      where: { id: release.id },
      select: {
        status: true,
        receivedQuantity: true,
        closedAt: true,
        steps: { select: { step: true }, orderBy: { step: 'asc' } },
      },
    });
    expect(closed).toMatchObject({
      status: 'COMPLETED',
      receivedQuantity: 70,
      steps: [{ step: 5 }, { step: 6 }],
    });
    expect(closed.closedAt).not.toBeNull();
    // The 2 missing stay «Në rrugë» until Besi settles them.
    const after = await t
      .as(besi)
      .get(`/transporti/vendet/${panel.id}`)
      .expect(200);
    expect(after.body.onRoad.trips).toEqual([
      expect.objectContaining({ id: trip.id, quantity: 2, missing: 2 }),
    ]);
  });
});
