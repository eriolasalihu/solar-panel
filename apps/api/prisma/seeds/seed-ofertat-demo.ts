// DEMO data for Ofertat (local use only): the panel, the inverter and the
// recipe of docs/ofertat/fixtures.json (spec section 11, "Seed for demo
// only"). Every number is a placeholder, never an ACE figure.
//
//   npm run seed:ofertat:demo            create (or recreate) the demo
//   npm run seed:ofertat:demo:remove     remove everything it created
//
// What it makes (rows only; the API services are not booted):
// - a demo supplier and two Stoku products, PNL-580N and INV-100K, with
//   their datasheet values (ProductSpec), confirmed
// - a dated cost for each product, and one demo "service" cost for each
//   other recipe line (structure, cables, montim…), at the fixtures' unit
//   costs; transport and design are estimates, as in the fixtures
// - the recipe "Kulm · panel sandwich" (is_demo), confirmed; it is made the
//   active recipe only when no real one is active for that roof
//
// Not made: the mount / roof table (configuration Rroni fills; until then
// C8 shows Mungon) and no trail entries (GuardChange is append-only).
//
// Demo rows are recognisable: product SKUs DEMO-OF-*, service keys demo_*,
// recipes with isDemo, the supplier "Furnitori demo (Ofertat)". Removal
// deletes exactly those.
//
// Spec B-7: demo data never enters production. The script refuses to run
// with NODE_ENV=production or against a Neon database.

import {
  OfferBasis,
  OfferCostSource,
  OfferProjectType,
  PrismaClient,
  ProductCategory,
  ProductSpecKind,
} from '@prisma/client';
import { readFileSync } from 'fs';
import { join } from 'path';

const SKU_PREFIX = 'DEMO-OF-';
const SERVICE_PREFIX = 'demo_';
const SUPPLIER = 'Furnitori demo (Ofertat)';
const ROOF = 'panel_sandwich';
const MOUNT = 'kapese_panel_sandwich';

interface FixtureLine {
  key: string;
  group: string;
  basis: 'per_panel' | 'per_inverter' | 'per_kwp' | 'fixed';
  factor: number;
  unit_cost: number;
  cost_source?: 'estimate';
}

const fixtures = JSON.parse(
  readFileSync(
    join(__dirname, '../../../../docs/ofertat/fixtures.json'),
    'utf8',
  ),
) as {
  panel: Record<string, number | boolean | string>;
  inverter: Record<string, number | string>;
  recipe: { name: string; reserve_pct: number; lines: FixtureLine[] };
};

const BASIS: Record<FixtureLine['basis'], OfferBasis> = {
  per_panel: OfferBasis.PER_PANEL,
  per_inverter: OfferBasis.PER_INVERTER,
  per_kwp: OfferBasis.PER_KWP,
  fixed: OfferBasis.FIXED,
};

/** The unit a line counts in, by its basis (cables per panel are metres). */
const unitOf = (l: FixtureLine) =>
  l.key === 'dc_cable'
    ? 'm'
    : l.basis === 'per_panel'
      ? 'copë'
      : l.basis === 'per_inverter'
        ? 'copë'
        : l.basis === 'per_kwp'
          ? 'kWp'
          : 'shërbim';

/** Shown in the offer and the catalogue. */
const LABELS: Record<string, string> = {
  panels: 'Panele 580 W (demo)',
  inverters: 'Invertor 100 kW (demo)',
  structure: 'Konstruksion për panel sandwich (demo)',
  dc_cable: 'Kabllo DC solare 6 mm² (demo)',
  ac_cable: 'Kabllo AC dhe tabela (demo)',
  protection: 'Mbrojtje dhe tokëzim (demo)',
  monitoring: 'Monitorim (demo)',
  installation: 'Montimi (demo)',
  transport: 'Transport dhe doganë (demo)',
  design: 'Projektim dhe leje (demo)',
};

const cents = (eur: number) => BigInt(Math.round(eur * 100));

/** A week ago: fresh enough for A6 (cost age) in a live demo. */
const costDay = () => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - 7);
  return d;
};

/**
 * Spec B-7: demo data stays out of production. The one exception is an
 * explicit, owner-approved run with OFERTAT_DEMO_IN_PRODUCTION=yes. Returns
 * whether this run is against production.
 */
function refuseProduction() {
  const url = process.env.DATABASE_URL ?? '';
  const production =
    process.env.NODE_ENV === 'production' || /neon\.tech/i.test(url);
  if (production && process.env.OFERTAT_DEMO_IN_PRODUCTION !== 'yes') {
    throw new Error(
      'Ofertat demo data never goes to production (spec B-7): refusing to run against this database.',
    );
  }
  if (production)
    console.log('PRODUCTION run (OFERTAT_DEMO_IN_PRODUCTION=yes).');
  return production;
}

// ---------- Create ----------

