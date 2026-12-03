import {
  ProductCategory,
  StockRole,
  TerreniRole,
  UserKind,
} from '@prisma/client';
import { OfertatLimitsService } from '../../src/modules/ofertat/ofertat-limits.service';
import { OfertatRecipesService } from '../../src/modules/ofertat/ofertat-recipes.service';
import {
  CHECK_KEYS,
  DEFAULT_EFFECTS,
  GuardLimits,
} from '../../src/modules/ofertat/shared/ofertat-engine';
import { Q } from '../../src/modules/ofertat/shared/ofertat-exact';
import { fixtureLimits } from '../../src/modules/ofertat/testing/ofertat-fixtures';
import {
  removeOfertatDemo,
  seedOfertatDemo,
} from '../../prisma/seeds/seed-ofertat-demo';
import { OfertatCatalogService } from '../../src/modules/ofertat/ofertat-catalog.service';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

// Ofertat phase 1 (docs/ofertat/OFERTAT-SPEC.md): the flag, who may do
// what (section 9), the limits as the migration seeds them = the limits of
// fixtures.json, a limit change that adds rows and never edits one, the
// catalogue ("Konfirmo vlerat", dated costs) and the recipes.
describe('Ofertat · phase 1 (real database)', () => {
  let t: TestApp;
  let flagBefore: string | undefined;
  const u: Record<string, number> = {};

  beforeAll(async () => {
    flagBefore = process.env.OFERTAT_V1;
    t = await startTestApp();

    const owner = await t.fixtures.employee();
    await t.prisma.employee.update({
      where: { id: owner.id },
      data: { role: 'Pronar' },
    });
    u.PRONAR = (await t.fixtures.user(StockRole.REQUESTER, owner.id)).id;
    u.ADMIN = (await t.fixtures.user(StockRole.ADMIN)).id;
    u.KRYESOR = (await t.fixtures.user(StockRole.REQUESTER)).id;
    await t.prisma.user.update({
      where: { id: u.KRYESOR },
      data: { terreniRole: TerreniRole.INXHINIER },
    });
    u.INXHINIER = (await t.fixtures.user(StockRole.REQUESTER)).id;
    await t.prisma.user.update({
      where: { id: u.INXHINIER },
      data: { terreniRole: TerreniRole.INXHINIER_ASISTENT },
    });
    u.FINANCA = (await t.fixtures.user(StockRole.VIEWER)).id;
    await t.prisma.user.update({
      where: { id: u.FINANCA },
      data: { customsFinance: true },
    });
    u.LOGJISTIKA = (await t.fixtures.user(StockRole.MANAGER)).id;
    u.NONE = (await t.fixtures.user(StockRole.VIEWER)).id;
    u.FIELD = (await t.fixtures.user(StockRole.VIEWER)).id;
    await t.prisma.user.update({
      where: { id: u.FIELD },
      data: { kind: UserKind.FIELD_WORKER, phone: `+38344880${u.FIELD}` },
    });
  });

  afterAll(async () => {
    if (flagBefore === undefined) delete process.env.OFERTAT_V1;
    else process.env.OFERTAT_V1 = flagBefore;
    await t.app.close();
  });

  describe('the flag', () => {
    it('off: /me says so and every other route is 404', async () => {
      process.env.OFERTAT_V1 = 'false';
      const me = await t.as(u.PRONAR).get('/ofertat/me').expect(200);
      expect(me.body).toMatchObject({ enabled: false, access: 'NONE' });
      await t.as(u.PRONAR).get('/ofertat/kufijte').expect(404);
      await t.as(u.PRONAR).get('/ofertat/katalogu').expect(404);
      await t.as(u.PRONAR).get('/ofertat/recetat').expect(404);
    });

    it('on: /me gives the level', async () => {
      process.env.OFERTAT_V1 = 'true';
      for (const level of [
        'PRONAR',
        'ADMIN',
        'KRYESOR',
        'INXHINIER',
        'FINANCA',
        'LOGJISTIKA',
        'NONE',
      ]) {
        const me = await t.as(u[level]).get('/ofertat/me').expect(200);
        expect(me.body).toMatchObject({ enabled: true, access: level });
      }
      const field = await t.as(u.FIELD).get('/ofertat/me').expect(200);
      expect(field.body.access).toBe('NONE');
    });
  });

  describe('rights (spec section 9)', () => {
    beforeAll(() => {
      process.env.OFERTAT_V1 = 'true';
    });

    it('the limits pages: owners, admin, lead engineer and Financa only', async () => {
      for (const level of ['PRONAR', 'ADMIN', 'KRYESOR', 'FINANCA']) {
        await t.as(u[level]).get('/ofertat/kufijte').expect(200);
        await t.as(u[level]).get('/ofertat/katalogu').expect(200);
        await t.as(u[level]).get('/ofertat/recetat').expect(200);
      }
      for (const level of ['INXHINIER', 'LOGJISTIKA', 'NONE']) {
        await t.as(u[level]).get('/ofertat/kufijte').expect(403);
        await t.as(u[level]).get('/ofertat/katalogu').expect(403);
      }
    });

    it('the page flags say who may change which tab', async () => {
      const kryesor = await t.as(u.KRYESOR).get('/ofertat/kufijte').expect(200);
      expect(kryesor.body.can).toEqual({
        editCommercial: false,
        editTechnical: true,
        editBlocking: false,
      });
      const financa = await t.as(u.FINANCA).get('/ofertat/kufijte').expect(200);
      expect(financa.body.can).toEqual({
        editCommercial: false,
        editTechnical: false,
        editBlocking: false,
      });
      const owner = await t.as(u.PRONAR).get('/ofertat/kufijte').expect(200);
      expect(owner.body.can).toEqual({
        editCommercial: true,
        editTechnical: true,
        editBlocking: true,
      });
    });

    it('costs only for who may see them (rule A-12)', async () => {
      const financa = await t
        .as(u.FINANCA)
        .get('/ofertat/katalogu')
        .expect(200);
      expect(Array.isArray(financa.body.costs)).toBe(true);
      expect(financa.body.can).toEqual({ edit: false, seeCost: true });
    });
  });

  describe('the limits', () => {
    beforeAll(() => {
      process.env.OFERTAT_V1 = 'true';
    });

    it('the seeded limits are the limits of fixtures.json (kulm)', async () => {
      const loaded = await t.app.get(OfertatLimitsService).limits('kulm');
      const expected = fixtureLimits();
      const numeric: (keyof GuardLimits)[] = [
        'wpMinEur',
        'wpMaxEur',
        'marginMinBp',
        'marginFloorBp',
        'discountMaxBp',
        'valueLevel1Cents',
        'valueLevel2Cents',
        'advanceMinBp',
        'validityMaxDays',
        'reserveMinBp',
        'costAgeMaxDays',
        'qtyToleranceBp',
        'dcacMin',
        'dcacMax',
        'dcacTarget',
        'tminC',
        'tcellMaxC',
        'iscSafety',
        'bifacialGainPct',
        'pvgisToleranceBp',
      ];
      for (const key of numeric) {
        const a = loaded[key] as never;
        const b = expected[key] as never;
        expect([key, a === null ? null : Q.of(a).toNumber()]).toEqual([
          key,
          b === null ? null : Q.of(b).toNumber(),
        ]);
      }
      expect([...loaded.requiredDocuments].sort()).toEqual(
        [...expected.requiredDocuments].sort(),
      );
      expect(loaded.estimateEffect).toBe(expected.estimateEffect);
      expect(loaded.off).toEqual([]);
      for (const key of CHECK_KEYS) {
        expect([key, loaded.effects[key] ?? DEFAULT_EFFECTS[key]]).toEqual([
          key,
          DEFAULT_EFFECTS[key],
        ]);
      }
    });

    it('a change adds a row with its reason; the old row stays', async () => {
      const before = await t.prisma.guardRule.count({
        where: { checkKey: 'A2_margin', scope: 'KULM' },
      });
      await t
        .as(u.PRONAR)
        .put('/ofertat/kufijte', {
          reason: 'Test: marzha më e ulët 16%',
          rules: [{ key: 'A2_margin', scope: 'KULM', min: '16' }],
        })
        .expect(200);
      const rows = await t.prisma.guardRule.findMany({
        where: { checkKey: 'A2_margin', scope: 'KULM' },
        orderBy: { id: 'asc' },
      });
      expect(rows).toHaveLength(before + 1);
      expect(rows[0].limitMin?.toString()).toBe('20');
      expect(rows.at(-1)?.limitMin?.toString()).toBe('16');
      expect(rows.at(-1)?.changeReason).toBe('Test: marzha më e ulët 16%');
      const limits = await t.app.get(OfertatLimitsService).limits('kulm');
      expect(limits.marginMinBp).toBe(1600);
      const trail = await t.prisma.guardChange.findFirst({
        orderBy: { id: 'desc' },
      });
      expect(trail).toMatchObject({
        byId: u.PRONAR,
        reason: 'Test: marzha më e ulët 16%',
      });
      expect(trail?.text).toContain('20% → 16%');
      const view = await t.as(u.FINANCA).get('/ofertat/kufijte').expect(200);
      expect(view.body.changes[0].text).toContain('Marzha');

      // Back to the spec value (again a new row).
      await t
        .as(u.ADMIN)
        .put('/ofertat/kufijte', {
          reason: 'Test: kthehet 20%',
          rules: [{ key: 'A2_margin', scope: 'KULM', min: '20' }],
        })
        .expect(200);
    });

    it('a limit row cannot be edited or deleted in the database', async () => {
      const row = await t.prisma.guardRule.findFirstOrThrow({
        where: { checkKey: 'A3_discount' },
      });
      await expect(
        t.prisma.guardRule.update({
          where: { id: row.id },
          data: { changeReason: 'x' },
        }),
      ).rejects.toThrow();
      await expect(
        t.prisma.guardRule.delete({ where: { id: row.id } }),
      ).rejects.toThrow();
    });

    it('needs a reason, and nothing changes without one', async () => {
      await t
        .as(u.PRONAR)
        .put('/ofertat/kufijte', {
          reason: '',
          rules: [{ key: 'A3_discount', scope: 'KULM', max: '9' }],
        })
        .expect(400);
      await t
        .as(u.PRONAR)
        .put('/ofertat/kufijte', {
          reason: 'Asgjë',
          rules: [{ key: 'A3_discount', scope: 'KULM', max: '8' }],
        })
        .expect(400);
    });

    it('the lead engineer changes technical limits only, and never Bllokon', async () => {
      await t
        .as(u.KRYESOR)
        .put('/ofertat/kufijte', {
          reason: 'Test',
          rules: [{ key: 'A2_margin', scope: 'KULM', min: '14' }],
        })
        .expect(403);
      await t
        .as(u.KRYESOR)
        .put('/ofertat/kufijte', {
          reason: 'Test: DC/AC deri 1.35',
          rules: [{ key: 'C1_dcac', scope: 'ALL', max: '1.35' }],
        })
        .expect(200);
      await t
        .as(u.KRYESOR)
        .put('/ofertat/kufijte', {
          reason: 'Test',
          rules: [{ key: 'C1_dcac', scope: 'ALL', effect: 'BLOCK' }],
        })
        .expect(403);
      await t
        .as(u.KRYESOR)
        .put('/ofertat/kufijte', {
          reason: 'Test',
          settings: { standardMarginBp: 2500 },
        })
        .expect(403);
      await t
        .as(u.FINANCA)
        .put('/ofertat/kufijte', {
          reason: 'Test',
          rules: [{ key: 'C1_dcac', scope: 'ALL', max: '1.3' }],
        })
        .expect(403);
      await t
        .as(u.PRONAR)
        .put('/ofertat/kufijte', {
          reason: 'Test: kthehet 1.30',
          rules: [{ key: 'C1_dcac', scope: 'ALL', max: '1.3' }],
        })
        .expect(200);
    });

    it('rejects nonsense values', async () => {
      await t
        .as(u.PRONAR)
        .put('/ofertat/kufijte', {
          reason: 'Test',
          rules: [
            { key: 'A1_price_per_wp', scope: 'KULM', min: '0.9', max: '0.5' },
          ],
        })
        .expect(400);
      await t
        .as(u.PRONAR)
        .put('/ofertat/kufijte', {
          reason: 'Test',
          rules: [{ key: 'A2_margin', scope: 'ALL', min: '15' }],
        })
        .expect(400);
      await t
        .as(u.PRONAR)
        .put('/ofertat/kufijte', {
          reason: 'Test',
          rules: [{ key: 'X9', scope: 'KULM', min: '1' }],
        })
        .expect(400);
    });

    it('cost groups: "Shto grup" adds one, with a trail entry', async () => {
      await t
        .as(u.KRYESOR)
        .put('/ofertat/kufijte/grupet', {
          reason: 'Test: grup i ri',
          groups: [
            {
              label: 'Gardh test',
              requiredKulm: 'JO',
              requiredToke: 'DUHET',
              bucket: 'punet',
            },
          ],
        })
        .expect(200);
      const g = await t.prisma.costGroup.findUnique({
        where: { key: 'gardh_test' },
      });
      expect(g).toMatchObject({
        requiredKulm: 'JO',
        requiredToke: 'DUHET',
        bucket: 'punet',
      });
      await t
        .as(u.FINANCA)
        .put('/ofertat/kufijte/grupet', {
          reason: 'Test',
          groups: [{ label: 'Tjetër', requiredKulm: 'JO', requiredToke: 'JO' }],
        })
        .expect(403);
    });
  });

  describe('the catalogue', () => {
    let panel: number;
    let inverter: number;

    beforeAll(async () => {
      process.env.OFERTAT_V1 = 'true';
      panel = (await t.fixtures.product()).id;
      inverter = (await t.fixtures.product()).id;
      await t.prisma.product.update({
        where: { id: inverter },
        data: { category: ProductCategory.INVERTER },
      });
    });

    it('values are entered, missing ones stop "Konfirmo vlerat", then it confirms', async () => {
      await t
        .as(u.KRYESOR)
        .put(`/ofertat/katalogu/${panel}/vlerat`, {
          pmaxW: 580,
          vocV: '52.0',
          vmpV: '43.6',
          iscA: '14.20',
        })
        .expect(200);
      const early = await t
        .as(u.KRYESOR)
        .post(`/ofertat/katalogu/${panel}/konfirmo`)
        .expect(400);
      expect(early.body.message).toContain('koeficienti i Voc');
      await t
        .as(u.KRYESOR)
        .put(`/ofertat/katalogu/${panel}/vlerat`, {
          betaVocPctC: '-0.25',
          gammaPmaxPctC: '-0.29',
          bifacial: true,
        })
        .expect(200);
      await t
        .as(u.KRYESOR)
        .post(`/ofertat/katalogu/${panel}/konfirmo`)
        .expect(201);

      await t
        .as(u.KRYESOR)
        .put(`/ofertat/katalogu/${inverter}/vlerat`, {
          pacKw: '100',
          vdcMaxV: 1100,
          mpptMinV: '200',
          mpptMaxV: '1000',
          mpptCount: 10,
          inputsPerMppt: 2,
          imaxPerMpptA: '40',
        })
        .expect(200);
      await t
        .as(u.KRYESOR)
        .post(`/ofertat/katalogu/${inverter}/konfirmo`)
        .expect(201);

      const view = await t.as(u.FINANCA).get('/ofertat/katalogu').expect(200);
      const p = view.body.items.find(
        (i: { productId: number }) => i.productId === panel,
      );
      expect(p).toMatchObject({ kind: 'PANEL', missing: [] });
      expect(p.confirmed).not.toBeNull();
      expect(p.summary).toBe('580 W · Voc 52.0 V · Isc 14.20 A');
      const inv = view.body.items.find(
        (i: { productId: number }) => i.productId === inverter,
      );
      expect(inv.summary).toBe('100 kW · deri 1,100 V · 20 hyrje');

      // Pmax and Voc live on the Stoku product (Kalkulo reads them too).
      const stoku = await t.prisma.product.findUniqueOrThrow({
        where: { id: panel },
      });
      expect(stoku.powerWatts).toBe(580);
      expect(stoku.vocVolts?.toString()).toBe('52');
    });

    it('a changed value clears the confirmation', async () => {
      await t
        .as(u.KRYESOR)
        .put(`/ofertat/katalogu/${panel}/vlerat`, { iscA: '14.30' })
        .expect(200);
      const spec = await t.prisma.productSpec.findUniqueOrThrow({
        where: { productId: panel },
      });
      expect(spec.confirmedAt).toBeNull();
      await t
        .as(u.KRYESOR)
        .post(`/ofertat/katalogu/${panel}/konfirmo`)
        .expect(201);
    });

    it('only the lead engineer, admin and owners change it', async () => {
      await t
        .as(u.FINANCA)
        .put(`/ofertat/katalogu/${panel}/vlerat`, { iscA: '1' })
        .expect(403);
      await t
        .as(u.INXHINIER)
        .post(`/ofertat/katalogu/${panel}/konfirmo`)
        .expect(403);
      await t
        .as(u.KRYESOR)
        .put(`/ofertat/katalogu/${panel}/vlerat`, { vocV: '-3' })
        .expect(400);
      await t
        .as(u.KRYESOR)
        .put(`/ofertat/katalogu/${panel}/vlerat`, { foo: 1 })
        .expect(400);
    });

    it('the datasheet is kept as a Stoku document', async () => {
      const pdf = Buffer.from(
        '%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n',
      );
      const res = await t
        .as(u.KRYESOR)
        .upload(`/ofertat/katalogu/${panel}/fleta`, 'file', {
          buffer: pdf,
          name: 'fleta.pdf',
        })
        .expect(201);
      const spec = await t.prisma.productSpec.findUniqueOrThrow({
        where: { productId: panel },
      });
      expect(spec.datasheetDocId).toBe(res.body.id);
      const view = await t.as(u.KRYESOR).get('/ofertat/katalogu').expect(200);
      const p = view.body.items.find(
        (i: { productId: number }) => i.productId === panel,
      );
      expect(p.datasheet).toMatchObject({ id: res.body.id, name: 'fleta.pdf' });
    });

    it('a cost adds a dated row; the newest becomes the Stoku unit cost', async () => {
      await t
        .as(u.KRYESOR)
        .post('/ofertat/katalogu/kostot', {
          productId: panel,
          unitCost: '98,50',
          source: 'SUPPLIER_QUOTE',
          costDate: '2026-11-20',
        })
        .expect(201);
      // An older price is history; it does not move the current one.
      await t
        .as(u.KRYESOR)
        .post('/ofertat/katalogu/kostot', {
          productId: panel,
          unitCost: '90',
          source: 'PURCHASE',
          costDate: '2026-10-01',
        })
        .expect(201);
      const stoku = await t.prisma.product.findUniqueOrThrow({
        where: { id: panel },
      });
      expect(stoku.unitCost.toString()).toBe('98.5');
      const view = await t.as(u.FINANCA).get('/ofertat/katalogu').expect(200);
      const c = view.body.costs.find(
        (x: { productId: number }) => x.productId === panel,
      );
      expect(c).toMatchObject({
        unitCostCents: 9850,
        source: 'SUPPLIER_QUOTE',
        costDate: '2026-11-20',
        rows: 2,
      });

      await t
        .as(u.KRYESOR)
        .post('/ofertat/katalogu/kostot', {
          serviceKey: 'montim_test',
          label: 'Montimi (test)',
          unitCost: '12',
          unit: 'panel',
          source: 'CONTRACT',
          costDate: '2026-11-01',
        })
        .expect(201);
      await t
        .as(u.KRYESOR)
        .post('/ofertat/katalogu/kostot', {
          productId: panel,
          unitCost: '1',
          source: 'PURCHASE',
          costDate: '2999-01-01',
        })
        .expect(400);
      await t
        .as(u.FINANCA)
        .post('/ofertat/katalogu/kostot', {
          productId: panel,
          unitCost: '1',
          source: 'PURCHASE',
          costDate: '2026-11-01',
        })
        .expect(403);
    });
  });

  describe('the recipes', () => {
    let panel: number;
    const body = (name: string, factor = '1') => ({
      name,
      projectType: 'TOKE',
      mountType: 'pila_toke',
      reservePct: '3',
      lines: [
        {
          costGroupKey: 'panele',
          label: 'Panele',
          productId: panel,
          basis: 'PER_PANEL',
          factor,
          unit: 'copë',
        },
        {
          costGroupKey: 'montim',
          label: 'Montimi',
          serviceKey: 'montim_test',
          basis: 'PER_PANEL',
          factor: '1',
          unit: 'panel',
        },
      ],
    });

    beforeAll(async () => {
      process.env.OFERTAT_V1 = 'true';
      panel = (await t.fixtures.product()).id;
      const groups = await t.prisma.costGroup.findMany({
        select: { key: true },
      });
      expect(groups.map((g) => g.key)).toEqual(
        expect.arrayContaining(['panele', 'montim']),
      );
      if (
        !(await t.prisma.productCostPrice.findFirst({
          where: { serviceKey: 'montim_test' },
        }))
      ) {
        await t.prisma.productCostPrice.create({
          data: {
            serviceKey: 'montim_test',
            label: 'Montimi (test)',
            unitCostCents: 1200n,
            unit: 'panel',
            source: 'CONTRACT',
            costDate: new Date('2026-11-01'),
          },
        });
      }
    });

    it('a recipe is used only once confirmed; an edit of a confirmed one makes a new one', async () => {
      const recipes = t.app.get(OfertatRecipesService);
      const created = await t
        .as(u.KRYESOR)
        .post('/ofertat/recetat', body('Tokë test'))
        .expect(201);
      const first = created.body.id as number;
      expect(await recipes.activeFor('TOKE', null)).toBeNull();

      // Unconfirmed: changed in place.
      await t
        .as(u.KRYESOR)
        .put(`/ofertat/recetat/${first}`, body('Tokë test', '1.02'))
        .expect(200);
      expect(
        await t.prisma.offerRecipe.count({ where: { name: 'Tokë test' } }),
      ).toBe(1);

      await t
        .as(u.KRYESOR)
        .post(`/ofertat/recetat/${first}/konfirmo`)
        .expect(201);
      expect((await recipes.activeFor('TOKE', null))?.id).toBe(first);

      // Confirmed: the edit is a new, unconfirmed recipe; the old one stays in use.
      const edit = await t
        .as(u.KRYESOR)
        .put(`/ofertat/recetat/${first}`, body('Tokë test v2', '1.05'))
        .expect(200);
      const second = edit.body.id as number;
      expect(second).not.toBe(first);
      const draft = await t.prisma.offerRecipe.findUniqueOrThrow({
        where: { id: second },
      });
      expect(draft).toMatchObject({
        replacesId: first,
        confirmedAt: null,
        active: false,
      });
      expect((await recipes.activeFor('TOKE', null))?.id).toBe(first);
      await t
        .as(u.KRYESOR)
        .put(`/ofertat/recetat/${first}`, body('Tokë test v3'))
        .expect(400);

      await t
        .as(u.KRYESOR)
        .post(`/ofertat/recetat/${second}/konfirmo`)
        .expect(201);
      expect((await recipes.activeFor('TOKE', null))?.id).toBe(second);
      const old = await t.prisma.offerRecipe.findUniqueOrThrow({
        where: { id: first },
      });
      expect(old.active).toBe(false);
      expect(
        await t.prisma.offerRecipeLine.count({ where: { recipeId: first } }),
      ).toBe(2);
    });

    it('checks the lines and who may change them', async () => {
      const bad = body('Keq');
      bad.lines[0].costGroupKey = 'nuk_ekziston';
      await t.as(u.KRYESOR).post('/ofertat/recetat', bad).expect(400);
      const noService = body('Keq');
      noService.lines[1].serviceKey = 'pa_kosto';
      await t.as(u.KRYESOR).post('/ofertat/recetat', noService).expect(400);
      const roofOnGround = { ...body('Keq'), roofType: 'panel_sandwich' };
      await t.as(u.KRYESOR).post('/ofertat/recetat', roofOnGround).expect(400);
      await t
        .as(u.FINANCA)
        .post('/ofertat/recetat', body('Financa'))
        .expect(403);
      await t.as(u.INXHINIER).get('/ofertat/recetat').expect(403);
    });
  });
  describe('the demo seed (fixtures.json)', () => {
    beforeAll(() => {
      process.env.OFERTAT_V1 = 'true';
    });

    it('makes the fixtures panel, inverter and recipe, confirmed and usable', async () => {
      await seedOfertatDemo(t.prisma);
      await seedOfertatDemo(t.prisma); // again: recreates, no duplicates
      expect(
        await t.prisma.product.count({
          where: { sku: { startsWith: 'DEMO-OF-' } },
        }),
      ).toBe(2);

      const view = await t.as(u.PRONAR).get('/ofertat/katalogu').expect(200);
      const demo = view.body.items.filter((i: { sku: string }) =>
        i.sku.startsWith('DEMO-OF-'),
      );
      expect(demo).toHaveLength(2);
      for (const i of demo) {
        expect(i.missing).toEqual([]);
        expect(i.confirmed).not.toBeNull();
      }
      const panel = demo.find((i: { kind: string }) => i.kind === 'PANEL');
      expect(panel.summary).toBe('580 W · Voc 52.0 V · Isc 14.20 A');

      const recipe = await t.app
        .get(OfertatRecipesService)
        .activeFor('KULM', 'panel_sandwich');
      expect(recipe).toMatchObject({ isDemo: true, reserveBp: 300 });
      expect(recipe?.lines).toHaveLength(10);

      // Every recipe line has a current cost, at the fixtures' unit cost.
      const costs = await t.app.get(OfertatCatalogService).currentCostMap();
      for (const l of recipe!.lines) {
        const c = costs.get(
          l.productId ? `p${l.productId}` : `s${l.serviceKey}`,
        );
        expect([l.key, c !== undefined]).toEqual([l.key, true]);
      }
      expect(costs.get(`p${panel.productId}`)?.unitCostCents).toBe(6960);
      expect(costs.get('sdemo_design')).toMatchObject({
        unitCostCents: 1250000,
        source: 'ESTIMATE',
      });
    });

    it('is removed completely', async () => {
      await removeOfertatDemo(t.prisma);
      expect(
        await t.prisma.product.count({
          where: { sku: { startsWith: 'DEMO-OF-' } },
        }),
      ).toBe(0);
      expect(
        await t.prisma.offerRecipe.count({ where: { isDemo: true } }),
      ).toBe(0);
      expect(
        await t.prisma.productCostPrice.count({
          where: { serviceKey: { startsWith: 'demo_' } },
        }),
      ).toBe(0);
    });

    it('refuses a production database', async () => {
      const env = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        await expect(seedOfertatDemo(t.prisma)).rejects.toThrow(
          'never goes to production',
        );
      } finally {
        process.env.NODE_ENV = env;
      }
    });
  });
});
