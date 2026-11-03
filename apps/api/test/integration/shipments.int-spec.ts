import { ShipmentStatus, StockRole } from '@prisma/client';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

describe('Shipments (real database)', () => {
  let t: TestApp;
  let admin: number;
  let viewer: number;

  beforeAll(async () => {
    t = await startTestApp();
    admin = (await t.fixtures.user(StockRole.ADMIN)).id;
    viewer = (await t.fixtures.user(StockRole.VIEWER)).id;
  });
  afterAll(() => t.app.close());

  const today = new Date().toISOString().slice(0, 10);

  async function shipment(lines: { productId: number; quantity: number }[]) {
    const res = await t
      .as(admin)
      .post('/stock/shipments', { name: 'Container', expectedAt: today, lines })
      .expect(201);
    return res.body.id as number;
  }

  it('receives into the depot and sends a part straight on to a site', async () => {
    const panels = await t.fixtures.product(10);
    const cables = await t.fixtures.product(0);
    const project = await t.fixtures.project();
    const id = await shipment([
      { productId: panels.id, quantity: 100 },
      { productId: cables.id, quantity: 50 },
    ]);

    await t
      .as(admin)
      .post(`/stock/shipments/${id}/receive`, {
        toSites: [
          {
            projectId: project.id,
            lines: [{ productId: panels.id, quantity: 30 }],
          },
        ],
      })
      .expect(200);

    // Only what stays in the depot enters stock.
    expect(await t.fixtures.stockOf(panels.id)).toBe(10 + 70);
    expect(await t.fixtures.stockOf(cables.id)).toBe(50);

    // The site's part is its own shipment, on its way to the project.
    const parts = await t.prisma.shipment.findMany({
      where: { splitFromId: id },
      include: { lines: true },
    });
    expect(parts).toHaveLength(1);
    expect(parts[0]).toMatchObject({
      projectId: project.id,
      status: ShipmentStatus.IN_TRANSIT,
    });
    expect(parts[0].lines).toEqual([
      expect.objectContaining({ productId: panels.id, quantity: 30 }),
    ]);
  });

  it('refuses to send on more than arrived, and changes nothing', async () => {
    const panels = await t.fixtures.product(5);
    const project = await t.fixtures.project();
    const id = await shipment([{ productId: panels.id, quantity: 100 }]);

    await t
      .as(admin)
      .post(`/stock/shipments/${id}/receive`, {
        toSites: [
          {
            projectId: project.id,
            lines: [{ productId: panels.id, quantity: 120 }],
          },
        ],
      })
      .expect(400);

    expect(await t.fixtures.stockOf(panels.id)).toBe(5);
    const row = await t.prisma.shipment.findUniqueOrThrow({ where: { id } });
    expect(row.status).toBe(ShipmentStatus.IN_TRANSIT);
  });

  it('adds the goods once when "arrived" is pressed twice at the same time', async () => {
    const panels = await t.fixtures.product(0);
    const id = await shipment([{ productId: panels.id, quantity: 40 }]);

    const results = await Promise.all([
      t.as(admin).post(`/stock/shipments/${id}/receive`),
      t.as(admin).post(`/stock/shipments/${id}/receive`),
    ]);

    const codes = results.map((r) => r.status).sort();
    expect(codes[0]).toBe(200);
    expect(codes[1]).toBeGreaterThanOrEqual(400);
    expect(await t.fixtures.stockOf(panels.id)).toBe(40);
  });

  it("lets only the project's manager confirm a site delivery", async () => {
    const manager = await t.fixtures.employee();
    const managerUser = await t.fixtures.user(StockRole.REQUESTER, manager.id);
    const otherUser = await t.fixtures.user(StockRole.REQUESTER);
    const project = await t.fixtures.project(manager.id);
    const panels = await t.fixtures.product(7);

    const res = await t
      .as(admin)
      .post('/stock/shipments', {
        name: 'Straight to site',
        expectedAt: today,
        projectId: project.id,
        lines: [{ productId: panels.id, quantity: 12 }],
      })
      .expect(201);
    const id = res.body.id as number;

    await t.as(otherUser.id).post(`/stock/shipments/${id}/deliver`).expect(403);
    await t
      .as(managerUser.id)
      .post(`/stock/shipments/${id}/deliver`)
      .expect(200);

    // Goods for a site never enter the depot.
    expect(await t.fixtures.stockOf(panels.id)).toBe(7);
  });

  it('keeps shipments to the owners: a viewer cannot create one', async () => {
    const panels = await t.fixtures.product();
    await t
      .as(viewer)
      .post('/stock/shipments', {
        name: 'Not allowed',
        expectedAt: today,
        lines: [{ productId: panels.id, quantity: 1 }],
      })
      .expect(403);
  });

  it('rejects a request that breaks the DTO rules', async () => {
    const res = await t
      .as(admin)
      .post('/stock/shipments', { name: '', expectedAt: 'tomorrow', lines: [] })
      .expect(400);
    expect(res.body.message).toEqual(expect.any(Array));
  });
});