async function create(prisma: PrismaClient) {
  refuseProduction();
  await remove(prisma, { quiet: true });

  const { panel: p, inverter: v, recipe } = fixtures;
  const lines = recipe.lines;
  const line = (key: string) => {
    const l = lines.find((x) => x.key === key);
    if (!l) throw new Error(`fixtures.json: recipe line ${key} missing`);
    return l;
  };

  const supplier =
    (await prisma.supplier.findFirst({ where: { name: SUPPLIER } })) ??
    (await prisma.supplier.create({ data: { name: SUPPLIER } }));
  const now = new Date();
  const day = costDay();

  const product = (args: {
    code: string;
    name: string;
    category: ProductCategory;
    unitCost: number;
    powerWatts?: number;
    vocVolts?: number;
    maxDcVolts?: number;
  }) =>
    prisma.product.create({
      data: {
        name: args.name,
        sku: `${SKU_PREFIX}${args.code}`,
        category: args.category,
        unitCost: args.unitCost,
        salePrice: args.unitCost,
        supplierId: supplier.id,
        suppliers: { create: { supplierId: supplier.id } },
        powerWatts: args.powerWatts,
        vocVolts: args.vocVolts,
        maxDcVolts: args.maxDcVolts,
        storageNote: 'Të dhëna demo për Ofertat, jo një produkt i vërtetë.',
      },
    });

  const panel = await product({
    code: String(p.code),
    name: 'Panel demo 580 W bifacial (Ofertat)',
    category: ProductCategory.PANEL,
    unitCost: line('panels').unit_cost,
    powerWatts: Number(p.pmax_w),
    vocVolts: Number(p.voc_v),
  });
  await prisma.productSpec.create({
    data: {
      productId: panel.id,
      kind: ProductSpecKind.PANEL,
      vmpV: Number(p.vmp_v),
      iscA: Number(p.isc_a),
      betaVocPctC: Number(p.beta_voc_pct_c),
      gammaPmaxPctC: Number(p.gamma_pmax_pct_c),
      bifacial: Boolean(p.bifacial),
      confirmedAt: now,
    },
  });

  const inverter = await product({
    code: String(v.code),
    name: 'Invertor demo 100 kW (Ofertat)',
    category: ProductCategory.INVERTER,
    unitCost: line('inverters').unit_cost,
    maxDcVolts: Number(v.vdc_max_v),
  });
  await prisma.productSpec.create({
    data: {
      productId: inverter.id,
      kind: ProductSpecKind.INVERTER,
      pacKw: Number(v.pac_kw),
      mpptMinV: Number(v.mppt_min_v),
      mpptMaxV: Number(v.mppt_max_v),
      mpptCount: Number(v.mppt_count),
      inputsPerMppt: Number(v.inputs_per_mppt),
      imaxPerMpptA: Number(v.imax_per_mppt_a),
      confirmedAt: now,
    },
  });

  // Costs: the two products, then one demo service per other line.
  const productOf: Record<string, number> = {
    panels: panel.id,
    inverters: inverter.id,
  };
  for (const l of lines) {
    const source =
      l.cost_source === 'estimate'
        ? OfferCostSource.ESTIMATE
        : OfferCostSource.SUPPLIER_QUOTE;
    const productId = productOf[l.key] ?? null;
    await prisma.productCostPrice.create({
      data: {
        productId,
        serviceKey: productId ? null : `${SERVICE_PREFIX}${l.key}`,
        label: productId ? null : (LABELS[l.key] ?? l.key),
        unitCostCents: cents(l.unit_cost),
        unit: unitOf(l),
        source,
        costDate: day,
        note: 'Demo (fixtures.json)',
      },
    });
  }

  // The recipe: active only if no real recipe is active for this roof.
  const realActive = await prisma.offerRecipe.count({
    where: {
      projectType: OfferProjectType.KULM,
      roofType: ROOF,
      active: true,
      isDemo: false,
    },
  });
  await prisma.offerRecipe.create({
    data: {
      name: `${recipe.name} (demo)`,
      projectType: OfferProjectType.KULM,
      roofType: ROOF,
      mountType: MOUNT,
      reserveBp: Math.round(recipe.reserve_pct * 100),
      active: realActive === 0,
      confirmedAt: now,
      isDemo: true,
      lines: {
        create: lines.map((l, i) => ({
          sort: (i + 1) * 10,
          key: l.key,
          costGroupKey: l.group,
          label: LABELS[l.key] ?? l.key,
          productId: productOf[l.key] ?? null,
          serviceKey: productOf[l.key] ? null : `${SERVICE_PREFIX}${l.key}`,
          basis: BASIS[l.basis],
          factor: l.factor,
          unit: unitOf(l),
        })),
      },
    },
  });

  console.log(
    `Ofertat demo created: ${panel.sku}, ${inverter.sku}, ${lines.length} costs, ` +
      `recipe "${recipe.name} (demo)"${realActive ? ' (not active: a real recipe is active for this roof)' : ' (active)'}.`,
  );
}

// ---------- Remove ----------

async function remove(prisma: PrismaClient, opts: { quiet?: boolean } = {}) {
  refuseProduction();
  const recipes = await prisma.offerRecipe.findMany({
    where: { isDemo: true },
    select: { id: true },
  });
  const ids = recipes.map((r) => r.id);
  // Recipe lines point at their recipe with Restrict: lines first.
  await prisma.offerRecipeLine.deleteMany({ where: { recipeId: { in: ids } } });
  await prisma.offerRecipe.deleteMany({ where: { id: { in: ids } } });
  await prisma.productCostPrice.deleteMany({
    where: { serviceKey: { startsWith: SERVICE_PREFIX } },
  });
  // Specs and cost rows go with the product (cascade), so do the supplier links.
  const products = await prisma.product.deleteMany({
    where: { sku: { startsWith: SKU_PREFIX } },
  });
  const supplier = await prisma.supplier.findFirst({
    where: { name: SUPPLIER },
  });
  if (supplier) {
    const used = await prisma.product.count({
      where: { supplierId: supplier.id },
    });
    if (used === 0)
      await prisma.supplier
        .delete({ where: { id: supplier.id } })
        .catch(() => undefined);
  }
  if (!opts.quiet) {
    console.log(
      `Ofertat demo removed (${products.count} products, ${ids.length} recipes).`,
    );
  }
}

if (require.main === module) {
  const prisma = new PrismaClient();
  const run = process.argv.includes('--remove') ? remove : create;
  run(prisma)
    .catch((error) => {
      console.error(error instanceof Error ? error.message : error);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}

export { create as seedOfertatDemo, remove as removeOfertatDemo };
