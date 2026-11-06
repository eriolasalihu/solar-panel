// Demo data for the Stock module: two warehouses, the suppliers, 9 products
// with their stock profiles and an initial IN movement each, and one
// container on the way from China. No users and no requests are created.
//
// Run: npx ts-node prisma/seeds/seed-stock-demo.ts
// Safe to run again: warehouses and suppliers are matched by name, products
// whose SKU already exists are skipped, and the shipment is only created if
// none with its name exists.

import {
  PrismaClient,
  ProductCategory,
  StockMovementType,
  StockUnit,
} from '@prisma/client';
import { format, subDays } from 'date-fns';

const prisma = new PrismaClient();

const NOTE = 'Të dhëna shembull';

const WAREHOUSES = ['Depo A', 'Depo B'];

const SUPPLIERS = [
  { name: 'Prodhues paneli', country: 'Kinë' },
  { name: 'Prodhues invertori', country: 'Kinë' },
  { name: 'Prodhues baterie', country: 'Kinë' },
  { name: 'Prodhues konstruksioni', country: 'Kinë' },
  { name: 'Prodhues kabllosh', country: 'Kinë' },
  { name: 'Prodhues aksesorësh', country: 'Kinë' },
  { name: 'Furnitor vendor', country: 'Kosovë' },
];

interface DemoProduct {
  sku: string;
  name: string;
  category: ProductCategory;
  unit: StockUnit;
  powerWatts?: number;
  inStock: number;
  minQuantity: number;
  warehouse: string;
  location: string;
  packaging?: string;
  storageNote?: string;
  supplier: string;
  unitCost: number;
  salePrice: number;
  daysAgo: number; // when the initial stock arrived
  specs: [string, string][];
}

