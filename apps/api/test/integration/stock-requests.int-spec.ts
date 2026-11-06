import { StockRole } from '@prisma/client';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

describe('Stock requests (real database)', () => {
  let t: TestApp;
  let manager: number;
  let requester: number;

  beforeAll(async () => {
    t = await startTestApp();
    manager = (await t.fixtures.user(StockRole.MANAGER)).id;
    requester = (await t.fixtures.user(StockRole.REQUESTER)).id;
  });
  afterAll(() => t.app.close());

  async function request(productId: number, quantity: number) {
    const res = await t
      .as(requester)
      .post('/stock/requests', { productId, quantity })
      .expect(201);
    return res.body.id as number;
  }

  it('never reserves more than is free, even when approved at the same time', async () => {
    const panels = await t.fixtures.product(10);
    const first = await request(panels.id, 7);
    const second = await request(panels.id, 7);

    const results = await Promise.all([
      t.as(manager).post(`/stock/requests/${first}/approve`),
      t.as(manager).post(`/stock/requests/${second}/approve`),
    ]);

    // One fits (7 of 10), the other would need 14: refused with 409.
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it('takes the material out of stock when it is issued', async () => {
    const panels = await t.fixtures.product(10);
    const id = await request(panels.id, 4);
    await t.as(manager).post(`/stock/requests/${id}/approve`).expect(200);
    await t.as(manager).post(`/stock/requests/${id}/issue`).expect(200);

    expect(await t.fixtures.stockOf(panels.id)).toBe(6);
  });

  it('lists stock added as doganor under the customs stock only', async () => {
    const panels = await t.fixtures.product(10);
    await t
      .as(manager)
      .post('/stock/movements/in', {
        productId: panels.id,
        quantity: 5,
        customs: true,
      })
      .expect(201);
    await t
      .as(manager)
      .post('/stock/movements/in', { productId: panels.id, quantity: 2 })
      .expect(201);

    const res = await t.as(manager).get('/stock/customs').expect(200);
    const row = (
      res.body as { product: { id: number }; quantity: number }[]
    ).find((r) => r.product.id === panels.id);
    expect(row?.quantity).toBe(5);
  });

  it('keeps several suppliers per product, the main one first', async () => {
    const panels = await t.fixtures.product(0);
    const other = await t.prisma.supplier.create({
      data: { name: `Other ${panels.id}` },
    });
    const url = `/stock/products/${panels.id}/suppliers`;
    type Line = { supplier: { id: number }; main: boolean };

    const res = await t
      .as(manager)
      .put(url, {
        mainSupplierId: other.id,
        supplierIds: [panels.supplierId, other.id],
      })
      .expect(200);
    const lines = res.body.suppliers as Line[];
    expect(lines.map((l) => l.supplier.id)).toEqual([
      other.id,
      panels.supplierId,
    ]);
    expect(lines[0]?.main).toBe(true);
    expect(res.body.supplier.id).toBe(other.id);

    // The main one must be in the list; one taken off the list is gone.
    await t
      .as(manager)
      .put(url, { mainSupplierId: panels.supplierId, supplierIds: [other.id] })
      .expect(400);
    const after = await t
      .as(manager)
      .put(url, { mainSupplierId: other.id, supplierIds: [other.id] })
      .expect(200);
    expect((after.body.suppliers as Line[]).length).toBe(1);
  });

  it('does not let a requester approve their own request', async () => {
    const panels = await t.fixtures.product(10);
    const id = await request(panels.id, 1);
    await t.as(requester).post(`/stock/requests/${id}/approve`).expect(403);
  });
});
