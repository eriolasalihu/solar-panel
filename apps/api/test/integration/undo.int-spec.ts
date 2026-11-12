import { StockRole } from '@prisma/client';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

type UndoItem = {
  id: number;
  label: string;
  undoable: boolean;
  reason: string | null;
};

describe('Undo list (real database)', () => {
  let t: TestApp;
  let me: number;
  let other: number;

  beforeAll(async () => {
    t = await startTestApp();
    me = (await t.fixtures.user(StockRole.MANAGER)).id;
    other = (await t.fixtures.user(StockRole.MANAGER)).id;
  });
  afterAll(() => t.app.close());

  const list = async (userId: number) =>
    (await t.as(userId).get('/undo').expect(200)).body as UndoItem[];

  /** A supplier made by `me`; its "created" action is the newest in my list. */
  async function supplier() {
    const res = await t
      .as(me)
      .post('/suppliers', { name: `Furnitor ${Date.now()}` })
      .expect(201);
    const [created] = await list(me);
    return { id: res.body.id as number, actionId: created.id };
  }

  it('offers an untouched action, and blocks one someone changed after', async () => {
    const kept = await supplier();
    const changed = await supplier();
    await t
      .as(other)
      .patch(`/suppliers/${changed.id}`, { notes: 'ndryshuar nga tjetri' })
      .expect(200);

    const items = await list(me);
    const keptItem = items.find((i) => i.id === kept.actionId);
    const changedItem = items.find((i) => i.id === changed.actionId);
    expect(keptItem).toMatchObject({ undoable: true, reason: null });
    expect(changedItem?.undoable).toBe(false);
    expect(changedItem?.reason).toBeTruthy();

    // The blocked one is refused; the free one is undone.
    await t.as(me).post(`/undo/${changed.actionId}`).expect(409);
    await t.as(me).post(`/undo/${kept.actionId}`).expect(200);
    expect(
      await t.prisma.supplier.findUnique({ where: { id: kept.id } }),
    ).toBeNull();
    expect((await list(me)).find((i) => i.id === kept.actionId)?.undoable).toBe(
      false,
    );
  });

  it('a deleted record stays undoable until someone brings it back', async () => {
    const s = await supplier();
    await t.as(me).delete(`/suppliers/${s.id}`).expect(200);
    const [deleted] = await list(me);
    expect(deleted).toMatchObject({ undoable: true, reason: null });

    await t.as(me).post(`/undo/${deleted.id}`).expect(200);
    expect(
      await t.prisma.supplier.findUnique({ where: { id: s.id } }),
    ).not.toBeNull();
  });
});