const PRODUCTS: DemoProduct[] = [
  {
    sku: 'PNL-550',
    name: 'Panel solar monokristalor 550 W',
    category: ProductCategory.PANEL,
    unit: StockUnit.PIECE,
    powerWatts: 550,
    inStock: 486,
    minQuantity: 200,
    warehouse: 'Depo A',
    location: 'Rreshti 1–4',
    packaging: 'Paletë me 36 copë',
    supplier: 'Prodhues paneli',
    unitCost: 92,
    salePrice: 135,
    daysAgo: 34,
    specs: [
      ['Fuqia', '550 W'],
      ['Teknologjia', 'Monokristalor, half-cut'],
      ['Efikasiteti', 'rreth 21%'],
      ['Dimensionet', '2278 × 1134 × 35 mm'],
      ['Pesha', 'rreth 28 kg'],
      ['Garancia', '12 vjet produkt / 25 vjet performancë'],
    ],
  },
  {
    sku: 'PNL-580B',
    name: 'Panel solar bifacial 580 W',
    category: ProductCategory.PANEL,
    unit: StockUnit.PIECE,
    powerWatts: 580,
    inStock: 72,
    minQuantity: 100,
    warehouse: 'Depo A',
    location: 'Rreshti 5',
    packaging: 'Paletë me 36 copë',
    supplier: 'Prodhues paneli',
    unitCost: 108,
    salePrice: 158,
    daysAgo: 34,
    specs: [
      ['Fuqia', '580 W'],
      ['Teknologjia', 'Bifacial, xham-xham'],
      ['Efikasiteti', 'rreth 22%'],
      ['Dimensionet', '2278 × 1134 × 30 mm'],
      ['Pesha', 'rreth 32 kg'],
      ['Përdorimi', 'Çati të sheshta, toka, carport'],
    ],
  },
  {
    sku: 'INV-H10',
    name: 'Invertor hibrid 10 kW, trefazor',
    category: ProductCategory.INVERTER,
    unit: StockUnit.PIECE,
    powerWatts: 10_000,
    inStock: 14,
    minQuantity: 5,
    warehouse: 'Depo B',
    location: 'Rafti 2',
    packaging: 'Kuti individuale',
    supplier: 'Prodhues invertori',
    unitCost: 1150,
    salePrice: 1590,
    daysAgo: 27,
    specs: [
      ['Fuqia nominale', '10 kW AC'],
      ['Faza', 'Trefazor 400 V'],
      ['MPPT', '2 hyrje'],
      ['Bateria', 'LiFePO4, 48 V'],
      ['Monitorimi', 'WiFi + aplikacion'],
      ['Mbrojtja', 'IP65 · Garancia 5 vjet'],
    ],
  },
  {
    sku: 'INV-G50',
    name: 'Invertor on-grid 50 kW, trefazor',
    category: ProductCategory.INVERTER,
    unit: StockUnit.PIECE,
    powerWatts: 50_000,
    inStock: 3,
    minQuantity: 2,
    warehouse: 'Depo B',
    location: 'Rafti 1',
    packaging: 'Kuti individuale',
    supplier: 'Prodhues invertori',
    unitCost: 3200,
    salePrice: 4350,
    daysAgo: 27,
    specs: [
      ['Fuqia nominale', '50 kW AC'],
      ['Faza', 'Trefazor 400 V'],
      ['MPPT', '4 hyrje'],
      ['Përdorimi', 'Objekte biznesi dhe industriale'],
      ['Monitorimi', 'WiFi / Ethernet'],
      ['Mbrojtja', 'IP66 · Garancia 5 vjet'],
    ],
  },
  {
    sku: 'BAT-10',
    name: 'Bateri LiFePO4 10 kWh',
    category: ProductCategory.BATTERY,
    unit: StockUnit.PIECE,
    inStock: 9,
    minQuantity: 4,
    warehouse: 'Depo B',
    location: 'Dyshemeja, zona 3',
    storageNote: 'Mos e ruaj nën 0 °C',
    supplier: 'Prodhues baterie',
    unitCost: 1900,
    salePrice: 2650,
    daysAgo: 24,
    specs: [
      ['Kapaciteti', '10 kWh'],
      ['Tensioni', '51,2 V'],
      ['Ciklet', 'rreth 6000'],
      ['Montimi', 'Në mur ose në raft'],
      ['Pesha', 'rreth 90 kg'],
      ['Garancia', '10 vjet'],
    ],
  },
  {
    sku: 'KON-PJ4',
    name: 'Konstruksion alumini, çati e pjerrët',
    category: ProductCategory.MOUNTING,
    unit: StockUnit.SET,
    inStock: 85,
    minQuantity: 40,
    warehouse: 'Depo A',
    location: 'Muri lindor',
    packaging: 'Kuti për set',
    supplier: 'Prodhues konstruksioni',
    unitCost: 118,
    salePrice: 175,
    daysAgo: 30,
    specs: [
      ['Një set', 'Për 4 panele'],
      ['Përmban', 'Shina, kapëse fundore dhe të mesme, grepa'],
      ['Materiali', 'Alumin + inoks'],
      ['Për çati', 'Tjegulla, llamarinë'],
      ['Ngarkesa', 'Erë dhe borë sipas standardit'],
      ['Garancia', '10 vjet'],
    ],
  },
  {
    sku: 'KAB-6',
    name: 'Kabllo solare DC 6 mm²',
    category: ProductCategory.CABLE,
    unit: StockUnit.METER,
    inStock: 3200,
    minQuantity: 1000,
    warehouse: 'Depo B',
    location: 'Rafti 4',
    packaging: 'Rrotull me 500 m',
    supplier: 'Prodhues kabllosh',
    unitCost: 0.75,
    salePrice: 1.2,
    daysAgo: 30,
    specs: [
      ['Prerja', '6 mm²'],
      ['Tensioni', '1500 V DC'],
      ['Ngjyrat', 'E kuqe / e zezë'],
      ['Rezistenca', 'UV dhe ozon'],
      ['Temperatura', '−40 °C deri +90 °C'],
      ['Standardi', 'Kabllo solare H1Z2Z2-K'],
    ],
  },
  {
    sku: 'MC4',
    name: 'Konektorë MC4 (palë)',
    category: ProductCategory.OTHER,
    unit: StockUnit.PAIR,
    inStock: 640,
    minQuantity: 300,
    warehouse: 'Depo B',
    location: 'Sirtari 7',
    packaging: 'Qese me 50 palë',
    supplier: 'Prodhues aksesorësh',
    unitCost: 1.1,
    salePrice: 2.5,
    daysAgo: 30,
    specs: [
      ['Tensioni', '1000–1500 V DC'],
      ['Rryma', 'deri 30 A'],
      ['Mbrojtja', 'IP67'],
      ['Për kabllo', '4–6 mm²'],
      ['Përmban', 'Konektor mashkull + femër'],
      ['Vegla', 'Kërkon pinca MC4'],
    ],
  },
  {
    sku: 'KUT-DCAC',
    name: 'Kuti mbrojtëse DC/AC',
    category: ProductCategory.OTHER,
    unit: StockUnit.PIECE,
    inStock: 0,
    minQuantity: 4,
    warehouse: 'Depo B',
    location: 'Rafti 3',
    packaging: 'Kuti individuale',
    supplier: 'Furnitor vendor',
    unitCost: 85,
    salePrice: 140,
    daysAgo: 0,
    specs: [
      ['Përmban', 'Mbrojtje nga mbitensioni (SPD) DC dhe AC'],
      ['Siguresat', 'Për 2 stringje DC'],
      ['Ndërprerësi', 'Shkyçës DC + automat AC'],
      ['Mbrojtja', 'IP65'],
      ['Montimi', 'Në mur, pranë invertorit'],
      ['Për', 'Sisteme deri 15 kW'],
    ],
  },
];

const SHIPMENT = {
  name: "Kontejner 40' nga Kina",
  origin: 'Kinë',
  expectedAt: '2026-10-28',
  lines: [
    { sku: 'PNL-580B', quantity: 360 },
    { sku: 'INV-H10', quantity: 6 },
  ],
};

// DATE columns: UTC midnight of the calendar day.
const toDay = (value: string) => new Date(`${value}T00:00:00Z`);

async function main() {
  const created: string[] = [];
  const skipped: string[] = [];

  // Warehouses (unique by name).
  const warehouseIds = new Map<string, number>();
  for (const name of WAREHOUSES) {
    const existing = await prisma.warehouse.findUnique({ where: { name } });
    const warehouse =
      existing ?? (await prisma.warehouse.create({ data: { name } }));
    if (!existing) created.push(`Depo: ${name}`);
    warehouseIds.set(name, warehouse.id);
  }

  // Suppliers (matched by name, any case).
  const supplierIds = new Map<string, number>();
  for (const s of SUPPLIERS) {
    const existing = await prisma.supplier.findFirst({
      where: { name: { equals: s.name, mode: 'insensitive' } },
      orderBy: { id: 'asc' },
    });
    const supplier =
      existing ??
      (await prisma.supplier.create({
        data: { name: s.name, country: s.country },
      }));
    if (!existing) created.push(`Furnitor: ${s.name} (${s.country})`);
    supplierIds.set(s.name, supplier.id);
  }

  // Products with their initial IN movement, in one transaction each so the
  // ledger always matches stockQuantity.
  for (const p of PRODUCTS) {
    const exists = await prisma.product.findUnique({ where: { sku: p.sku } });
    if (exists) {
      skipped.push(`${p.sku} (ekziston)`);
      continue;
    }
    await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          sku: p.sku,
          name: p.name,
          category: p.category,
          unit: p.unit,
          powerWatts: p.powerWatts ?? null,
          unitCost: p.unitCost,
          salePrice: p.salePrice,
          stockQuantity: p.inStock,
          minQuantity: p.minQuantity,
          supplierId: supplierIds.get(p.supplier)!,
          warehouseId: warehouseIds.get(p.warehouse)!,
          location: p.location,
          packaging: p.packaging ?? null,
          storageNote: p.storageNote ?? null,
          specs: p.specs.map(([label, value]) => ({ label, value })),
          // The main supplier is also the first in the product's list.
          suppliers: { create: { supplierId: supplierIds.get(p.supplier)! } },
        },
      });
      if (p.inStock > 0) {
        await tx.stockMovement.create({
          data: {
            productId: product.id,
            type: StockMovementType.IN,
            quantity: p.inStock,
            balanceAfter: p.inStock,
            occurredAt: toDay(
              format(subDays(new Date(), p.daysAgo), 'yyyy-MM-dd'),
            ),
            note: NOTE,
          },
        });
      }
    });
    created.push(`Produkt: ${p.sku} ${p.name} (${p.inStock} në stok)`);
  }

  // The container on the way.
  const shipmentExists = await prisma.shipment.findFirst({
    where: { name: SHIPMENT.name },
  });
  if (shipmentExists) {
    skipped.push(`Dërgesa "${SHIPMENT.name}" (ekziston)`);
  } else {
    const products = await prisma.product.findMany({
      where: { sku: { in: SHIPMENT.lines.map((l) => l.sku) } },
      select: { id: true, sku: true },
    });
    const lines = SHIPMENT.lines.flatMap((l) => {
      const product = products.find((p) => p.sku === l.sku);
      return product ? [{ productId: product.id, quantity: l.quantity }] : [];
    });
    await prisma.shipment.create({
      data: {
        name: SHIPMENT.name,
        origin: SHIPMENT.origin,
        expectedAt: toDay(SHIPMENT.expectedAt),
        lines: { create: lines },
      },
    });
    created.push(
      `Dërgesa: ${SHIPMENT.name} (${lines.length} rreshta, arrin ${SHIPMENT.expectedAt})`,
    );
  }

  console.log(`U krijuan (${created.length}):`);
  for (const line of created) console.log(`  + ${line}`);
  if (skipped.length > 0) {
    console.log(`U anashkaluan (${skipped.length}):`);
    for (const line of skipped) console.log(`  - ${line}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
