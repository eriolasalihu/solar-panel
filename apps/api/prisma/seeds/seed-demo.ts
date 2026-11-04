// DEMO data for the client presentation: Pasqyra, Projektet (9 stages),
// Inxhinieri (7 phases), Stoku, Struktura e kompanisë, Profili.
//
//   npm run seed:demo                          create (or recreate) the demo
//   npm run seed:demo:remove                   remove everything it created
//   npm run seed:demo:remove -- --dry-run      only print what would be removed
//
// How it works
// - The app itself does the work: the script boots the Nest application
//   context and calls the same services the API uses (projects and stage
//   changes, checklists, stock requests / approve / issue, shipments, the
//   calculator, field reports, files, invoices). So the ledger matches the
//   stock, reservations are approved requests, project.phase follows the
//   stage and every project has the 9 checklists.
// - Every action is a "step" with the moment it should have happened
//   (relative to today, Kosovo time). Steps run in time order; right after a
//   step, every row it created or changed is moved back to that moment
//   (createdAt, decidedAt, doneAt, …), scoped to the demo rows only.
// - Running it again removes the previous demo and creates it fresh, so the
//   dates are always current (no duplicates).
// - Product photos: openly licensed pictures from Wikimedia Commons in
//   prisma/demo-assets/products (credits.json: sku -> file, author, licence,
//   source; ATTRIBUTION.md). They are stored like an upload from the app
//   (content check, UPLOADS_DIR/products/{id}/) with the credit line.
//
// What is "demo" (and the only thing removal touches)
// - users and employees with an e-mail ending in @demo.acesolar.local
// - the ids in the manifest (UPLOADS_DIR/.demo-seed-manifest.json, written
//   while creating): partners, projects, products (with their movements,
//   requests, shipment lines and photos), shipments, warehouses and suppliers it
//   created, roles, calculations, Eriola's demo notifications, the files,
//   and the calculator settings as they were before
// - without a manifest (lost, or a failed first run): the fixed names in
//   this file (client names, project titles, SKUs, roles, shipment names)
// Existing data (Eriola's user, Edon, Blerta, their roles, the
// existing partner, supplier, products and requests) is never changed.
//
// Field execution ("Puna në terren"): the ground-mounted "Parku solar,
// Gjakovë" with its field plan (blocks A + B, 576 posts), the contractor
// "NdërTech Sh.p.k.", the field worker Bekim Krasniqi (phone + PIN, printed
// at the end) and ~8 working days of daily reports through the same
// services as the app (submit as the worker, approve/return as Rroni).

process.env.TZ = 'Europe/Belgrade';
// The 17:00 report reminder must not run inside the script.
process.env.FIELD_REMINDERS = 'off';

import 'reflect-metadata';
import { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import {
  CalendarCategory,
  ChecklistState,
  DamageLocation,
  FieldPhaseKey,
  DamageStatus,
  DependencyType,
  Department,
  GridConnection,
  IssueStatus,
  LeadSource,
  LeadStatus,
  PartnerType,
  PaymentMethod,
  Prisma,
  ProductCategory,
  ProjectEventKind,
  ProjectEventStatus,
  ProjectFileKind,
  ProjectStage,
  RoofType,
  SiteType,
  StockRole,
  StockUnit,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomBytes, randomUUID } from 'crypto';
import { addDays, format, parseISO } from 'date-fns';
import { existsSync, readFileSync } from 'fs';
import { unlink, writeFile } from 'fs/promises';
import { join } from 'path';
import PDFDocument from 'pdfkit';
import { deflateSync } from 'zlib';
import { AppModule } from '../../src/app.module';
import { STAGE_BY_KEY } from '../../src/common/phases';
import { CalendarService } from '../../src/modules/calendar/calendar.service';
import { CompanyService } from '../../src/modules/company/company.service';
import { CalculationsService } from '../../src/modules/engineer/calculations.service';
import { EngineerStockService } from '../../src/modules/engineer/engineer-stock.service';
import { EngineerService } from '../../src/modules/engineer/engineer.service';
import { FieldReportsService } from '../../src/modules/field/field-reports.service';
import { FieldWorkersService } from '../../src/modules/field/field-workers.service';
import { FieldService } from '../../src/modules/field/field.service';
import {
  addWorkingDays,
  isWorkingDay,
} from '../../src/modules/field/field-progress';
import { FinanceService } from '../../src/modules/finance/finance.service';
import { LeadsService } from '../../src/modules/leads/leads.service';
import { PartnersService } from '../../src/modules/partners/partners.service';
import { PrismaService } from '../../src/database/prisma.service';
import { ProductsService } from '../../src/modules/products/products.service';
import { ProjectFilesStorage } from '../../src/integrations/storage/project-files.storage';
import { ProjectWorkService } from '../../src/modules/projects/project-work.service';
import { ProjectsService } from '../../src/modules/projects/projects.service';
import { DamageService } from '../../src/modules/stock/damage.service';
import { ProductImagesService } from '../../src/modules/stock/product-images.service';
import { ShipmentsService } from '../../src/modules/stock/shipments.service';
import { StockRequestsService } from '../../src/modules/stock/stock-requests.service';
import { StockService } from '../../src/modules/stock/stock.service';
import { today } from '../../src/modules/stock/stock.utils';
import { WorkService } from '../../src/modules/work/work.service';

// ---------------------------------------------------------------------------
// Fixed demo keys
// ---------------------------------------------------------------------------

const DEMO_DOMAIN = '@demo.acesolar.local';
const MANIFEST_NAME = '.demo-seed-manifest.json';
/**
 * Eriola: the existing admin login. Read only; never changed. Another login
 * can play her: DEMO_ADMIN_EMAIL=diti@diti.com npm run seed:demo (main()).
 * Without one, and with no user 3, the first active administrator does.
 */
let ADMIN_USER_ID = 3;

const SUPPLIERS = [
  { key: 'panel', name: 'Prodhues paneli', country: 'Kinë' },
  { key: 'inverter', name: 'Prodhues invertori', country: 'Kinë' },
  { key: 'battery', name: 'Prodhues baterie', country: 'Kinë' },
  { key: 'mounting', name: 'Prodhues konstruksioni', country: 'Kinë' },
  { key: 'cable', name: 'Prodhues kabllosh', country: 'Kinë' },
  { key: 'accessory', name: 'Prodhues aksesorësh', country: 'Kinë' },
  { key: 'local', name: 'Furnitor vendor', country: 'Kosovë' },
] as const;
type SupplierKey = (typeof SUPPLIERS)[number]['key'];

const WAREHOUSES = ['Depo A', 'Depo B'];

interface DemoProduct {
  sku: string;
  name: string;
  category: ProductCategory;
  unit: StockUnit;
  powerWatts?: number;
  /** "Sasia fillestare" (the opening count, ~10 weeks ago). */
  opening: number;
  minQuantity: number;
  warehouse: string;
  location: string;
  packaging?: string;
  storageNote?: string;
  supplier: SupplierKey;
  unitCost: number;
  salePrice: number;
  vocVolts?: number;
  maxDcVolts?: number;
  areaM2?: number;
  specs: [string, string][];
}

// prisma/seeds/seed-stock-demo.ts, with the calculator fields and the frontend
// demo catalog's prices (sale ≈ +25 %). Openings are chosen so that, after
// the movements below, the stock is what the Stoku PDF shows.
// The 580 W name keeps the 550 W panel first in the catalog (sorted by
// name), so "Kalkulo" starts with it like the PDF's example.
const DEMO_PRODUCTS: DemoProduct[] = [
  {
    sku: 'PNL-550',
    name: 'Panel solar monokristalor 550 W',
    category: ProductCategory.PANEL,
    unit: StockUnit.PIECE,
    powerWatts: 550,
    opening: 458,
    minQuantity: 200,
    warehouse: 'Depo A',
    location: 'Rreshti 1–4',
    packaging: 'Paletë me 36 copë',
    supplier: 'panel',
    unitCost: 95,
    salePrice: 119,
    vocVolts: 49.5,
    areaM2: 2.6,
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
    name: 'Panel solar monokristalor bifacial 580 W',
    category: ProductCategory.PANEL,
    unit: StockUnit.PIECE,
    powerWatts: 580,
    opening: 0,
    minQuantity: 100,
    warehouse: 'Depo A',
    location: 'Rreshti 5',
    packaging: 'Paletë me 36 copë',
    supplier: 'panel',
    unitCost: 110,
    salePrice: 138,
    vocVolts: 51.2,
    areaM2: 2.6,
    specs: [
      ['Fuqia', '580 W'],
      ['Teknologjia', 'Bifacial, xham-xham'],
      ['Efikasiteti', 'rreth 22%'],
      ['Dimensionet', '2278 × 1134 × 30 mm'],
      ['Pesha', 'rreth 32 kg'],
      ['Përdorimi', 'Çati të sheshta, toka, carport'],
    ],
  },
  inverter('INV-G3', 'Invertor on-grid 3 kW, njëfazor', 3, 6, 2, 650, 815, [
    ['Fuqia nominale', '3 kW AC'],
    ['Faza', 'Njëfazor 230 V'],
    ['MPPT', '1 hyrje'],
    ['Përdorimi', 'Shtëpi të vogla'],
    ['Monitorimi', 'WiFi + aplikacion'],
    ['Mbrojtja', 'IP65 · Garancia 5 vjet'],
  ]),
  inverter('INV-G5', 'Invertor on-grid 5 kW, njëfazor', 5, 8, 2, 850, 1065, [
    ['Fuqia nominale', '5 kW AC'],
    ['Faza', 'Njëfazor 230 V'],
    ['MPPT', '2 hyrje'],
    ['Përdorimi', 'Shtëpi'],
    ['Monitorimi', 'WiFi + aplikacion'],
    ['Mbrojtja', 'IP65 · Garancia 5 vjet'],
  ]),
  inverter('INV-G6', 'Invertor on-grid 6 kW, trefazor', 6, 5, 2, 950, 1190, [
    ['Fuqia nominale', '6 kW AC'],
    ['Faza', 'Trefazor 400 V'],
    ['MPPT', '2 hyrje'],
    ['Përdorimi', 'Shtëpi dhe biznese të vogla'],
    ['Monitorimi', 'WiFi + aplikacion'],
    ['Mbrojtja', 'IP65 · Garancia 5 vjet'],
  ]),
  inverter('INV-G8', 'Invertor on-grid 8 kW, trefazor', 8, 4, 2, 1150, 1440, [
    ['Fuqia nominale', '8 kW AC'],
    ['Faza', 'Trefazor 400 V'],
    ['MPPT', '2 hyrje'],
    ['Përdorimi', 'Shtëpi dhe biznese të vogla'],
    ['Monitorimi', 'WiFi + aplikacion'],
    ['Mbrojtja', 'IP65 · Garancia 5 vjet'],
  ]),
  {
    ...inverter(
      'INV-H10',
      'Invertor hibrid 10 kW, trefazor',
      10,
      16, // one more than the PDF: a faulty one goes back (damage report c)
      5,
      1400,
      1750,
      [
        ['Fuqia nominale', '10 kW AC'],
        ['Faza', 'Trefazor 400 V'],
        ['MPPT', '2 hyrje'],
        ['Bateria', 'LiFePO4, 48 V'],
        ['Monitorimi', 'WiFi + aplikacion'],
        ['Mbrojtja', 'IP65 · Garancia 5 vjet'],
      ],
    ),
    location: 'Rafti 2',
  },
  {
    ...inverter(
      'INV-G50',
      'Invertor on-grid 50 kW, trefazor',
      50,
      2,
      2,
      3200,
      4000,
      [
        ['Fuqia nominale', '50 kW AC'],
        ['Faza', 'Trefazor 400 V'],
        ['MPPT', '4 hyrje'],
        ['Përdorimi', 'Objekte biznesi dhe industriale'],
        ['Monitorimi', 'WiFi / Ethernet'],
        ['Mbrojtja', 'IP66 · Garancia 5 vjet'],
      ],
    ),
    location: 'Rafti 1',
  },
  {
    sku: 'BAT-10',
    name: 'Bateri LiFePO4 10 kWh',
    category: ProductCategory.BATTERY,
    unit: StockUnit.PIECE,
    opening: 2,
    minQuantity: 4,
    warehouse: 'Depo B',
    location: 'Dyshemeja, zona 3',
    storageNote: 'Mos e ruaj nën 0 °C',
    supplier: 'battery',
    unitCost: 1900,
    salePrice: 2380,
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
    opening: 109,
    minQuantity: 40,
    warehouse: 'Depo A',
    location: 'Muri lindor',
    packaging: 'Kuti për set',
    supplier: 'mounting',
    unitCost: 38,
    salePrice: 48,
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
    opening: 780,
    minQuantity: 1000,
    warehouse: 'Depo B',
    location: 'Rafti 4',
    packaging: 'Rrotull me 500 m',
    supplier: 'cable',
    unitCost: 0.9,
    salePrice: 1.15,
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
    opening: 150,
    minQuantity: 300,
    warehouse: 'Depo B',
    location: 'Sirtari 7',
    packaging: 'Qese me 50 palë',
    supplier: 'accessory',
    unitCost: 1.1,
    salePrice: 1.4,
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
    opening: 0,
    minQuantity: 4,
    warehouse: 'Depo B',
    location: 'Rafti 3',
    packaging: 'Kuti individuale',
    supplier: 'local',
    unitCost: 85,
    salePrice: 110,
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

function inverter(
  sku: string,
  name: string,
  kw: number,
  opening: number,
  minQuantity: number,
  unitCost: number,
  salePrice: number,
  specs: [string, string][],
): DemoProduct {
  return {
    sku,
    name,
    category: ProductCategory.INVERTER,
    unit: StockUnit.PIECE,
    powerWatts: kw * 1000,
    opening,
    minQuantity,
    warehouse: 'Depo B',
    location: 'Rafti 2',
    packaging: 'Kuti individuale',
    supplier: 'inverter',
    unitCost,
    salePrice,
    maxDcVolts: 1000,
    specs,
  };
}

const DEMO_SKUS = DEMO_PRODUCTS.map((p) => p.sku);

// Product photos (see the top of the file). Only read as bytes: the storage
// checks the content like any upload.
const PHOTO_DIR = join(__dirname, 'demo-assets', 'products');
interface PhotoCredit {
  file: string;
  author: string;
  license: string;
  source: string;
}
function readPhotoCredits(): Record<string, PhotoCredit> {
  const path = join(PHOTO_DIR, 'credits.json');
  if (!existsSync(path)) return {};
  return JSON.parse(readFileSync(path, 'utf8')) as Record<string, PhotoCredit>;
}
const readableUrl = (url: string) => {
  try {
    return decodeURI(url); // "File:%C3%9Cber…" -> "File:Über…"
  } catch {
    return url;
  }
};
const photoCredit = (c: PhotoCredit) =>
  `Foto: ${c.author} · ${c.license} · ${readableUrl(c.source)}`;
const PHOTO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
};
/** UPLOADS_DIR-relative folder of a product's photos. */
const productPhotoDir = (productId: number) => `products/${productId}`;

const SHIPMENT_IN_TRANSIT = "Kontejner 40' nga Kina";
const SHIPMENT_SPLIT = "Kontejner 20' nga Kina · panele dhe konstruksion";
const SHIPMENT_TO_SITE = 'Invertorë direkt për kantinën';
const SHIPMENT_TO_PARK = 'Panele direkt për parkun solar';
const SHIPMENT_NAMES = [
  "Kontejner 20' nga Kina · invertorë dhe kabllo",
  "Kontejner 40' nga Kina · panele 550 W",
  SHIPMENT_IN_TRANSIT,
  SHIPMENT_SPLIT,
  SHIPMENT_TO_SITE,
  SHIPMENT_TO_PARK,
];

const PEOPLE = {
  rroni: {
    fullName: 'Rroni',
    email: `rroni${DEMO_DOMAIN}`,
    phone: '+383 44 210 310',
    department: Department.OPERATIONS,
    role: 'Inxhinier',
    responsibilities:
      'Vizitat në terren, kalkulimi dhe ofertat, mbikëqyrja e instalimeve, kërkesat për material.',
  },
  agoni: {
    fullName: 'Agoni',
    email: `agoni${DEMO_DOMAIN}`,
    phone: '+383 44 210 320',
    department: Department.OPERATIONS,
    role: 'Teknik montimi',
    responsibilities:
      'Montimi i konstruksionit, paneleve dhe invertorëve; raportet nga terreni.',
  },
  besi: {
    fullName: 'Besi',
    email: `besi${DEMO_DOMAIN}`,
    phone: '+383 44 210 330',
    department: Department.PROCUREMENT,
    role: 'Menaxher i stokut',
    responsibilities:
      'Miraton kërkesat për material, regjistron mallin që hyn, inventari në fillim të muajit.',
  },
  arta: {
    fullName: 'Arta',
    email: `arta${DEMO_DOMAIN}`,
    phone: '+383 44 210 350',
    department: Department.FINANCE,
    role: 'Kontabiliste',
    responsibilities:
      'Faturat dhe pagesat; ndjek stokun dhe projektet pa i ndryshuar.',
  },
  vigan: {
    fullName: 'Vigan',
    email: `vigan${DEMO_DOMAIN}`,
    phone: '+383 44 210 340',
    department: Department.MANAGEMENT,
    role: 'Pronar',
    responsibilities:
      'Pronar bashkë me Edonin; mbikëqyr të gjitha projektet, afatet dhe ekipet; miraton ofertat mbi kufi.',
  },
};
type PersonKey = keyof typeof PEOPLE;

/** The field worker of the subcontractor (logs in with phone + PIN; demo only). */
const FIELD_WORKER = {
  fullName: 'Bekim Krasniqi',
  email: `bekim.krasniqi${DEMO_DOMAIN}`,
  phone: '+38344111222',
  pin: '2580',
};
const CONTRACTOR_NAME = 'NdërTech Sh.p.k.';

/** Demo logins (nobody logs in as them: the password hash is of random bytes). */
const LOGINS: { person: PersonKey; stockRole: StockRole }[] = [
  { person: 'rroni', stockRole: StockRole.REQUESTER },
  { person: 'besi', stockRole: StockRole.MANAGER },
  // Agoni writes field reports; a report needs an author login.
  { person: 'agoni', stockRole: StockRole.REQUESTER },
  // Finance follows stock and projects without changing them.
  { person: 'arta', stockRole: StockRole.VIEWER },
];

/** New roles only: the 8 existing roles and their holders stay as they are. */
const ROLES: { name: string; description: string; holder: PersonKey }[] = [
  {
    name: 'Inxhinieri i terrenit',
    description: 'Vizitat, kalkulimi, ofertat dhe mbikëqyrja e instalimeve',
    holder: 'rroni',
  },
  {
    name: 'Montimi në terren',
    description: 'Konstruksioni, panelet, invertorët dhe raportet nga terreni',
    holder: 'agoni',
  },
  {
    name: 'Menaxhimi i stokut',
    description: 'Kërkesat për material, hyrjet në depo, inventari mujor',
    holder: 'besi',
  },
  {
    name: 'Menaxheri operativ',
    description: 'Të gjitha projektet, afatet dhe ekipet',
    holder: 'vigan',
  },
];

const PARTNERS = {
  peje: {
    name: 'Shkolla private «Dituria»',
    type: PartnerType.BUSINESS,
    contactName: 'Drejtori i shkollës',
    phone: '+383 49 512 404',
    city: 'Pejë',
  },
  mitrovice: {
    name: 'Karburanti «Ibri Petrol»',
    type: PartnerType.BUSINESS,
    contactName: 'Pronari',
    phone: '+383 44 731 208',
    city: 'Mitrovicë',
  },
  podujeve: {
    name: 'Arben Krasniqi',
    type: PartnerType.RESIDENTIAL,
    phone: '+383 45 318 552',
    city: 'Podujevë',
  },
  ferizaj: {
    name: 'Fabrika e mobiljeve «Druri»',
    type: PartnerType.BUSINESS,
    contactName: 'Menaxheri teknik',
    phone: '+383 44 905 117',
    city: 'Ferizaj',
  },
  fushe: {
    name: 'Liridon Gashi',
    type: PartnerType.RESIDENTIAL,
    phone: '+383 49 266 913',
    city: 'Fushë Kosovë',
  },
  prizren: {
    name: 'Restorant «Te Ura»',
    type: PartnerType.BUSINESS,
    contactName: 'Pronarja',
    phone: '+383 44 640 375',
    city: 'Prizren',
  },
  prishtine: {
    name: 'Qendra tregtare «Veriu»',
    type: PartnerType.BUSINESS,
    contactName: 'Menaxheri i objektit',
    phone: '+383 44 118 290',
    city: 'Prishtinë',
  },
  gjilan: {
    name: 'Valbona Berisha',
    type: PartnerType.RESIDENTIAL,
    phone: '+383 45 702 184',
    city: 'Gjilan',
  },
  lipjan: {
    name: 'Ferma «Fusha e Gjelbër»',
    type: PartnerType.BUSINESS,
    contactName: 'Pronari i fermës',
    phone: '+383 44 377 605',
    city: 'Lipjan',
  },
  decan: {
    name: 'Hotel «Bjeshka»',
    type: PartnerType.BUSINESS,
    contactName: 'Menaxherja e hotelit',
    phone: '+383 49 455 120',
    city: 'Deçan',
  },
  vushtrri: {
    name: 'Blerim Hoxha',
    type: PartnerType.RESIDENTIAL,
    phone: '+383 44 588 017',
    city: 'Vushtrri',
  },
  suhareke: {
    name: 'Kantina «Rrushi i Artë»',
    type: PartnerType.BUSINESS,
    contactName: 'Pronari i kantinës',
    phone: '+383 44 270 931',
    city: 'Suharekë',
  },
  gjakove: {
    name: 'Agro Energji Sh.p.k.',
    type: PartnerType.BUSINESS,
    contactName: 'Drejtori teknik',
    phone: '+383 44 862 410',
    city: 'Gjakovë',
  },
};
type ProjectKey = keyof typeof PARTNERS;

const TITLES: Record<ProjectKey, string> = {
  peje: 'Shkollë private, Pejë',
  mitrovice: 'Pikë karburanti, Mitrovicë',
  podujeve: 'Shtëpi private, Podujevë',
  ferizaj: 'Fabrika, Ferizaj',
  fushe: 'Shtëpi private, Fushë Kosovë',
  prizren: 'Restorant, Prizren',
  prishtine: 'Hala tregtare, Prishtinë',
  gjilan: 'Shtëpi private, Gjilan',
  lipjan: 'Ferma solare, Lipjan',
  decan: 'Hotel, Deçan',
  vushtrri: 'Shtëpi private, Vushtrri',
  suhareke: 'Kantina e verës, Suharekë',
  gjakove: 'Parku solar, Gjakovë',
};

// ---------------------------------------------------------------------------
// Dates (relative to today on Kosovo time)
// ---------------------------------------------------------------------------

const TODAY = today();
/** "yyyy-MM-dd", n days from today. */
const dayStr = (n: number) => format(addDays(parseISO(TODAY), n), 'yyyy-MM-dd');
/** A moment n days from today at HH:mm, Kosovo time. */
const at = (n: number, hm = '09:00') => new Date(`${dayStr(n)}T${hm}:00`);
const kosovoDay = (d: Date) => format(d, 'yyyy-MM-dd');
const toDbDay = (value: string) => new Date(`${value}T00:00:00Z`);
const dm = (n: number) => format(parseISO(dayStr(n)), 'dd.MM');

// ---------------------------------------------------------------------------
// Manifest
// ---------------------------------------------------------------------------

interface Manifest {
  version: 1;
  createdAt: string;
  today: string;
  users: number[];
  employees: number[];
  roles: number[];
  partners: number[];
  projects: number[];
  products: number[];
  warehouses: number[];
  suppliers: number[];
  shipments: number[];
  calculations: number[];
  /** Field execution: the demo contractor(s). Older manifests lack it. */
  contractors?: number[];
  /** Eriola's demo notifications (the demo users' own go with them). */
  notifications: number[];
  /** Leads, meetings and calendar entries. Older manifests lack them. */
  leads?: number[];
  meetings?: number[];
  calendarEntries?: number[];
  /** Files written under the uploads root (relative paths). */
  files: string[];
  /** The calculator settings before the demo set cable/mounting. */
  settings: {
    existed: boolean;
    data: Prisma.JsonValue | null;
    updatedById: number | null;
  } | null;
}

const emptyManifest = (): Manifest => ({
  version: 1,
  createdAt: new Date().toISOString(),
  today: TODAY,
  users: [],
  employees: [],
  roles: [],
  partners: [],
  projects: [],
  products: [],
  warehouses: [],
  suppliers: [],
  shipments: [],
  calculations: [],
  contractors: [],
  notifications: [],
  leads: [],
  meetings: [],
  calendarEntries: [],
  files: [],
  settings: null,
});

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

class Ctx {
  readonly prisma: PrismaService;
  readonly projects: ProjectsService;
  readonly work: ProjectWorkService;
  readonly engineer: EngineerService;
  readonly calcs: CalculationsService;
  readonly engineerStock: EngineerStockService;
  readonly requests: StockRequestsService;
  readonly shipments: ShipmentsService;
  readonly stock: StockService;
  readonly products: ProductsService;
  readonly partners: PartnersService;
  readonly company: CompanyService;
  readonly workService: WorkService;
  readonly finance: FinanceService;
  readonly storage: ProjectFilesStorage;
  readonly productImages: ProductImagesService;
  readonly damage: DamageService;
  readonly field: FieldService;
  readonly fieldReports: FieldReportsService;
  readonly fieldWorkers: FieldWorkersService;
  readonly leads: LeadsService;
  readonly calendar: CalendarService;
  readonly manifestPath: string;
  manifest: Manifest = emptyManifest();

  constructor(app: INestApplicationContext) {
    this.prisma = app.get(PrismaService);
    this.projects = app.get(ProjectsService);
    this.work = app.get(ProjectWorkService);
    this.engineer = app.get(EngineerService);
    this.calcs = app.get(CalculationsService);
    this.engineerStock = app.get(EngineerStockService);
    this.requests = app.get(StockRequestsService);
    this.shipments = app.get(ShipmentsService);
    this.stock = app.get(StockService);
    this.products = app.get(ProductsService);
    this.partners = app.get(PartnersService);
    this.company = app.get(CompanyService);
    this.workService = app.get(WorkService);
    this.finance = app.get(FinanceService);
    this.storage = app.get(ProjectFilesStorage);
    this.productImages = app.get(ProductImagesService);
    this.damage = app.get(DamageService);
    this.field = app.get(FieldService);
    this.fieldReports = app.get(FieldReportsService);
    this.fieldWorkers = app.get(FieldWorkersService);
    this.leads = app.get(LeadsService);
    this.calendar = app.get(CalendarService);
    this.manifestPath = join(this.storage.root, MANIFEST_NAME);
  }

  readManifest(): Manifest | null {
    if (!existsSync(this.manifestPath)) return null;
    return JSON.parse(readFileSync(this.manifestPath, 'utf8')) as Manifest;
  }

  async saveManifest() {
    await writeFile(this.manifestPath, JSON.stringify(this.manifest, null, 2));
  }
}

// ---------------------------------------------------------------------------
// Small generated files: PNG photos and PDF documents
// ---------------------------------------------------------------------------

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf: Buffer) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const pngChunk = (type: string, data: Buffer) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};

/** A small "roof with solar panels" picture: sky, roof, a grid of panels. */
function demoPhoto(variant: number, panelsDone = 1): Buffer {
  const w = 480;
  const h = 360;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  const skyTop = [118 + variant * 6, 170 + variant * 3, 222];
  const skyBottom = [196, 220, 238];
  const horizon = 120 + variant * 8;
  const cols = 8;
  const rows = 3;
  const gridX = 48;
  const gridY = horizon + 40;
  const cellW = (w - 2 * gridX) / cols;
  const cellH = (h - gridY - 30) / rows;
  for (let y = 0; y < h; y++) {
    const row = y * (w * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < w; x++) {
      let rgb: number[];
      if (y < horizon) {
        const t = y / horizon;
        rgb = skyTop.map((c, i) => Math.round(c + (skyBottom[i] - c) * t));
      } else {
        // the roof: warm grey with a little texture
        const shade = 150 - ((x + y * 2) % 23) - variant * 4;
        rgb = [shade + 20, shade + 6, shade - 8];
        const gx = (x - gridX) / cellW;
        const gy = (y - gridY) / cellH;
        if (gx >= 0 && gx < cols && gy >= 0 && gy < rows) {
          const index = Math.floor(gy) * cols + Math.floor(gx);
          const edge =
            gx - Math.floor(gx) < 0.05 ||
            gy - Math.floor(gy) < 0.06 ||
            (Math.floor((gx % 1) * 6) !== Math.floor(((gx % 1) + 0.012) * 6) &&
              gy % 1 > 0.06);
          if (index < Math.round(cols * rows * panelsDone)) {
            rgb = edge ? [196, 206, 220] : [28 + variant * 3, 52, 98 + (y % 9)];
          } else if (edge) {
            rgb = [120, 128, 136]; // rails only
          }
        }
      }
      raw[row + 1 + x * 3] = rgb[0];
      raw[row + 2 + x * 3] = rgb[1];
      raw[row + 3 + x * 3] = rgb[2];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

/** A one-page A4 document in the app's PDF look (standard fonts). */
function demoPdf(
  title: string,
  subtitle: string,
  rows: [string, string][],
  paragraphs: string[],
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 56 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.fillColor('#B45309').fontSize(10).text('ACE SOLAR ENERGY');
    doc.moveDown(0.3);
    doc.fillColor('#111827').fontSize(20).text(title);
    doc.fillColor('#6B7280').fontSize(11).text(subtitle);
    doc.moveDown();
    doc.strokeColor('#E5E7EB').moveTo(56, doc.y).lineTo(539, doc.y).stroke();
    doc.moveDown();
    for (const [label, value] of rows) {
      const y = doc.y;
      doc.fillColor('#6B7280').fontSize(10).text(label, 56, y, { width: 170 });
      doc.fillColor('#111827').fontSize(10).text(value, 230, y, { width: 309 });
      doc.moveDown(0.4);
    }
    doc.moveDown();
    for (const p of paragraphs) {
      doc.fillColor('#111827').fontSize(10).text(p, 56, doc.y, { width: 483 });
      doc.moveDown(0.6);
    }
    doc.moveDown(2);
    doc
      .fillColor('#6B7280')
      .fontSize(8)
      .text('Dokument shembull për demonstrim · ACE Solar Energy', 56, doc.y);
    doc.end();
  });
}

/** Writes bytes where multer would and hands them to the app as an upload. */
async function upload(
  c: Ctx,
  bytes: Buffer,
  originalname: string,
  mimetype: string,
): Promise<Express.Multer.File> {
  const path = join(c.storage.tmpDir, randomUUID());
  await writeFile(path, bytes);
  return {
    fieldname: 'file',
    originalname,
    encoding: '7bit',
    mimetype,
    size: bytes.length,
    destination: c.storage.tmpDir,
    filename: path.split('/').pop()!,
    path,
    buffer: undefined as unknown as Buffer,
    stream: undefined as never,
  };
}

// ---------------------------------------------------------------------------
// Steps: actions in time order, each moved back to its moment
// ---------------------------------------------------------------------------

interface Step {
  at: Date;
  seq: number;
  label: string;
  run: () => Promise<void>;
}

class Timeline {
  private steps: Step[] = [];
  add(when: Date, label: string, run: () => Promise<void>) {
    this.steps.push({ at: when, seq: this.steps.length, label, run });
  }

  /**
   * Runs the steps oldest first. A step planned later than now (e.g. 09:12
   * when the script runs at 08:00) is placed just before now, in order.
   */
  async run(c: Ctx) {
    const cutoff = Date.now() - 5 * 60_000;
    const ordered = [...this.steps].sort(
      (a, b) => a.at.getTime() - b.at.getTime() || a.seq - b.seq,
    );
    let last = 0;
    for (const s of ordered) {
      let when = Math.min(s.at.getTime(), cutoff);
      if (when <= last) when = last + 1000;
      last = when;
      const start = new Date(Date.now() - 50);
      try {
        await s.run();
      } catch (error) {
        console.error(`\nHapi dështoi: ${s.label}`);
        throw error;
      }
      await backdate(c, start, new Date(when));
    }
    return ordered.length;
  }
}

type AnyDelegate = {
  updateMany: (args: { where: object; data: object }) => Promise<unknown>;
};

/** Sets each column touched since `start` to `when` (updatedAt last). */
async function shift(
  model: AnyDelegate,
  scope: object,
  cols: string[],
  start: Date,
  when: Date,
) {
  for (const col of cols) {
    await model.updateMany({
      where: { ...scope, [col]: { gte: start } },
      data: { [col]: when },
    });
  }
}

/** Moves every demo row created or changed since `start` back to `when`. */
async function backdate(c: Ctx, start: Date, when: Date) {
  const p = c.prisma;
  const m = c.manifest;
  const projectIds = { in: m.projects };
  const inProject = { projectId: projectIds };
  const productIds = { in: m.products };

  if (m.projects.length) {
    await shift(
      p.project,
      { id: projectIds },
      ['stageChangedAt', 'closedAt', 'createdAt', 'updatedAt'],
      start,
      when,
    );
    await shift(
      p.projectChecklistItem,
      inProject,
      ['doneAt', 'createdAt', 'updatedAt'],
      start,
      when,
    );
    await shift(p.projectActivity, inProject, ['createdAt'], start, when);
    await shift(p.phaseChange, inProject, ['changedAt'], start, when);
    await shift(
      p.projectEvent,
      inProject,
      ['createdAt', 'updatedAt'],
      start,
      when,
    );
    await shift(
      p.projectIssue,
      inProject,
      ['resolvedAt', 'createdAt', 'updatedAt'],
      start,
      when,
    );
    await shift(p.projectReport, inProject, ['createdAt'], start, when);
    await shift(p.projectFile, inProject, ['createdAt'], start, when);
    await shift(p.solarCalculation, inProject, ['createdAt'], start, when);
    await shift(p.invoice, inProject, ['createdAt', 'updatedAt'], start, when);
    await shift(p.payment, { invoice: inProject }, ['createdAt'], start, when);
    await shift(
      p.dependency,
      inProject,
      ['lastFollowUpAt', 'createdAt', 'updatedAt'],
      start,
      when,
    );
    await shift(p.followUp, { dependency: inProject }, ['sentAt'], start, when);
    await shift(p.task, inProject, ['createdAt', 'updatedAt'], start, when);
    // Field execution. A report's day follows the moment it was sent, and
    // so do the entries of its history written in this step.
    await shift(
      p.fieldPlan,
      inProject,
      ['createdAt', 'updatedAt'],
      start,
      when,
    );
    await shift(
      p.fieldPhase,
      inProject,
      ['startedAt', 'doneAt', 'createdAt', 'updatedAt'],
      start,
      when,
    );
    await shift(p.fieldSubphase, inProject, ['doneAt'], start, when);
    await shift(p.fieldCheck, inProject, ['doneAt'], start, when);
    await shift(p.fieldAssignment, inProject, ['createdAt'], start, when);
    const reports = await p.fieldReport.findMany({
      where: { ...inProject, updatedAt: { gte: start } },
      select: { id: true, createdAt: true, history: true },
    });
    for (const r of reports) {
      const history = (r.history as { at: string }[]).map((e) =>
        new Date(e.at) >= start ? { ...e, at: when.toISOString() } : e,
      );
      await p.fieldReport.update({
        where: { id: r.id },
        data: {
          history,
          ...(r.createdAt >= start && { date: toDbDay(kosovoDay(when)) }),
        },
      });
    }
    await shift(
      p.fieldReport,
      inProject,
      ['reviewedAt', 'createdAt', 'updatedAt'],
      start,
      when,
    );
    await shift(
      p.fieldReportFile,
      { report: inProject },
      ['createdAt'],
      start,
      when,
    );
  }
  if (m.contractors?.length) {
    await shift(
      p.contractor,
      { id: { in: m.contractors } },
      ['createdAt', 'updatedAt'],
      start,
      when,
    );
  }
  if (m.products.length) {
    await shift(
      p.stockRequest,
      { productId: productIds },
      ['decidedAt', 'issuedAt', 'cancelledAt', 'createdAt', 'updatedAt'],
      start,
      when,
    );
    await shift(
      p.damageReport,
      { productId: productIds },
      ['decidedAt', 'createdAt', 'updatedAt'],
      start,
      when,
    );
    await shift(
      p.damagePhoto,
      { report: { productId: productIds } },
      ['createdAt'],
      start,
      when,
    );
    // The ledger's date follows the moment too.
    await p.stockMovement.updateMany({
      where: { productId: productIds, createdAt: { gte: start } },
      data: { createdAt: when, occurredAt: toDbDay(kosovoDay(when)) },
    });
    await shift(
      p.product,
      { id: productIds },
      ['createdAt', 'updatedAt'],
      start,
      when,
    );
  }
  if (m.shipments.length) {
    await shift(
      p.shipment,
      { id: { in: m.shipments } },
      ['createdAt', 'updatedAt'],
      start,
      when,
    );
  }
  for (const [model, rows] of [
    [p.lead, m.leads],
    [p.meeting, m.meetings],
    [p.calendarEntry, m.calendarEntries],
  ] as const) {
    if (rows?.length) {
      await shift(
        model,
        { id: { in: rows } },
        ['createdAt', 'updatedAt'],
        start,
        when,
      );
    }
  }
  if (m.meetings?.length) {
    await shift(
      p.task,
      { meetingId: { in: m.meetings } },
      ['createdAt', 'updatedAt'],
      start,
      when,
    );
  }
  if (m.users.length) {
    await shift(
      p.notification,
      { userId: { in: m.users } },
      ['createdAt'],
      start,
      when,
    );
    await shift(
      p.user,
      { id: { in: m.users } },
      ['createdAt', 'updatedAt'],
      start,
      when,
    );
  }
  await shift(
    p.partner,
    { id: { in: m.partners } },
    ['createdAt', 'updatedAt'],
    start,
    when,
  );
  await shift(
    p.employee,
    { id: { in: m.employees } },
    ['createdAt', 'updatedAt'],
    start,
    when,
  );
  await shift(
    p.companyRole,
    { id: { in: m.roles } },
    ['createdAt', 'updatedAt'],
    start,
    when,
  );
  await shift(
    p.warehouse,
    { id: { in: m.warehouses } },
    ['createdAt', 'updatedAt'],
    start,
    when,
  );
  await shift(
    p.supplier,
    { id: { in: m.suppliers } },
    ['createdAt', 'updatedAt'],
    start,
    when,
  );
  if (m.settings) {
    await shift(p.engineerSettings, { id: 1 }, ['updatedAt'], start, when);
  }
}

// ---------------------------------------------------------------------------
// Create
// ---------------------------------------------------------------------------

interface Ids {
  users: Record<PersonKey | 'eriola' | 'bekim', number>;
  employees: Record<PersonKey | 'edon', number | null>;
  products: Record<string, number>;
  warehouses: Record<string, number>;
  suppliers: Record<SupplierKey, number>;
  projects: Record<ProjectKey, number>;
  calcs: Record<string, number>;
}

async function createDemo(c: Ctx) {
  const p = c.prisma;
  const runStart = new Date();
  const notificationMark =
    (await p.notification.aggregate({ _max: { id: true } }))._max.id ?? 0;
  c.manifest = emptyManifest();
  await c.saveManifest();

  const eriola = await p.user.findUnique({ where: { id: ADMIN_USER_ID } });
  if (!eriola)
    throw new Error(`Përdoruesi ${ADMIN_USER_ID} (Eriola) nuk u gjet`);
  const taken = await p.product.findMany({
    where: { sku: { in: DEMO_SKUS } },
    select: { sku: true },
  });
  if (taken.length) {
    throw new Error(
      `Këto SKU ekzistojnë tashmë dhe nuk janë demo: ${taken.map((t) => t.sku).join(', ')}`,
    );
  }
  const existingEmployee = async (name: string) =>
    (
      await p.employee.findFirst({
        where: { fullName: name },
        orderBy: { id: 'asc' },
      })
    )?.id ?? null;

  const ids: Ids = {
    users: { eriola: ADMIN_USER_ID } as Ids['users'],
    employees: {
      edon: await existingEmployee('Edon'),
    } as Ids['employees'],
    products: {},
    warehouses: {},
    suppliers: {} as Ids['suppliers'],
    projects: {} as Ids['projects'],
    calcs: {},
  };

  const t = new Timeline();
  const R = () => ids.users.rroni;
  const B = () => ids.users.besi;
  const A = () => ids.users.agoni;
  const E = ADMIN_USER_ID;
  const prod = (sku: string) => ids.products[sku];
  const proj = (key: ProjectKey) => ids.projects[key];

  // ---------- People, places, suppliers (≈ 4 months ago) ----------

  t.add(at(-120, '09:00'), 'Ekipi', async () => {
    for (const key of Object.keys(PEOPLE) as PersonKey[]) {
      const e = await c.company.createEmployee({ ...PEOPLE[key] });
      ids.employees[key] = e.id;
      c.manifest.employees.push(e.id);
    }
    for (const login of LOGINS) {
      const person = PEOPLE[login.person];
      const user = await p.user.create({
        data: {
          fullName: person.fullName,
          email: person.email,
          passwordHash: bcrypt.hashSync(randomBytes(32).toString('hex'), 10),
          employeeId: ids.employees[login.person],
          stockRole: login.stockRole,
        },
      });
      ids.users[login.person] = user.id;
      c.manifest.users.push(user.id);
    }
    for (const role of ROLES) {
      const created = await c.company.createRole({
        name: role.name,
        description: role.description,
        employeeId: ids.employees[role.holder],
      });
      c.manifest.roles.push(created.id);
    }
    for (const name of WAREHOUSES) {
      const existing = await p.warehouse.findUnique({ where: { name } });
      if (existing) {
        ids.warehouses[name] = existing.id;
      } else {
        const w = await p.warehouse.create({
          data: {
            name,
            notes:
              name === 'Depo A'
                ? 'Panele dhe konstruksione'
                : 'Invertorë, bateri, kabllo dhe aksesorë',
          },
        });
        ids.warehouses[name] = w.id;
        c.manifest.warehouses.push(w.id);
      }
    }
    for (const s of SUPPLIERS) {
      const existing = await p.supplier.findFirst({
        where: { name: { equals: s.name, mode: 'insensitive' } },
        orderBy: { id: 'asc' },
      });
      if (existing) {
        ids.suppliers[s.key] = existing.id;
      } else {
        const created = await p.supplier.create({
          data: { name: s.name, country: s.country },
        });
        ids.suppliers[s.key] = created.id;
        c.manifest.suppliers.push(created.id);
      }
    }
    await c.saveManifest();
  });

  // ---------- Products with the opening count (≈ 10 weeks ago) ----------

  t.add(at(-70, '10:00'), 'Produktet', async () => {
    for (const d of DEMO_PRODUCTS) {
      const created = await c.products.create(
        {
          name: d.name,
          sku: d.sku,
          category: d.category,
          powerWatts: d.powerWatts ?? null,
          unitCost: d.unitCost,
          salePrice: d.salePrice,
          stockQuantity: d.opening,
          supplierId: ids.suppliers[d.supplier],
        },
        B(),
      );
      ids.products[d.sku] = created.id;
      c.manifest.products.push(created.id);
      await c.stock.updateProfile(created.id, {
        unit: d.unit,
        minQuantity: d.minQuantity,
        warehouseId: ids.warehouses[d.warehouse],
        location: d.location,
        packaging: d.packaging ?? null,
        storageNote: d.storageNote ?? null,
        vocVolts: d.vocVolts ?? null,
        maxDcVolts: d.maxDcVolts ?? null,
        areaM2: d.areaM2 ?? null,
        specs: d.specs.map(([label, value]) => ({ label, value })),
      });
    }
    await c.saveManifest();
    // Photos, through the same storage as an upload from the app.
    const credits = readPhotoCredits();
    for (const d of DEMO_PRODUCTS) {
      const credit = credits[d.sku];
      if (!credit) continue; // no licensed photo: the app shows the icon
      const name = credit.file.replace(/[\\/]/g, '');
      const ext = name.split('.').pop()?.toLowerCase() ?? '';
      const file = await upload(
        c,
        readFileSync(join(PHOTO_DIR, name)),
        name,
        PHOTO_MIME[ext] ?? 'application/octet-stream',
      );
      await c.productImages.replace(prod(d.sku), file, photoCredit(credit));
    }
  });

  // Calculator settings: defaults, with the demo cable and mounting.
  t.add(at(-69, '11:00'), 'Cilësimet e kalkulimit', async () => {
    const row = await p.engineerSettings.findUnique({ where: { id: 1 } });
    c.manifest.settings = {
      existed: Boolean(row),
      data: row?.data ?? null,
      updatedById: row?.updatedById ?? null,
    };
    await c.saveManifest();
    const current = await c.engineerStock.settingsData();
    await c.engineerStock.saveSettings(
      {
        params: current.params,
        cityYields: current.cityYields,
        cableProductId: prod('KAB-6'),
        mountingProductId: prod('KON-PJ4'),
      },
      R(),
    );
  });

  // ---------- Goods arriving ----------

  const shipment = (
    name: string,
    supplier: SupplierKey,
    created: Date,
    expectedIn: number,
    receivedIn: number | null,
    lines: [string, number][],
    notes: string,
  ) => {
    const ref = { id: 0 };
    t.add(created, `Dërgesa ${name}`, async () => {
      const s = await c.shipments.create(
        {
          name,
          origin: 'Kinë',
          supplierId: ids.suppliers[supplier],
          expectedAt: dayStr(expectedIn),
          notes,
          lines: lines.map(([sku, quantity]) => ({
            productId: prod(sku),
            quantity,
          })),
        },
        B(),
      );
      ref.id = s.id;
      c.manifest.shipments.push(s.id);
      await c.saveManifest();
    });
    if (receivedIn !== null) {
      t.add(at(receivedIn, '11:30'), `Pranimi ${name}`, async () => {
        await c.shipments.receive(
          ref.id,
          { receivedAt: dayStr(receivedIn) },
          B(),
        );
      });
    }
    return ref;
  };
  shipment(
    SHIPMENT_NAMES[0],
    'inverter',
    at(-62, '10:00'),
    -55,
    -55,
    [
      ['PNL-580B', 176],
      ['INV-G50', 4],
      ['KAB-6', 4000],
      ['MC4', 800],
    ],
    'Porosia e verës · Shangai → Durrës → Prishtinë',
  );
  const panelShipment = shipment(
    SHIPMENT_NAMES[1],
    'panel',
    at(-30, '10:00'),
    -15,
    -15,
    [
      ['PNL-550', 360],
      ['BAT-10', 8],
      ['KON-PJ4', 60],
    ],
    'Ningbo → Durrës · zhdoganuar në Prishtinë',
  );
  shipment(
    SHIPMENT_IN_TRANSIT,
    'panel',
    at(-12, '09:30'),
    21,
    null,
    [
      ['PNL-580B', 360],
      ['INV-H10', 6],
    ],
    'Ningbo → Durrës · anija u nis, dokumentet doganore gati',
  );
  t.add(at(-45, '12:00'), 'Hyrje KUT-DCAC', async () => {
    await c.stock.recordIn(
      {
        productId: prod('KUT-DCAC'),
        quantity: 4,
        occurredAt: dayStr(-45),
        note: 'Furnitor vendor',
      },
      B(),
    );
  });

  // ---------- Project helpers ----------

  const createProject = (
    key: ProjectKey,
    when: Date,
    input: {
      siteType: SiteType;
      siteDescription?: string;
      capacityKw?: number;
      batteryKwh?: number;
      valueEur?: number;
      manager: 'rroni' | 'agoni';
      dueIn: number;
      monthlyConsumptionKwh?: number;
      contactName?: string;
      contactPhone?: string;
      notes?: string;
    },
  ) => {
    t.add(when, `Projekti ${TITLES[key]}`, async () => {
      const partner = await c.partners.create({ ...PARTNERS[key] });
      c.manifest.partners.push(partner.id);
      const created = await c.projects.create(
        {
          title: TITLES[key],
          partnerId: partner.id,
          siteType: input.siteType,
          siteDescription: input.siteDescription ?? null,
          location: PARTNERS[key].city,
          capacityKw: input.capacityKw ?? null,
          batteryKwh: input.batteryKwh ?? null,
          valueEur: input.valueEur ?? null,
          managerId: ids.employees[input.manager],
          stageDueAt: dayStr(input.dueIn),
          contactName: input.contactName ?? null,
          contactPhone: input.contactPhone ?? null,
          monthlyConsumptionKwh: input.monthlyConsumptionKwh ?? null,
          notes: input.notes ?? null,
        },
        R(),
      );
      ids.projects[key] = created.id;
      c.manifest.projects.push(created.id);
      await c.saveManifest();
    });
  };

  // The demo's story is told in the 9 stages the app had until November
  // 2026; each is now a part of one of the 5 stages (its steps).
  const OLD_STAGES = {
    REQUEST: { stage: ProjectStage.REQUEST, codes: ['1.1'] },
    VISIT: { stage: ProjectStage.REQUEST, codes: ['1.2'] },
    OFFER: { stage: ProjectStage.OFFER, codes: ['2.1'] },
    CONTRACT: { stage: ProjectStage.OFFER, codes: ['2.2'] },
    MATERIAL: {
      stage: ProjectStage.MATERIAL,
      codes: ['3.1', '3.2', '3.3', '3.4'],
    },
    INSTALLATION: {
      stage: ProjectStage.INSTALLATION,
      codes: ['4.1', '4.2', '4.3', '4.4', '4.5', '4.6'],
    },
    GRID: { stage: ProjectStage.HANDOVER, codes: ['5.1'] },
    HANDOVER: { stage: ProjectStage.HANDOVER, codes: ['5.2', '5.3'] },
    WARRANTY: { stage: ProjectStage.HANDOVER, codes: [] as string[] },
  } as const;
  type OldStage = keyof typeof OLD_STAGES;
  // The old lines the story ticks one by one -> the step they are part of
  // (none: the stock ticks it, or it has no step of its own).
  const OLD_LINES: Record<string, string[]> = {
    'Kontrata u nënshkrua': ['2.2'],
    'Paradhënia u pagua': [],
    'Skema elektrike': [],
    'Aplikimi për kyçje u dorëzua në KEDS': [],
    'Kërkesa për material u dërgua': [],
    'Materiali u miratua': [],
    'Materiali doli nga depoja': [],
    'Konstruksioni i montuar në çati': ['4.2'],
    'Panelet e montuara': ['4.3'],
    'Matjet dhe testimi': ['5.2'],
  };

  /** Ticks the old stage's steps (or those of the given old lines). */
  const tick = (
    key: ProjectKey,
    stage: OldStage,
    when: Date,
    by: () => number,
    labels?: string[],
  ) =>
    t.add(when, `${TITLES[key]}: lista ${stage}`, async () => {
      const codes = labels
        ? labels.flatMap((l) => OLD_LINES[l] ?? [])
        : [...OLD_STAGES[stage].codes];
      if (codes.length === 0) return;
      const items = await p.projectChecklistItem.findMany({
        where: {
          projectId: proj(key),
          code: { in: codes },
          state: { not: ChecklistState.DONE },
        },
        orderBy: [{ position: 'asc' }, { id: 'asc' }],
      });
      for (const item of items) {
        await c.work.updateChecklistItem(
          item.id,
          { state: ChecklistState.DONE },
          by(),
        );
      }
    });

  /** Into the old stage's (new) stage; already there: only its deadline. */
  const enter = (
    key: ProjectKey,
    old: OldStage,
    when: Date,
    by: () => number,
    dueIn: number | null,
  ) =>
    t.add(when, `${TITLES[key]}: → ${old}`, async () => {
      const stage = OLD_STAGES[old].stage;
      const project = await p.project.findUniqueOrThrow({
        where: { id: proj(key) },
        select: { stage: true },
      });
      if (project.stage === stage && dueIn === null) return;
      // In the old story, entering a later stage meant the current one was
      // complete; steps it never mentions (e.g. 3.2 Porosia nga Kina for
      // material all from stock) are ticked as the team would.
      if (STAGE_BY_KEY[stage].number > STAGE_BY_KEY[project.stage].number) {
        const open = await p.projectChecklistItem.findMany({
          where: {
            projectId: proj(key),
            stage: project.stage,
            state: { not: ChecklistState.DONE },
          },
          orderBy: [{ position: 'asc' }, { id: 'asc' }],
        });
        for (const item of open) {
          await c.work.updateChecklistItem(
            item.id,
            { state: ChecklistState.DONE },
            by(),
          );
        }
      }
      await c.projects.changeStage(
        proj(key),
        { stage, stageDueAt: dueIn === null ? null : dayStr(dueIn) },
        by(),
      );
    });

  /** Done with `from` at `when`, then into the next stage a little later. */
  const pass = (
    key: ProjectKey,
    from: OldStage,
    to: OldStage,
    dayN: number,
    by: () => number,
    dueIn: number | null,
    hm = '16:00',
  ) => {
    tick(key, from, at(dayN, hm), by);
    const [h, m] = hm.split(':').map(Number);
    const later = `${String(h).padStart(2, '0')}:${String(Math.min(59, m + 20)).padStart(2, '0')}`;
    enter(key, to, at(dayN, later), by, dueIn);
  };

  const event = (
    key: ProjectKey,
    created: Date,
    dateIn: number,
    time: string | null,
    title: string,
    kind: ProjectEventKind,
    note?: string,
    status?: { status: ProjectEventStatus; when: Date; by?: () => number },
  ) => {
    const ref = { id: 0 };
    t.add(created, `${TITLES[key]}: ngjarja ${title}`, async () => {
      const e = await c.work.addEvent(
        proj(key),
        { date: dayStr(dateIn), time, title, note: note ?? null, kind },
        R(),
      );
      ref.id = e.id;
    });
    if (status) {
      t.add(
        status.when,
        `${TITLES[key]}: ${title} ${status.status}`,
        async () => {
          await c.work.updateEvent(
            ref.id,
            { status: status.status },
            (status.by ?? R)(),
          );
        },
      );
    }
  };

  /** Request → approve → (issue), all through the stock services. */
  const material = (
    key: ProjectKey | null,
    lines: [string, number][],
    requested: Date,
    by: () => number,
    approved: Date | null,
    issued: Date | null,
    note?: string,
  ) => {
    const refs: number[] = [];
    t.add(
      requested,
      `${key ?? '—'}: kërkesë ${lines.map((l) => l[0]).join(',')}`,
      async () => {
        for (const [sku, quantity] of lines) {
          const r = await c.requests.create(
            {
              productId: prod(sku),
              quantity,
              projectId: key ? proj(key) : null,
              note: note ?? null,
            },
            by(),
          );
          refs.push(r.id);
        }
      },
    );
    if (approved) {
      t.add(approved, `${key}: miratim`, async () => {
        for (const id of refs) await c.requests.approve(id, B());
      });
    }
    if (issued) {
      t.add(issued, `${key}: dalje nga depoja`, async () => {
        for (const id of refs) {
          await c.requests.issue(
            id,
            { occurredAt: kosovoDay(issued) },
            B(),
            StockRole.MANAGER,
          );
        }
      });
    }
  };

  const invoice = (
    key: ProjectKey,
    issuedIn: number,
    dueIn: number,
    amountEur: number,
    description: string,
    paid?: { dayN: number; method?: PaymentMethod; note?: string },
  ) => {
    const ref = { id: 0 };
    t.add(
      at(Math.min(issuedIn, 0), '10:30'),
      `${key}: fatura ${description}`,
      async () => {
        const inv = await c.finance.createInvoice(
          {
            projectId: proj(key),
            issuedAt: dayStr(issuedIn),
            dueDate: dayStr(dueIn),
            amountEur,
            description,
          },
          E,
        );
        ref.id = inv.id;
      },
    );
    if (paid) {
      t.add(
        at(paid.dayN, '14:00'),
        `${key}: pagesa ${description}`,
        async () => {
          await c.finance.addPayment(ref.id, {
            amountEur,
            paidAt: dayStr(paid.dayN),
            method: paid.method ?? PaymentMethod.BANK_TRANSFER,
            note: paid.note ?? null,
          });
        },
      );
    }
  };

  const document = (
    key: ProjectKey,
    when: Date,
    by: () => number,
    category: string,
    fileName: string,
    build: () => Promise<Buffer>,
  ) =>
    t.add(when, `${TITLES[key]}: dokumenti ${fileName}`, async () => {
      const file = await upload(c, await build(), fileName, 'application/pdf');
      await c.work.addFile(
        proj(key),
        { kind: ProjectFileKind.DOCUMENT, category },
        file,
        by(),
      );
    });

  const photos = async (count: number, base: number, done = 1) => {
    const files: Express.Multer.File[] = [];
    for (let i = 0; i < count; i++) {
      files.push(
        await upload(
          c,
          demoPhoto((base + i) % 5, done),
          `IMG_${4100 + base * 10 + i}.png`,
          'image/png',
        ),
      );
    }
    return files;
  };

  const fieldReport = (
    key: ProjectKey,
    when: Date,
    by: () => number,
    note: string,
    photoCount: number,
    variant: number,
    done = 1,
  ) =>
    t.add(when, `${TITLES[key]}: raport`, async () => {
      await c.engineer.addReport(
        proj(key),
        { note },
        await photos(photoCount, variant, done),
        undefined,
        by(),
      );
    });

  const calculation = (
    key: ProjectKey,
    when: Date,
    input: {
      annualKwh: number;
      city: string;
      roofAreaM2: number;
      distanceM: number;
      roofType: RoofType;
    },
  ) =>
    t.add(when, `${TITLES[key]}: kalkulimi`, async () => {
      const settings = await c.engineerStock.settingsData();
      const cityYield =
        settings.cityYields.find((y) => y.city === input.city)?.yield ?? 1350;
      const calc = await c.calcs.create(
        {
          projectId: proj(key),
          clientName: PARTNERS[key].name,
          city: input.city,
          roofType: input.roofType,
          input: {
            annualKwh: input.annualKwh,
            cityYield,
            roofAreaM2: input.roofAreaM2,
            distanceM: input.distanceM,
            panelId: prod('PNL-550'),
            inverterId: null,
          },
        },
        R(),
      );
      ids.calcs[key] = calc.id;
      c.manifest.calculations.push(calc.id);
    });

  const S = Object.fromEntries(Object.keys(OLD_STAGES).map((k) => [k, k])) as {
    [K in OldStage]: K;
  };

  // ======================= Ferma solare, Lipjan (WARRANTY) ==================
  createProject('lipjan', at(-84, '10:00'), {
    siteType: SiteType.AGRICULTURE,
    siteDescription: 'fermë, konstruksion në tokë',
    capacityKw: 60,
    valueEur: 41800,
    manager: 'agoni',
    dueIn: -80,
    monthlyConsumptionKwh: 6500,
    notes: 'Sistem në tokë pranë stallave; pompat e ujitjes punojnë ditën.',
  });
  pass('lipjan', S.REQUEST, S.VISIT, -82, R, -78);
  event(
    'lipjan',
    at(-82, '17:00'),
    -80,
    '10:00',
    'Vizita në fermë',
    ProjectEventKind.VISIT,
    'Matja e terrenit dhe e panelit elektrik',
    { status: ProjectEventStatus.DONE, when: at(-80, '13:00') },
  );
  pass('lipjan', S.VISIT, S.OFFER, -79, R, -72);
  pass('lipjan', S.OFFER, S.CONTRACT, -73, R, -66);
  invoice('lipjan', -66, -59, 12540, 'Paradhënia 30%', { dayN: -64 });
  pass('lipjan', S.CONTRACT, S.MATERIAL, -64, R, -40);
  material(
    'lipjan',
    [
      ['PNL-580B', 104],
      ['INV-G50', 1],
      ['KAB-6', 500],
      ['MC4', 60],
      ['KUT-DCAC', 1],
    ],
    at(-43, '09:20'),
    R,
    at(-42, '10:00'),
    at(-40, '08:30'),
  );
  tick('lipjan', S.MATERIAL, at(-40, '09:00'), B);
  enter('lipjan', S.INSTALLATION, at(-39, '08:00'), R, -34);
  event(
    'lipjan',
    at(-41, '12:00'),
    -39,
    '08:00',
    'Instalimi fillon · konstruksioni në tokë',
    ProjectEventKind.INSTALL,
    undefined,
    { status: ProjectEventStatus.DONE, when: at(-39, '17:30'), by: A },
  );
  event(
    'lipjan',
    at(-41, '12:05'),
    -35,
    '08:00',
    'Instalimi mbaron · invertori',
    ProjectEventKind.INSTALL,
    undefined,
    { status: ProjectEventStatus.DONE, when: at(-35, '17:00'), by: A },
  );
  fieldReport(
    'lipjan',
    at(-37, '16:40'),
    A,
    'Konstruksioni në tokë përfundoi, 104 panele të montuara. Nesër kabllimi DC.',
    2,
    1,
  );
  tick('lipjan', S.INSTALLATION, at(-35, '16:30'), A);
  invoice('lipjan', -35, -28, 20900, 'Pagesa pas instalimit 50%', {
    dayN: -30,
  });
  enter('lipjan', S.GRID, at(-35, '17:00'), R, -20);
  tick('lipjan', S.GRID, at(-17, '12:00'), R);
  enter('lipjan', S.HANDOVER, at(-17, '12:30'), R, -12);
  tick('lipjan', S.HANDOVER, at(-11, '15:00'), R);
  invoice('lipjan', -11, -4, 8360, 'Pagesa përfundimtare 20%', { dayN: -8 });
  enter('lipjan', S.WARRANTY, at(-10, '09:00'), R, null);
  {
    // First periodic check: mid-January after the handover.
    const now = parseISO(TODAY);
    const january = new Date(
      now.getFullYear() + (now.getMonth() >= 9 ? 1 : 0),
      0,
      15,
    );
    const daysToJanuary = Math.round(
      (january.getTime() - now.getTime()) / 86_400_000,
    );
    event(
      'lipjan',
      at(-10, '09:30'),
      Math.max(daysToJanuary, 60),
      '10:00',
      'Kontrolli i parë i garancisë',
      ProjectEventKind.VISIT,
      'Pastrimi i paneleve, kontrolli i invertorit dhe i prodhimit',
    );
  }

  // ======================= Fabrika, Ferizaj (GRID, 11 ditë vonesë) ==========
  createProject('ferizaj', at(-66, '11:00'), {
    siteType: SiteType.INDUSTRY,
    siteDescription: 'fabrikë mobiljesh, çati llamarinë',
    capacityKw: 120,
    valueEur: 78400,
    manager: 'rroni',
    dueIn: -62,
    monthlyConsumptionKwh: 14000,
    contactName: 'Menaxheri teknik',
    contactPhone: '+383 44 905 117',
  });
  pass('ferizaj', S.REQUEST, S.VISIT, -64, R, -60);
  event(
    'ferizaj',
    at(-64, '16:40'),
    -62,
    '09:00',
    'Vizita në fabrikë',
    ProjectEventKind.VISIT,
    'Matja e çatisë, paneli elektrik',
    { status: ProjectEventStatus.DONE, when: at(-62, '12:00') },
  );
  pass('ferizaj', S.VISIT, S.OFFER, -60, R, -54);
  pass('ferizaj', S.OFFER, S.CONTRACT, -53, R, -47);
  invoice('ferizaj', -53, -46, 23520, 'Paradhënia 30%', { dayN: -50 });
  pass('ferizaj', S.CONTRACT, S.MATERIAL, -46, R, -38);
  material(
    'ferizaj',
    [
      ['PNL-550', 218],
      ['INV-G50', 2],
      ['KON-PJ4', 55],
      ['KAB-6', 600],
      ['MC4', 110],
      ['KUT-DCAC', 2],
    ],
    at(-41, '09:10'),
    R,
    at(-40, '11:00'),
    at(-38, '08:00'),
  );
  tick('ferizaj', S.MATERIAL, at(-38, '08:30'), B);
  enter('ferizaj', S.INSTALLATION, at(-37, '08:00'), R, -29);
  event(
    'ferizaj',
    at(-39, '13:00'),
    -37,
    '08:00',
    'Instalimi fillon · konstruksioni',
    ProjectEventKind.INSTALL,
    undefined,
    { status: ProjectEventStatus.DONE, when: at(-37, '17:30'), by: A },
  );
  event(
    'ferizaj',
    at(-39, '13:05'),
    -30,
    '08:00',
    'Instalimi mbaron · invertorët',
    ProjectEventKind.INSTALL,
    undefined,
    { status: ProjectEventStatus.DONE, when: at(-30, '17:30'), by: A },
  );
  fieldReport(
    'ferizaj',
    at(-33, '17:10'),
    A,
    'Gjysma e paneleve në krahun lindor të montuara. Llamarina në gjendje të mirë.',
    2,
    2,
  );
  tick('ferizaj', S.INSTALLATION, at(-28, '15:00'), R);
  invoice('ferizaj', -28, -14, 31360, 'Pagesa pas instalimit 40%', {
    dayN: -20,
  });
  enter('ferizaj', S.GRID, at(-28, '16:00'), R, -11);
  t.add(at(-26, '10:00'), 'Ferizaj: varësia KEDS', async () => {
    const dep = await c.workService.createDependency({
      waitingFor: 'KEDS',
      detail: 'Aprovimi për kyçje në rrjet',
      type: DependencyType.EXTERNAL,
      since: at(-26, '10:00').toISOString(),
      projectId: proj('ferizaj'),
      ownerId: ids.employees.rroni,
    });
    (ids.calcs as Record<string, number>).ferizajDep = dep.id;
  });
  t.add(at(-15, '11:00'), 'Ferizaj: rikujtim 1', async () => {
    await c.workService.logFollowUp(
      (ids.calcs as Record<string, number>).ferizajDep,
      { message: 'Thirrje në zyrën e KEDS: aplikimi është në shqyrtim.' },
      R(),
    );
  });
  t.add(at(-6, '09:40'), 'Ferizaj: rikujtim 2', async () => {
    await c.workService.logFollowUp(
      (ids.calcs as Record<string, number>).ferizajDep,
      { message: 'Email te KEDS për statusin e aplikimit, pa përgjigje.' },
      R(),
    );
  });
  event(
    'ferizaj',
    at(-1, '17:00'),
    0,
    '15:00',
    'Ndiq dokumentet',
    ProjectEventKind.DOCUMENTS,
    'KEDS, 11 ditë vonesë',
  );
  t.add(at(-1, '17:10'), 'Ferizaj: detyra', async () => {
    await c.workService.createTask(
      {
        title: 'Thirr KEDS për statusin e aplikimit për kyçje',
        notes: 'Aplikimi u dorëzua para më shumë se 3 javësh.',
        dueDate: dayStr(0),
        assigneeId: ids.employees.vigan,
        projectId: proj('ferizaj'),
      },
      ids.users.eriola,
    );
  });

  // ======================= Shtëpi private, Gjilan (HANDOVER) ================
  createProject('gjilan', at(-36, '14:00'), {
    siteType: SiteType.HOME,
    siteDescription: 'shtëpi dykatëshe',
    capacityKw: 10,
    batteryKwh: 10,
    valueEur: 11800,
    manager: 'rroni',
    dueIn: -33,
    monthlyConsumptionKwh: 950,
  });
  pass('gjilan', S.REQUEST, S.VISIT, -34, R, -30);
  event(
    'gjilan',
    at(-34, '17:00'),
    -32,
    '10:00',
    'Vizita te klienti',
    ProjectEventKind.VISIT,
    'Matja e çatisë',
    { status: ProjectEventStatus.DONE, when: at(-32, '12:00') },
  );
  pass('gjilan', S.VISIT, S.OFFER, -31, R, -26);
  pass('gjilan', S.OFFER, S.CONTRACT, -26, R, -20);
  invoice('gjilan', -26, -19, 3540, 'Paradhënia 30%', {
    dayN: -24,
    method: PaymentMethod.CASH,
  });
  pass('gjilan', S.CONTRACT, S.MATERIAL, -19, R, -12);
  material(
    'gjilan',
    [
      ['PNL-550', 18],
      ['INV-H10', 1],
      ['BAT-10', 1],
      ['KON-PJ4', 5],
      ['KAB-6', 80],
      ['MC4', 20],
      ['KUT-DCAC', 1],
    ],
    at(-14, '09:00'),
    R,
    at(-13, '10:30'),
    at(-12, '08:00'),
  );
  tick('gjilan', S.MATERIAL, at(-12, '08:30'), B);
  enter('gjilan', S.INSTALLATION, at(-11, '08:00'), R, -8);
  event(
    'gjilan',
    at(-13, '15:00'),
    -11,
    '08:00',
    'Instalimi fillon',
    ProjectEventKind.INSTALL,
    undefined,
    { status: ProjectEventStatus.DONE, when: at(-11, '17:00'), by: A },
  );
  event(
    'gjilan',
    at(-13, '15:05'),
    -9,
    '08:00',
    'Instalimi mbaron · bateria',
    ProjectEventKind.INSTALL,
    undefined,
    { status: ProjectEventStatus.DONE, when: at(-9, '16:30'), by: A },
  );
  fieldReport(
    'gjilan',
    at(-9, '16:45'),
    A,
    'Panelet, invertori hibrid dhe bateria të montuara. Tokëzimi i kontrolluar.',
    2,
    3,
  );
  tick('gjilan', S.INSTALLATION, at(-9, '16:50'), R);
  enter('gjilan', S.GRID, at(-8, '09:00'), R, -1);
  tick('gjilan', S.GRID, at(-3, '13:00'), R);
  enter('gjilan', S.HANDOVER, at(-3, '13:30'), R, 1);
  tick('gjilan', S.HANDOVER, at(-1, '12:00'), R, ['Matjet dhe testimi']);
  invoice('gjilan', -3, 10, 8260, 'Pagesa përfundimtare 70%');
  event(
    'gjilan',
    at(-3, '14:00'),
    1,
    '10:00',
    'Dorëzimi te klienti',
    ProjectEventKind.DELIVERY,
    'Procesverbali dhe trajnimi i klientit',
  );
  event(
    'gjilan',
    at(-1, '12:10'),
    0,
    '16:30',
    'Thirr klientin',
    ProjectEventKind.CALL,
    `Konfirmo dorëzimin më ${dm(1)}`,
  );

  // ======================= Hala tregtare, Prishtinë (INSTALLATION) ==========
  createProject('prishtine', at(-27, '08:40'), {
    siteType: SiteType.BUSINESS,
    siteDescription: 'hala tregtare',
    capacityKw: 50,
    manager: 'rroni',
    dueIn: -25,
    monthlyConsumptionKwh: 6000,
    contactName: 'Menaxheri i objektit',
    contactPhone: '+383 44 118 290',
    notes:
      'Zona industriale. Puna në çati vetëm me lejen e menaxherit të objektit.',
  });
  tick('prishtine', S.REQUEST, at(-27, '09:00'), R);
  enter('prishtine', S.VISIT, at(-27, '09:10'), R, -25);
  event(
    'prishtine',
    at(-27, '09:15'),
    -27,
    '11:00',
    'Vizita e parë',
    ProjectEventKind.VISIT,
    'Matja e çatisë së sheshtë, paneli elektrik',
    { status: ProjectEventStatus.DONE, when: at(-27, '13:00') },
  );
  t.add(at(-27, '15:00'), 'Prishtinë: fotot e çatisë', async () => {
    for (const file of await photos(3, 0, 0)) {
      await c.work.addFile(
        proj('prishtine'),
        {
          kind: ProjectFileKind.PHOTO,
          category: 'Fotot e çatisë para punimeve',
        },
        file,
        R(),
      );
    }
  });
  pass('prishtine', S.VISIT, S.OFFER, -24, R, -20, '10:00');
  calculation('prishtine', at(-24, '14:00'), {
    annualKwh: 71200,
    city: 'Prishtinë',
    roofAreaM2: 600,
    distanceM: 40,
    roofType: RoofType.FLAT,
  });
  document(
    'prishtine',
    at(-23, '11:00'),
    R,
    'Oferta',
    'Oferta e pranuar.pdf',
    async () => (await c.calcs.offerPdf(ids.calcs.prishtine)).buffer,
  );
  tick('prishtine', S.OFFER, at(-23, '11:30'), R);
  enter('prishtine', S.CONTRACT, at(-23, '11:40'), R, -15);
  document(
    'prishtine',
    at(-19, '12:00'),
    R,
    'Kontrata',
    'Kontrata e nënshkruar.pdf',
    () =>
      demoPdf(
        'Kontrata për sistemin fotovoltaik',
        `${PARTNERS.prishtine.name} · ${TITLES.prishtine}`,
        [
          ['Data e nënshkrimit', format(parseISO(dayStr(-19)), 'dd.MM.yyyy')],
          [
            'Sistemi',
            '52,8 kWp · 96 × 550 W · invertor on-grid 50 kW, trefazor',
          ],
          ['Vlera', '€29 120 (pa TVSH)'],
          ['Pagesat', '30% paradhënie · 40% pas instalimit · 30% pas kyçjes'],
          ['Afati i instalimit', '5 ditë pune pas daljes së materialit'],
          [
            'Garancia',
            'Panelet 12/25 vjet · invertori 5 vjet · punimet 2 vjet',
          ],
        ],
        [
          'Palët pajtohen për furnizimin, montimin dhe vënien në punë të sistemit fotovoltaik në çatinë e halës tregtare.',
          'ACE Solar Energy merr përsipër aplikimin për kyçje në KEDS dhe dorëzimin e dokumentacionit teknik.',
        ],
      ),
  );
  invoice('prishtine', -19, -12, 8736, 'Paradhënia 30%', { dayN: -18 });
  tick('prishtine', S.CONTRACT, at(-18, '15:00'), R, [
    'Kontrata u nënshkrua',
    'Paradhënia u pagua',
  ]);
  document(
    'prishtine',
    at(-15, '10:00'),
    R,
    'Skema elektrike',
    'Skema elektrike.pdf',
    () =>
      demoPdf(
        'Skema elektrike',
        `${TITLES.prishtine} · 52,8 kWp`,
        [
          ['Vargjet DC', '6 vargje × 16 panele 550 W'],
          ['Invertori', 'On-grid 50 kW, trefazor · 4 MPPT'],
          ['Mbrojtja DC', 'Siguresa 15 A për varg · SPD tip 2 · shkyçës DC'],
          ['Mbrojtja AC', 'Automat 3P 100 A · SPD tip 2 · RCD'],
          ['Kablli DC', 'H1Z2Z2-K 6 mm², rreth 400 m'],
          ['Tokëzimi', 'Lidhje ekuipotenciale e konstruksionit dhe invertorit'],
        ],
        ['Skema përdoret për aplikimin në KEDS dhe për ekipin e instalimit.'],
      ),
  );
  tick('prishtine', S.CONTRACT, at(-15, '10:10'), R, ['Skema elektrike']);
  document(
    'prishtine',
    at(-13, '09:30'),
    R,
    'Aplikimi në KEDS',
    'Aplikimi për kyçje në KEDS.pdf',
    () =>
      demoPdf(
        'Aplikimi për kyçje në rrjet',
        'KEDS · Kërkesë për prodhues-konsumator',
        [
          ['Aplikuesi', PARTNERS.prishtine.name],
          ['Objekti', 'Hala tregtare, Prishtinë, zona industriale'],
          ['Fuqia e instaluar', '52,8 kWp DC · 50 kW AC'],
          ['Lidhja', 'Me rrjetin, pa bateri · trefazore'],
          ['Njehsori', 'Kërkohet njehsor dydrejtimësh'],
          ['Dorëzuar nga', 'ACE Solar Energy'],
        ],
        [
          'Bashkëngjitur: skema elektrike, fletët teknike të paneleve dhe invertorit, kontrata.',
        ],
      ),
  );
  tick('prishtine', S.CONTRACT, at(-13, '09:40'), R);
  enter('prishtine', S.MATERIAL, at(-12, '09:00'), R, -3);
  material(
    'prishtine',
    [
      ['PNL-550', 96],
      ['KON-PJ4', 24],
      ['KAB-6', 400],
      ['MC4', 120],
    ],
    at(-7, '10:00'),
    R,
    at(-6, '09:30'),
    at(-3, '08:30'),
  );
  tick('prishtine', S.MATERIAL, at(-7, '10:05'), R, [
    'Kërkesa për material u dërgua',
  ]);
  tick('prishtine', S.MATERIAL, at(-6, '09:35'), B, ['Materiali u miratua']);
  tick('prishtine', S.MATERIAL, at(-3, '08:40'), B, [
    'Materiali doli nga depoja',
  ]);
  fieldReport(
    'prishtine',
    at(-3, '11:20'),
    R,
    'Materiali doli nga depoja dhe arriti në objekt. Kontrolluar sipas listës.',
    1,
    4,
    0,
  );
  // The installation plan (5 days), made the day the material left.
  event(
    'prishtine',
    at(-3, '12:00'),
    -2,
    '08:00',
    'Instalimi fillon · konstruksioni',
    ProjectEventKind.INSTALL,
    'Ekipi i kontraktorit dhe Agoni',
    { status: ProjectEventStatus.DONE, when: at(-2, '17:20'), by: A },
  );
  event(
    'prishtine',
    at(-3, '12:01'),
    -1,
    '08:00',
    'Panelet 1–6',
    ProjectEventKind.OTHER,
    'Rreshtat 1–6 të paneleve',
    { status: ProjectEventStatus.DONE, when: at(-1, '17:30') },
  );
  event(
    'prishtine',
    at(-3, '12:02'),
    0,
    '13:00',
    'Kontrollo instalimin',
    ProjectEventKind.OTHER,
    'Panelet 7–8 dhe kabllimi DC · dita 3 nga 5',
  );
  event(
    'prishtine',
    at(-3, '12:03'),
    1,
    '08:00',
    'Invertori · kutia mbrojtëse',
    ProjectEventKind.OTHER,
    'Invertori 50 kW dhe kutia mbrojtëse DC/AC',
    { status: ProjectEventStatus.PROBLEM, when: at(-1, '09:35') },
  );
  event(
    'prishtine',
    at(-3, '12:04'),
    2,
    '08:00',
    'Instalimi mbaron · testimi',
    ProjectEventKind.INSTALL,
    'Matjet dhe testimi para dorëzimit',
  );
  event(
    'prishtine',
    at(-2, '18:00'),
    2,
    '15:00',
    'Takimi javor',
    ProjectEventKind.MEETING,
    'Projektet e javës: dorëzimi në Prishtinë, KEDS në Ferizaj',
  );
  enter('prishtine', S.INSTALLATION, at(-2, '07:50'), R, 2);
  t.add(at(-2, '07:55'), 'Prishtinë: datat e instalimit', async () => {
    await p.project.update({
      where: { id: proj('prishtine') },
      data: { startDate: toDbDay(dayStr(-2)), endDate: toDbDay(dayStr(2)) },
    });
  });
  t.add(at(-2, '10:30'), 'Prishtinë: problemi shina', async () => {
    const issue = await c.work.addIssue(
      proj('prishtine'),
      {
        title: 'Shinë e dëmtuar nga transporti',
        detail: 'Një shinë e konstruksionit erdhi e përkulur.',
      },
      A(),
    );
    (ids.calcs as Record<string, number>).railIssue = issue.id;
  });
  t.add(at(-2, '15:50'), 'Prishtinë: problemi shina u zgjidh', async () => {
    await c.work.updateIssue(
      (ids.calcs as Record<string, number>).railIssue,
      {
        status: IssueStatus.RESOLVED,
        resolution: 'Zëvendësuar nga stoku · shënuar për furnitorin',
      },
      A(),
    );
  });
  tick('prishtine', S.INSTALLATION, at(-2, '16:00'), A, [
    'Konstruksioni i montuar në çati',
  ]);
  fieldReport(
    'prishtine',
    at(-2, '16:10'),
    A,
    'Konstruksioni përfundoi. Një shinë ishte e dëmtuar nga transporti, u zëvendësua nga stoku.',
    2,
    1,
    0,
  );
  invoice('prishtine', -2, 5, 11648, 'Pagesa pas instalimit 40%');
  invoice('prishtine', 14, 44, 8736, 'Pagesa përfundimtare pas kyçjes 30%');
  t.add(at(-1, '09:30'), 'Prishtinë: problemi kutia', async () => {
    await c.work.addIssue(
      proj('prishtine'),
      {
        title: 'Kuti mbrojtëse DC/AC mungon',
        detail: 'Mungon në stok · pret porosinë nga Besi',
      },
      R(),
    );
  });
  material(
    'prishtine',
    [['KUT-DCAC', 1]],
    at(-1, '09:40'),
    R,
    null,
    null,
    'Kutia mbrojtëse mungon në stok',
  );
  material(
    'prishtine',
    [['KAB-6', 120]],
    at(-1, '10:00'),
    () => E,
    at(-1, '14:00'),
    null,
    'Kabllo DC shtesë për vargjet 7–8',
  );
  t.add(at(-1, '15:40'), 'Prishtinë: panelet 64/96', async () => {
    const items = await p.projectChecklistItem.findMany({
      where: { projectId: proj('prishtine'), stage: ProjectStage.INSTALLATION },
    });
    const panels = items.find((i) => i.code === '4.3')!;
    await c.engineer.updateTask(
      proj('prishtine'),
      panels.id,
      { target: 96, unit: 'copë' },
      R(),
    );
    await c.engineer.updateTask(
      proj('prishtine'),
      panels.id,
      { progress: 64 },
      R(),
    );
    const cabling = items.find((i) => i.code === '4.4')!;
    await c.work.updateChecklistItem(
      cabling.id,
      { state: ChecklistState.PARTIAL, note: 'Vargjet 1–6 të lidhura' },
      R(),
    );
  });
  fieldReport(
    'prishtine',
    at(-1, '15:45'),
    R,
    'Panelet në rreshtat 1–6 të montuara. Rreshtat 7–8 nesër. Era e fortë pasdite, puna u ndal për 1 orë.',
    3,
    2,
    0.67,
  );
  material(
    'prishtine',
    [['INV-G50', 1]],
    at(0, '08:31'),
    R,
    null,
    null,
    'Invertori kryesor i halës',
  );

  // ======================= Restorant, Prizren (MATERIAL, pret Edonin) ========
  createProject('prizren', at(-18, '12:00'), {
    siteType: SiteType.BUSINESS,
    siteDescription: 'restorant me kuzhinë',
    capacityKw: 10,
    batteryKwh: 10,
    valueEur: 12400,
    manager: 'rroni',
    dueIn: -16,
    monthlyConsumptionKwh: 1400,
  });
  pass('prizren', S.REQUEST, S.VISIT, -16, R, -13);
  event(
    'prizren',
    at(-16, '16:30'),
    -14,
    '10:00',
    'Vizita në restorant',
    ProjectEventKind.VISIT,
    'Çatia dhe paneli elektrik',
    { status: ProjectEventStatus.DONE, when: at(-14, '12:00') },
  );
  pass('prizren', S.VISIT, S.OFFER, -13, R, -9);
  pass('prizren', S.OFFER, S.CONTRACT, -9, R, -6);
  invoice('prizren', -7, 3, 3720, 'Paradhënia 30%');
  pass('prizren', S.CONTRACT, S.MATERIAL, -6, R, 9, '11:00');
  material(
    'prizren',
    [
      ['PNL-550', 18],
      ['INV-H10', 1],
      ['BAT-10', 1],
      ['KON-PJ4', 5],
      ['KAB-6', 80],
      ['MC4', 20],
    ],
    at(-6, '12:00'),
    R,
    at(-5, '10:00'),
    null,
  );
  tick('prizren', S.MATERIAL, at(-6, '12:05'), R, [
    'Kërkesa për material u dërgua',
  ]);
  tick('prizren', S.MATERIAL, at(-5, '10:05'), B, ['Materiali u miratua']);
  t.add(at(-2, '11:00'), 'Prizren: pret Edonin', async () => {
    await c.workService.createDependency({
      waitingFor: 'Edon',
      detail: 'Konfirmimi i paradhënies',
      type: DependencyType.INTERNAL,
      since: at(-2, '11:00').toISOString(),
      projectId: proj('prizren'),
      ownerId: ids.employees.rroni,
    });
    if (ids.employees.edon) {
      await c.workService.createTask(
        {
          title: 'Konfirmo paradhënien e Restorantit në Prizren',
          notes: 'Klienti thotë se e ka paguar me bankë.',
          dueDate: dayStr(0),
          assigneeId: ids.employees.edon,
          projectId: proj('prizren'),
        },
        ids.users.eriola,
      );
    }
  });

  // ======================= Shtëpi private, Fushë Kosovë (MATERIAL) ===========
  createProject('fushe', at(-21, '10:00'), {
    siteType: SiteType.HOME,
    siteDescription: 'shtëpi njëkatëshe',
    capacityKw: 13,
    valueEur: 9600,
    manager: 'rroni',
    dueIn: -19,
    monthlyConsumptionKwh: 1300,
  });
  pass('fushe', S.REQUEST, S.VISIT, -19, R, -16);
  event(
    'fushe',
    at(-19, '16:30'),
    -17,
    '09:30',
    'Vizita te klienti',
    ProjectEventKind.VISIT,
    'Matja e çatisë',
    { status: ProjectEventStatus.DONE, when: at(-17, '11:00') },
  );
  pass('fushe', S.VISIT, S.OFFER, -16, R, -11);
  pass('fushe', S.OFFER, S.CONTRACT, -11, R, -6);
  invoice('fushe', -9, -2, 2880, 'Paradhënia 30%', { dayN: -8 });
  pass('fushe', S.CONTRACT, S.MATERIAL, -5, R, 7);
  material(
    'fushe',
    [['KON-PJ4', 6]],
    at(-2, '10:00'),
    R,
    at(-1, '09:00'),
    null,
  );
  tick('fushe', S.MATERIAL, at(-2, '10:05'), R, [
    'Kërkesa për material u dërgua',
  ]);
  material('fushe', [['PNL-550', 24]], at(0, '09:12'), R, null, null);

  // ======================= Shtëpi private, Podujevë (OFFER) ===================
  createProject('podujeve', at(-9, '13:00'), {
    siteType: SiteType.HOME,
    siteDescription: 'shtëpi private',
    capacityKw: 8,
    manager: 'rroni',
    dueIn: -7,
    monthlyConsumptionKwh: 900,
  });
  pass('podujeve', S.REQUEST, S.VISIT, -8, R, -6);
  event(
    'podujeve',
    at(-8, '16:30'),
    -6,
    '10:00',
    'Vizita te klienti',
    ProjectEventKind.VISIT,
    'Matja e çatisë, fotot',
    { status: ProjectEventStatus.DONE, when: at(-6, '11:30') },
  );
  fieldReport(
    'podujeve',
    at(-6, '11:40'),
    R,
    'Çati e pjerrët me tjegull, rreth 55 m², orientim jugor. Paneli elektrik trefazor në gjendje të mirë.',
    1,
    3,
    0,
  );
  pass('podujeve', S.VISIT, S.OFFER, -5, R, 1);
  calculation('podujeve', at(-2, '15:00'), {
    annualKwh: 10800,
    city: 'Podujevë',
    roofAreaM2: 55,
    distanceM: 20,
    roofType: RoofType.PITCHED_TILE,
  });
  event(
    'podujeve',
    at(-2, '15:10'),
    0,
    '11:00',
    'Kontrollo ofertën',
    ProjectEventKind.OFFER,
    'Drafti i ofertës është gati',
  );
  event(
    'podujeve',
    at(-2, '15:12'),
    1,
    '10:00',
    'Oferta dërgohet',
    ProjectEventKind.OFFER,
    'Oferta PDF te klienti',
  );
  t.add(at(-1, '16:00'), 'Podujevë: detyra', async () => {
    if (!ids.employees.edon) return;
    await c.workService.createTask(
      {
        title: 'Kontrollo ofertën e Podujevës para dërgimit',
        dueDate: `${dayStr(0)}T14:00:00`,
        assigneeId: ids.employees.edon,
        projectId: proj('podujeve'),
      },
      ids.users.eriola,
    );
  });

  // ======================= Pikë karburanti, Mitrovicë (VISIT) =================
  createProject('mitrovice', at(-4, '11:00'), {
    siteType: SiteType.BUSINESS,
    siteDescription: 'pikë karburanti me market',
    capacityKw: 30,
    manager: 'rroni',
    dueIn: -2,
    monthlyConsumptionKwh: 3600,
    contactName: 'Pronari',
    contactPhone: '+383 44 731 208',
  });
  tick('mitrovice', S.REQUEST, at(-3, '10:00'), R);
  enter('mitrovice', S.VISIT, at(-3, '10:10'), R, 0);
  event(
    'mitrovice',
    at(-3, '10:15'),
    0,
    '09:00',
    'Vizitë në terren',
    ProjectEventKind.VISIT,
    'Matjet e çatisë dhe e panelit elektrik',
  );

  // ======================= Shkollë private, Pejë (REQUEST, e re) ==============
  createProject('peje', at(-1, '10:15'), {
    siteType: SiteType.EDUCATION,
    siteDescription: 'shkollë private',
    capacityKw: 40,
    manager: 'rroni',
    dueIn: 2,
    monthlyConsumptionKwh: 4500,
    notes: 'Kërkesë nga faqja e internetit.',
  });
  event(
    'peje',
    at(-1, '10:30'),
    1,
    '10:00',
    'Thirrje e parë',
    ProjectEventKind.CALL,
    'Konsumi, çatia dhe data e vizitës',
  );

  // ======================= Parku solar, Gjakovë (puna në terren) ============
  // ~1 MWp on the ground: blocks A and B, 12 rows each, 8 tables/row, 3
  // posts/table (576 posts), 56 panels/row. Today is day 9 of the PDF's
  // 15-day plan: office, survey and site done; piles 310/576, structure
  // 7/24 rows, trenches started; one report waits for Rroni today and one
  // was returned yesterday ("Mungon foto e kanalit para mbulimit").

  /** Day offset of plan day n (J1…J15), today being J9 (Mon–Sat). */
  const J_TODAY = 9;
  const jOffset = (n: number) => {
    if (n >= J_TODAY) {
      const d = addWorkingDays(TODAY, n - J_TODAY);
      return Math.round(
        (parseISO(d).getTime() - parseISO(TODAY).getTime()) / 86_400_000,
      );
    }
    let offset = 0;
    let left = J_TODAY - n;
    while (left > 0) {
      offset--;
      if (isWorkingDay(dayStr(offset))) left--;
    }
    return offset;
  };
  const jAt = (n: number, hm: string) => at(jOffset(n), hm);
  const jDay = (n: number) => dayStr(jOffset(n));
  const W = () => ids.users.bekim;
  const fieldIds = { contractor: 0 };
  const SITE = { lat: 42.3803, lng: 20.4308 }; // Gjakovë
  const near = (i: number) => ({
    lat: Math.round((SITE.lat + i * 0.00021) * 1e6) / 1e6,
    lng: Math.round((SITE.lng + i * 0.00034) * 1e6) / 1e6,
  });

  createProject('gjakove', at(jOffset(1) - 46, '10:00'), {
    siteType: SiteType.AGRICULTURE,
    siteDescription: 'park solar në tokë, rreth 1 MWp',
    capacityKw: 1000,
    valueEur: 640000,
    manager: 'rroni',
    dueIn: jOffset(1) - 42,
    contactName: 'Drejtori teknik',
    contactPhone: PARTNERS.gjakove.phone,
    notes:
      'Tokë bujqësore e marrë me qira, 1.9 ha. Kyçja në tension të mesëm (KEDS).',
  });
  pass('gjakove', S.REQUEST, S.VISIT, jOffset(1) - 44, R, jOffset(1) - 40);
  pass('gjakove', S.VISIT, S.OFFER, jOffset(1) - 39, R, jOffset(1) - 32);
  pass('gjakove', S.OFFER, S.CONTRACT, jOffset(1) - 31, R, jOffset(1) - 25);
  pass('gjakove', S.CONTRACT, S.MATERIAL, jOffset(1) - 24, R, jOffset(1));

  // The subcontractor, its site foreman (phone + PIN) and the field plan.
  t.add(at(jOffset(1) - 20, '09:00'), 'Gjakovë: kontraktori', async () => {
    const contractor = await c.fieldWorkers.createContractor({
      name: CONTRACTOR_NAME,
      contactName: 'Bekim Krasniqi (shefi i kantierit)',
      phone: '+383 44 500 610',
      city: 'Gjakovë',
      notes: 'Ngulja e shtyllave, konstruksioni, kanalet dhe montimi.',
    });
    fieldIds.contractor = contractor.id;
    c.manifest.contractors!.push(contractor.id);
    const worker = await c.fieldWorkers.create({
      fullName: FIELD_WORKER.fullName,
      phone: FIELD_WORKER.phone,
      pin: FIELD_WORKER.pin,
      contractorId: contractor.id,
    });
    // Recognisable as demo even without the manifest.
    await p.user.update({
      where: { id: worker.id },
      data: { email: FIELD_WORKER.email },
    });
    ids.users.bekim = worker.id;
    c.manifest.users.push(worker.id);
    await c.saveManifest();
  });
  t.add(at(jOffset(1) - 20, '10:00'), 'Gjakovë: plani i terrenit', async () => {
    await c.field.savePlan(
      proj('gjakove'),
      {
        contractorId: fieldIds.contractor,
        layout: {
          blocks: ['A', 'B'].map((name) => ({
            name,
            rows: 12,
            tablesPerRow: 8,
            postsPerTable: 3,
            panelsPerRow: 56,
          })),
        },
        siteLat: SITE.lat,
        siteLng: SITE.lng,
        panelLengthM: 4.6,
        tiltDeg: 25,
        workerIds: [W()],
      },
      R(),
    );
    // The PDF's Gantt (J1–J15) and the targets the layout doesn't give.
    const plan: [FieldPhaseKey, number, number, number | null][] = [
      [FieldPhaseKey.SURVEY, 1, 3, 200],
      [FieldPhaseKey.SITE, 2, 5, 500],
      [FieldPhaseKey.PILES, 4, 8, null],
      [FieldPhaseKey.STRUCTURE, 5, 10, null],
      [FieldPhaseKey.TRENCHES, 6, 11, 1200],
      [FieldPhaseKey.PANELS, 8, 13, null],
      [FieldPhaseKey.INVERTERS, 10, 14, 8],
      [FieldPhaseKey.TESTING, 12, 14, 96],
      [FieldPhaseKey.HANDOVER, 14, 15, null],
    ];
    await c.field.updatePhase(
      proj('gjakove'),
      FieldPhaseKey.OFFICE,
      {
        plannedStart: dayStr(jOffset(1) - 20),
        plannedEnd: dayStr(jOffset(1) - 2),
      },
      R(),
    );
    for (const [phase, from, to, total] of plan) {
      await c.field.updatePhase(
        proj('gjakove'),
        phase,
        {
          plannedStart: jDay(from),
          plannedEnd: jDay(to),
          ...(total !== null && { total }),
        },
        R(),
      );
    }
  });

  /** Ticks sub-phases (codes) and checks (indexes) of a phase as Rroni. */
  const fieldTick = (
    when: Date,
    phase: FieldPhaseKey,
    codes: string[],
    checks: number[],
  ) =>
    t.add(when, `Gjakovë: kontrollet ${phase}`, async () => {
      for (const code of codes) {
        await c.field.tickSubphase(proj('gjakove'), code, { done: true }, R());
      }
      for (const index of checks) {
        await c.field.tickCheck(
          proj('gjakove'),
          phase,
          index,
          { done: true },
          R(),
        );
      }
    });
  const phaseDone = (when: Date, phase: FieldPhaseKey) =>
    t.add(when, `Gjakovë: ${phase} e kryer`, async () => {
      await c.field.updatePhase(
        proj('gjakove'),
        phase,
        { done: true, confirm: true },
        R(),
      );
    });

  // Faza 0: the office work, before anyone goes on site.
  t.add(at(jOffset(1) - 19, '09:00'), 'Gjakovë: zyra fillon', async () => {
    await c.field.updatePhase(
      proj('gjakove'),
      FieldPhaseKey.OFFICE,
      { status: 'IN_PROGRESS' },
      R(),
    );
  });
  fieldTick(at(jOffset(1) - 14, '15:00'), FieldPhaseKey.OFFICE, ['0.1'], [0]);
  fieldTick(at(jOffset(1) - 9, '12:00'), FieldPhaseKey.OFFICE, ['0.2'], [1]);
  fieldTick(
    at(jOffset(1) - 4, '11:00'),
    FieldPhaseKey.OFFICE,
    ['0.3', '0.4'],
    [2, 3],
  );
  phaseDone(at(jOffset(1) - 4, '11:30'), FieldPhaseKey.OFFICE);

  interface DemoReport {
    day: number;
    phase: FieldPhaseKey;
    values: Record<string, unknown>;
    workDone: string;
    zone?: { block: string; rowsFrom: number; rowsTo: number };
    problems?: string;
    needs?: string;
    needLines?: { sku: string; quantity: number }[];
    planTomorrow?: string;
    photos?: number;
    review: 'APPROVE' | 'RETURN' | 'NONE';
    note?: string;
    stockRequests?: boolean;
    sent?: string;
    licensedPhotos?: string[];
  }

  /** The worker sends it from the site; Rroni reviews it the same evening. */
  const report = (r: DemoReport) => {
    let reportId = 0;
    const sent = r.sent ?? '16:10';
    t.add(
      jAt(r.day, sent),
      `Gjakovë: raporti J${r.day} ${r.phase}`,
      async () => {
        const files: Express.Multer.File[] = [];
        for (const sku of r.licensedPhotos ?? []) {
          const credit = readPhotoCredits()[sku];
          if (!credit) continue;
          const ext = credit.file.split('.').pop()!.toLowerCase();
          files.push(
            await upload(
              c,
              readFileSync(join(PHOTO_DIR, credit.file)),
              credit.file,
              PHOTO_MIME[ext] ?? 'application/octet-stream',
            ),
          );
        }
        files.push(...(await photos(r.photos ?? 0, r.day % 5, 1)));
        const [h, m] = sent.split(':').map(Number);
        const taken = files.map((_, i) => {
          const when = jAt(r.day, sent);
          when.setHours(h, m - 30 + i * 7);
          // Never after the moment the script runs.
          const takenAt = new Date(
            Math.min(when.getTime(), Date.now() - 600_000),
          );
          return {
            takenAt: takenAt.toISOString(),
            ...near(r.day * 3 + i),
            fieldKey: null as string | null,
          };
        });
        const created = await c.fieldReports
          .submit(
            { id: W(), kind: 'FIELD_WORKER' },
            {
              projectId: proj('gjakove'),
              phase: r.phase,
              workDone: r.workDone,
              values: JSON.stringify(r.values),
              zone: r.zone ? JSON.stringify(r.zone) : undefined,
              problems: r.problems,
              needs: r.needs,
              needLines: r.needLines
                ? JSON.stringify(
                    r.needLines.map((l) => ({
                      productId: prod(l.sku),
                      quantity: l.quantity,
                    })),
                  )
                : undefined,
              planTomorrow: r.planTomorrow,
              photoMeta: JSON.stringify(taken),
            },
            { photos: files, problemPhotos: [], files: [], voice: null },
          )
          .finally(() => c.storage.discardUploads(files)); // like the app's cleanup
        reportId = created.id;
      },
    );
    if (r.review === 'APPROVE') {
      t.add(
        jAt(r.day, '17:35'),
        `Gjakovë: pranim J${r.day} ${r.phase}`,
        async () => {
          await c.fieldReports.approve(
            reportId,
            { createStockRequests: r.stockRequests ?? false },
            R(),
          );
        },
      );
    } else if (r.review === 'RETURN') {
      t.add(
        jAt(r.day, '17:40'),
        `Gjakovë: kthim J${r.day} ${r.phase}`,
        async () => {
          await c.fieldReports.returnReport(reportId, { note: r.note! }, R());
        },
      );
    }
  };

  // Faza 1 · Matja (J1–J3)
  report({
    day: 1,
    phase: FieldPhaseKey.SURVEY,
    values: { pointsToday: 60, boundaryMismatch: { value: false, note: null } },
    workDone: 'Kufijtë dhe pikat kufitare të shenjuara; 2 repere të vendosura.',
    planTomorrow: 'Incizimi topografik i bllokut B',
    photos: 1,
    review: 'APPROVE',
  });
  report({
    day: 2,
    phase: FieldPhaseKey.SURVEY,
    values: { pointsToday: 80, pullOutTest: 12.5 },
    workDone: 'Incizimi topografik dhe 4 shtylla provë me testin e tërheqjes.',
    planTomorrow: 'Piketimi i rreshtave të bllokut A dhe B',
    photos: 1,
    review: 'APPROVE',
  });
  report({
    day: 3,
    phase: FieldPhaseKey.SURVEY,
    values: { pointsToday: 60 },
    workDone: 'Piketimi i rreshtave, kanaleve dhe stacionit të inverterëve.',
    photos: 1,
    review: 'APPROVE',
  });
  fieldTick(
    jAt(3, '17:50'),
    FieldPhaseKey.SURVEY,
    ['1.1', '1.2', '1.3', '1.4', '1.5'],
    [0, 1, 2, 3],
  );
  phaseDone(jAt(3, '18:00'), FieldPhaseKey.SURVEY);

  // Faza 2 · Terreni (J2–J5)
  report({
    day: 2,
    phase: FieldPhaseKey.SITE,
    values: { roadMeters: 120, trucks: 9 },
    workDone: 'Kontejneri, gardhi i përkohshëm dhe 120 m rrugë me zhavorr.',
    photos: 1,
    review: 'APPROVE',
    sent: '16:30',
  });
  report({
    day: 3,
    phase: FieldPhaseKey.SITE,
    values: {
      roadMeters: 150,
      trucks: 11,
      deliveriesDamaged: { value: false, note: null },
    },
    workDone: '150 m rrugë; u pranua dërgesa e konstruksionit pa dëmtime.',
    photos: 1,
    review: 'APPROVE',
    sent: '16:30',
  });
  report({
    day: 4,
    phase: FieldPhaseKey.SITE,
    values: { roadMeters: 140, trucks: 10 },
    workDone: '140 m rrugë dhe kanali anësor i drenazhimit.',
    photos: 1,
    review: 'APPROVE',
    sent: '16:30',
  });
  report({
    day: 5,
    phase: FieldPhaseKey.SITE,
    values: { roadMeters: 90, trucks: 6 },
    workDone: 'Rruga kryesore u përfundua (500 m) dhe u ngjesh.',
    photos: 1,
    review: 'APPROVE',
    sent: '16:30',
  });
  fieldTick(
    jAt(5, '17:50'),
    FieldPhaseKey.SITE,
    ['2.1', '2.2', '2.3', '2.4', '2.5', '2.6', '2.7'],
    [0, 1, 2, 3],
  );
  phaseDone(jAt(5, '18:00'), FieldPhaseKey.SITE);

  // Faza 3 · Shtyllat (J4–J8, 310 of 576 approved; today 86 waiting)
  const piles: [number, number, string, number, number][] = [
    [4, 40, 'A', 1, 2],
    [5, 55, 'A', 3, 4],
    [6, 65, 'A', 5, 7],
    [7, 70, 'A', 8, 10],
    [8, 80, 'A', 11, 12],
  ];
  for (const [day, n, block, from, to] of piles) {
    report({
      day,
      phase: FieldPhaseKey.PILES,
      values: {
        pilesToday: n,
        rowZone: { block, rowsFrom: from, rowsTo: to },
        ...(day === 6 && { refusals: 2 }),
      },
      zone: { block, rowsFrom: from, rowsTo: to },
      workDone: `${n} shtylla të ngulura, blloku ${block} rreshtat ${from}–${to}.`,
      ...(day === 6 && {
        problems: '2 shtylla me gur në rreshtin 6; u bë shpim paraprak.',
        needs: '2 konstruksione rezervë nga magazina.',
        needLines: [{ sku: 'KON-PJ4', quantity: 2 }],
        stockRequests: true,
      }),
      planTomorrow: `Rreshtat ${to + 1}–${to + 3}`,
      photos: 1,
      review: 'APPROVE',
      sent: '16:00',
    });
  }
  fieldTick(jAt(5, '18:10'), FieldPhaseKey.PILES, ['3.1', '3.2'], []);
  fieldTick(jAt(7, '18:10'), FieldPhaseKey.PILES, ['3.3'], [1]);

  // Faza 4 · Konstruksioni (J5–J10, 7 of 24 rows)
  for (const [day, n] of [
    [6, 2],
    [7, 2],
    [8, 3],
  ]) {
    report({
      day,
      phase: FieldPhaseKey.STRUCTURE,
      values: {
        rowsToday: n,
        measuredAngle: 25,
        boltsChecked: { value: true, note: null },
      },
      workDone: `${n} rreshta të montuar (mbajtëset dhe profilet), këndi 25°.`,
      photos: 1,
      review: 'APPROVE',
      sent: '16:20',
    });
  }
  fieldTick(jAt(7, '18:15'), FieldPhaseKey.STRUCTURE, ['4.1'], []);

  // Faza 5 · Kanalet (J6–J11): one approved, yesterday's returned.
  report({
    day: 7,
    phase: FieldPhaseKey.TRENCHES,
    values: {
      trenchMeters: 120,
      cableMeters: { DC: 240, tokëzim: 120 },
      measuredDepth: 0.8,
    },
    workDone: '120 m kanal i hapur nga blloku A te stacioni, me shtrat rëre.',
    photos: 1,
    review: 'APPROVE',
    sent: '16:40',
  });
  report({
    day: 8,
    phase: FieldPhaseKey.TRENCHES,
    values: {
      trenchMeters: 150,
      cableMeters: { DC: 300, AC: 150 },
      coveredSegments: 2,
      measuredDepth: 0.85,
    },
    workDone: '150 m kanal; 2 segmente të mbuluara pas shtrimit të kabllove.',
    planTomorrow: 'Kanali i bllokut B',
    photos: 0,
    review: 'RETURN',
    note: 'Mungon foto e kanalit para mbulimit',
    sent: '16:40',
  });

  // Today (J9): 86 piles, waiting for Rroni, with photos from the site.
  report({
    day: 9,
    phase: FieldPhaseKey.PILES,
    values: {
      pilesToday: 86,
      rowZone: { block: 'B', rowsFrom: 1, rowsTo: 4 },
      refusals: 2,
      outOfTolerance: {
        value: 1,
        note: 'Shtylla B4-7: 3 cm jashtë lartësisë',
      },
    },
    zone: { block: 'B', rowsFrom: 1, rowsTo: 4 },
    workDone: '86 shtylla të ngulura, blloku B rreshtat 1–4.',
    problems: '2 shtylla me gur në rreshtin 4',
    needs: 'Makinë shpimi nesër; 2 shtylla rezervë nga magazina',
    planTomorrow: 'Rreshtat 5–8 të bllokut B',
    licensedPhotos: ['KON-PJ4', 'PNL-580B', 'KAB-6'],
    review: 'NONE',
    sent: '15:40',
  });

  // ---------- Damaged goods ("Malli i dëmtuar") ----------

  // (a) In the received panel shipment, two mounting sets with bent rails:
  // still in the warehouse, waiting for Besi's decision (not free).
  t.add(at(-15, '12:10'), 'Dëmtim: konstruksioni nga dërgesa', async () => {
    const credit = readPhotoCredits()['KON-PJ4'];
    const photos: Express.Multer.File[] = [];
    if (credit) {
      // The product's own (licensed) photo stands in for the phone picture.
      const name = credit.file.replace(/[\\/]/g, '');
      const ext = name.split('.').pop()?.toLowerCase() ?? '';
      photos.push(
        await upload(
          c,
          readFileSync(join(PHOTO_DIR, name)),
          name,
          PHOTO_MIME[ext] ?? 'application/octet-stream',
        ),
      );
    }
    await c.damage.create(
      {
        productId: prod('KON-PJ4'),
        quantity: 2,
        location: DamageLocation.ARRIVAL,
        description: 'Shina të përkulura nga transporti',
        shipmentId: panelShipment.id,
      },
      photos,
      B(),
    );
  });

  // (b) On site in Prishtinë: a panel cracked while mounting (it had
  // already left the warehouse: no stock change, a line in the history).
  t.add(at(-1, '15:20'), 'Dëmtim: panel në Prishtinë', async () => {
    await c.damage.create(
      {
        productId: prod('PNL-550'),
        quantity: 1,
        location: DamageLocation.SITE,
        description: 'Xhami i plasaritur gjatë montimit',
        projectId: proj('prishtine'),
      },
      [],
      R(),
    );
  });

  // (c) A hybrid inverter that doesn't start, found in the warehouse and
  // sent back to the supplier a week ago (DAMAGED movement, −1).
  const faulty = { id: 0 };
  t.add(at(-8, '10:40'), 'Dëmtim: invertori me defekt', async () => {
    const report = await c.damage.create(
      {
        productId: prod('INV-H10'),
        quantity: 1,
        location: DamageLocation.WAREHOUSE,
        description: 'Nuk ndizet — defekt fabrike',
      },
      [],
      A(),
    );
    faulty.id = report.id;
  });
  t.add(at(-7, '09:30'), 'Vendim: invertori kthehet', async () => {
    await c.damage.decide(
      faulty.id,
      {
        decision: DamageStatus.RETURNED,
        note: 'Kthehet te furnitori me dërgesën e ardhshme',
      },
      B(),
    );
  });

  // ======================= Kantina e verës, Suharekë (INSTALLATION) =========
  // Shows both ways goods reach a site without entering the depot: part of a
  // container sent on to the site when it arrived ("ndarja"), and inverters
  // ordered straight to the site, still on the way.
  createProject('suhareke', at(-40, '10:00'), {
    siteType: SiteType.BUSINESS,
    siteDescription: 'kantinë me depo vere dhe sallë shijimi',
    capacityKw: 60,
    valueEur: 42000,
    manager: 'rroni',
    dueIn: -38,
    monthlyConsumptionKwh: 7200,
    contactName: 'Pronari i kantinës',
    contactPhone: '+383 44 270 931',
  });
  pass('suhareke', S.REQUEST, S.VISIT, -38, R, -35);
  event(
    'suhareke',
    at(-38, '16:30'),
    -35,
    '10:00',
    'Vizita në kantinë',
    ProjectEventKind.VISIT,
    'Çatia e depos dhe e sallës, paneli elektrik',
    { status: ProjectEventStatus.DONE, when: at(-35, '12:00') },
  );
  pass('suhareke', S.VISIT, S.OFFER, -33, R, -29);
  calculation('suhareke', at(-32, '15:00'), {
    annualKwh: 86400,
    city: 'Suharekë',
    roofAreaM2: 420,
    distanceM: 35,
    roofType: RoofType.FLAT,
  });
  pass('suhareke', S.OFFER, S.CONTRACT, -27, R, -22);
  invoice('suhareke', -26, -19, 12600, 'Paradhënia 30%', { dayN: -24 });
  pass('suhareke', S.CONTRACT, S.MATERIAL, -20, R, -4);

  // The container arrives: 110 panels and 20 sets of mounting go straight
  // on to the winery; the rest enters the depot.
  const split = shipment(
    SHIPMENT_SPLIT,
    'panel',
    at(-31, '09:00'),
    -8,
    null,
    [
      ['PNL-550', 200],
      ['KON-PJ4', 40],
    ],
    'Ningbo → Durrës · një pjesë shkon direkt te kantina',
  );
  const splitPart = { id: 0 };
  t.add(at(-8, '11:00'), `Pranimi ${SHIPMENT_SPLIT}`, async () => {
    await c.shipments.receive(
      split.id,
      {
        receivedAt: dayStr(-8),
        toSites: [
          {
            projectId: proj('suhareke'),
            lines: [
              { productId: prod('PNL-550'), quantity: 110 },
              { productId: prod('KON-PJ4'), quantity: 20 },
            ],
          },
        ],
      },
      B(),
    );
    const parts = await p.shipment.findMany({
      where: { splitFromId: split.id },
      select: { id: true },
    });
    splitPart.id = parts[0]?.id ?? 0;
    c.manifest.shipments.push(...parts.map((x) => x.id));
    await c.saveManifest();
  });
  t.add(at(-6, '14:00'), 'Kantina: malli arriti në terren', async () => {
    await c.shipments.deliverToSite(
      splitPart.id,
      { receivedAt: dayStr(-6) },
      R(),
    );
  });

  // Inverters ordered straight to the site: on the way, Rroni confirms
  // them when they arrive (the "Direkt në terren" tab).
  t.add(at(-15, '10:00'), `Dërgesa ${SHIPMENT_TO_SITE}`, async () => {
    const s = await c.shipments.create(
      {
        name: SHIPMENT_TO_SITE,
        origin: 'Kinë',
        supplierId: ids.suppliers.inverter,
        projectId: proj('suhareke'),
        expectedAt: dayStr(2),
        notes: 'Shkon direkt te kantina, nuk hyn në depo',
        lines: [{ productId: prod('INV-G50'), quantity: 1 }],
      },
      E,
    );
    c.manifest.shipments.push(s.id);
    await c.saveManifest();
  });
  pass('suhareke', S.MATERIAL, S.INSTALLATION, -3, R, 6);
  event(
    'suhareke',
    at(-3, '17:00'),
    -2,
    '07:30',
    'Fillon montimi i konstruksionit',
    ProjectEventKind.INSTALL,
    'Ekipi i Agonit, 3 ditë',
    { status: ProjectEventStatus.DONE, when: at(-2, '16:00'), by: A },
  );
  event(
    'suhareke',
    at(-3, '17:05'),
    3,
    '08:00',
    'Montimi i invertorit',
    ProjectEventKind.INSTALL,
    'Pas mbërritjes së invertorit',
  );
  fieldReport(
    'suhareke',
    at(-1, '17:30'),
    A,
    'Konstruksioni i depos u montua, 64 panele të vendosura. Nesër vazhdojmë me sallën.',
    3,
    2,
    0.5,
  );

  // ======================= Shtëpi private, Vushtrri (CONTRACT) ===============
  // The advance invoice is overdue, and the client wants the inverter moved.
  createProject('vushtrri', at(-25, '09:30'), {
    siteType: SiteType.HOME,
    siteDescription: 'shtëpi dykatëshe',
    capacityKw: 10,
    batteryKwh: 10,
    valueEur: 11200,
    manager: 'agoni',
    dueIn: -23,
    monthlyConsumptionKwh: 1100,
  });
  pass('vushtrri', S.REQUEST, S.VISIT, -23, R, -20);
  event(
    'vushtrri',
    at(-23, '16:00'),
    -21,
    '15:00',
    'Vizita te klienti',
    ProjectEventKind.VISIT,
    'Çatia dhe garazhi për baterinë',
    { status: ProjectEventStatus.DONE, when: at(-21, '16:30') },
  );
  pass('vushtrri', S.VISIT, S.OFFER, -19, R, -14);
  pass('vushtrri', S.OFFER, S.CONTRACT, -12, R, 3);
  invoice('vushtrri', -11, -4, 3360, 'Paradhënia 30%');
  t.add(at(-2, '12:00'), 'Vushtrri: problem', async () => {
    await c.work.addIssue(
      proj('vushtrri'),
      {
        title: 'Klienti kërkon invertorin në garazh, jo në bodrum',
        detail:
          'Duhet kablli DC më i gjatë (rreth 15 m) dhe ndryshim i ofertës.',
      },
      R(),
    );
  });

  // ======================= Hotel, Deçan (OFFER) ===============================
  createProject('decan', at(-6, '11:00'), {
    siteType: SiteType.BUSINESS,
    siteDescription: 'hotel me 24 dhoma dhe restorant',
    capacityKw: 25,
    batteryKwh: 20,
    manager: 'rroni',
    dueIn: -5,
    monthlyConsumptionKwh: 3100,
    contactName: 'Menaxherja e hotelit',
    contactPhone: '+383 49 455 120',
    notes: 'Erdhi nga panairi i energjisë në Prishtinë.',
  });
  pass('decan', S.REQUEST, S.VISIT, -5, R, -3);
  event(
    'decan',
    at(-5, '16:00'),
    -3,
    '11:00',
    'Vizita në hotel',
    ProjectEventKind.VISIT,
    'Çatia, kuzhina (konsumi i madh), vendi për baterinë',
    { status: ProjectEventStatus.DONE, when: at(-3, '13:00') },
  );
  pass('decan', S.VISIT, S.OFFER, -2, R, 2);
  calculation('decan', at(-1, '14:00'), {
    annualKwh: 37200,
    city: 'Deçan',
    roofAreaM2: 210,
    distanceM: 25,
    roofType: RoofType.PITCHED_TILE,
  });

  // ======================= Parku solar, Gjakovë: panele direkt në terren =====
  t.add(at(-10, '09:00'), `Dërgesa ${SHIPMENT_TO_PARK}`, async () => {
    const s = await c.shipments.create(
      {
        name: SHIPMENT_TO_PARK,
        origin: 'Kinë',
        supplierId: ids.suppliers.panel,
        projectId: proj('gjakove'),
        expectedAt: dayStr(5),
        notes: 'Blloku B · shkarkohet direkt në park',
        lines: [{ productId: prod('PNL-580B'), quantity: 300 }],
      },
      E,
    );
    c.manifest.shipments.push(s.id);
    await c.saveManifest();
  });

  // ---------- Leads ("Leads": people interested, not clients yet) ----------

  const LEADS: {
    dayN: number;
    lead: Parameters<LeadsService['create']>[0];
  }[] = [
    {
      dayN: -28,
      lead: {
        fullName: 'Fitore Rexhepi',
        phone: '+383 44 601 223',
        city: 'Prishtinë',
        partnerType: PartnerType.RESIDENTIAL,
        source: LeadSource.WEBSITE,
        status: LeadStatus.LOST,
        estimatedKw: 6,
        notes: 'Zgjodhi një ofertë më të lirë.',
      },
    },
    {
      dayN: -21,
      lead: {
        fullName: 'Driton Morina',
        company: 'Pika e gomave «Morina»',
        phone: '+383 45 210 877',
        city: 'Rahovec',
        partnerType: PartnerType.BUSINESS,
        source: LeadSource.REFERRAL,
        status: LeadStatus.QUALIFIED,
        estimatedKw: 20,
        notes:
          'Rekomanduar nga Kantina «Rrushi i Artë». Do vizitë pas 10 ditësh.',
      },
    },
    {
      dayN: -14,
      lead: {
        fullName: 'Shkolla fillore «Naim Frashëri»',
        phone: '+383 39 430 115',
        city: 'Pejë',
        partnerType: PartnerType.PUBLIC_INSTITUTION,
        source: LeadSource.EVENT,
        status: LeadStatus.CONTACTED,
        estimatedKw: 50,
        notes: 'Takim me komunën për buxhetin; tender i mundshëm.',
      },
    },
    {
      dayN: -9,
      lead: {
        fullName: 'Arben Shala',
        phone: '+383 49 777 402',
        city: 'Mitrovicë',
        partnerType: PartnerType.RESIDENTIAL,
        source: LeadSource.SOCIAL_MEDIA,
        status: LeadStatus.CONTACTED,
        estimatedKw: 8,
        notes: 'Pyeti për bateri. I dërguam çmimet orientuese.',
      },
    },
    {
      dayN: -6,
      lead: {
        fullName: 'Merita Krasniqi',
        company: 'Market «Krasniqi»',
        phone: '+383 44 318 640',
        city: 'Ferizaj',
        partnerType: PartnerType.BUSINESS,
        source: LeadSource.PHONE,
        status: LeadStatus.QUALIFIED,
        estimatedKw: 30,
        notes: 'Frigoriferët punojnë 24 orë; fatura mujore rreth 900 €.',
      },
    },
    {
      dayN: -3,
      lead: {
        fullName: 'Valon Berisha',
        phone: '+383 45 902 336',
        city: 'Gjilan',
        partnerType: PartnerType.RESIDENTIAL,
        source: LeadSource.WALK_IN,
        status: LeadStatus.NEW,
        estimatedKw: 10,
      },
    },
    {
      dayN: -1,
      lead: {
        fullName: 'Elektro Servis «Volt»',
        email: 'info@volt-servis.example',
        city: 'Prizren',
        partnerType: PartnerType.RESELLER,
        source: LeadSource.WEBSITE,
        status: LeadStatus.NEW,
        notes: 'Duan të shesin panelet tona në rajonin e Prizrenit.',
      },
    },
    {
      dayN: 0,
      lead: {
        fullName: 'Lirie Hoti',
        phone: '+383 44 115 980',
        city: 'Deçan',
        partnerType: PartnerType.RESIDENTIAL,
        source: LeadSource.REFERRAL,
        status: LeadStatus.NEW,
        estimatedKw: 7,
        notes: 'E rekomandoi Hotel «Bjeshka».',
      },
    },
  ];
  for (const { dayN, lead } of LEADS) {
    t.add(at(dayN, '10:45'), `Lead ${lead.fullName}`, async () => {
      const created = await c.leads.create(lead);
      (c.manifest.leads ??= []).push(created.id);
      await c.saveManifest();
    });
  }

  // ---------- Meetings ("Takimet") ----------

  const meeting = (
    dayN: number,
    hm: string,
    input: Omit<Parameters<WorkService['createMeeting']>[0], 'heldAt'>,
  ) =>
    t.add(at(dayN, hm), `Takimi ${input.title}`, async () => {
      const created = await c.workService.createMeeting(
        { ...input, heldAt: `${dayStr(dayN)}T${hm}:00` },
        E,
      );
      (c.manifest.meetings ??= []).push(created.id);
      await c.saveManifest();
    });
  const team = () =>
    [
      ids.employees.rroni,
      ids.employees.besi,
      ids.employees.agoni,
      ids.employees.edon,
    ].filter((id): id is number => id !== null && id !== undefined);

  meeting(-7, '09:00', {
    title: 'Takimi javor i ekipit',
    rawNotes:
      'Kantina: kontejneri arrin të shtunën, 110 panele direkt në terren. ' +
      'Vushtrri: paradhënia ende pa u paguar. Deçan: vizita e mërkurë.',
    summary:
      'Plani i javës: pranimi i kontejnerit, montimi në kantinë, ndjekja e pagesave.',
    decisions: [
      'Panelet e kantinës shkojnë direkt në terren, pa hyrë në depo',
      'Arta e thërret klientin e Vushtrrisë për paradhënien',
    ],
    projectId: proj('suhareke'),
    attendeeIds: team(),
    tasks: [
      {
        title: 'Përgatit ekipin për montimin në kantinë',
        assigneeId: ids.employees.agoni,
        dueDate: `${dayStr(-4)}T16:00:00`,
      },
    ],
  });
  meeting(-2, '13:30', {
    title: 'Takim me hotelin në Deçan',
    rawNotes:
      'Menaxherja do bateri për mbrëmjet (restoranti). Buxheti rreth 30 000 €.',
    summary: 'Oferta me 25 kW dhe 20 kWh bateri; afati i ofertës 2 ditë.',
    decisions: ['Oferta me dy variante: me dhe pa bateri'],
    projectId: proj('decan'),
    attendeeIds: [ids.employees.rroni].filter(
      (id): id is number => id !== undefined,
    ),
    tasks: [
      {
        title: 'Dërgo ofertën me dy variante te hoteli',
        assigneeId: ids.employees.rroni,
        dueDate: `${dayStr(1)}T12:00:00`,
      },
    ],
  });

  // ---------- Calendar ("Kalendari"): the coming days ----------

  const calendar = (
    createdIn: number,
    input: Parameters<CalendarService['createEntry']>[0],
  ) =>
    t.add(at(createdIn, '08:30'), `Kalendari ${input.title}`, async () => {
      const created = await c.calendar.createEntry(input, E);
      // The answer is the calendar item, keyed "entry-<id>".
      const id = Number(created.key.replace('entry-', ''));
      (c.manifest.calendarEntries ??= []).push(id);
      await c.saveManifest();
    });
  calendar(-3, {
    title: 'Takim me furnitorin e invertorëve (online)',
    date: dayStr(1),
    time: '10:00',
    endTime: '11:00',
    category: CalendarCategory.MEETING,
    note: 'Çmimet për porosinë e dimrit',
  });
  calendar(-2, {
    title: 'Montimi i invertorit, kantina',
    date: dayStr(3),
    time: '08:00',
    endTime: '14:00',
    category: CalendarCategory.SITE,
    projectId: proj('suhareke'),
  });
  calendar(-2, {
    title: 'Afati: oferta për hotelin në Deçan',
    date: dayStr(2),
    category: CalendarCategory.DEADLINE,
    projectId: proj('decan'),
  });
  calendar(-1, {
    title: 'Paradhënia e Vushtrrisë (e vonuar)',
    date: dayStr(1),
    category: CalendarCategory.MONEY,
    projectId: proj('vushtrri'),
    note: 'Arta e thërret klientin',
  });
  calendar(-1, {
    title: 'Panelet për parkun solar arrijnë në Gjakovë',
    date: dayStr(5),
    category: CalendarCategory.DELIVERY,
    projectId: proj('gjakove'),
  });
  calendar(0, {
    title: 'Inventari mujor i depos',
    date: dayStr(7),
    time: '08:00',
    category: CalendarCategory.OTHER,
    note: 'Besi me ekipin',
  });

  // ---------- Run ----------

  let stepCount = 0;
  try {
    stepCount = await t.run(c);
  } finally {
    // Eriola's notifications from the steps above (each project, request…)
    // are replaced by the few chosen below.
    await p.notification.deleteMany({
      where: {
        userId: ADMIN_USER_ID,
        id: { gt: notificationMark },
        createdAt: { gte: new Date(runStart.getTime() - 60_000) },
      },
    });
    await c.saveManifest();
  }

  // ---------- Finishing touches (no history lines, updatedAt kept) ----------

  const cosmetic: Partial<Record<ProjectKey, Prisma.ProjectUpdateInput>> = {
    peje: {
      nextStep: 'Kërkesë nga faqja e internetit, pret thirrjen e parë',
      roofDescription: 'Çati e sheshtë, rreth 450 m²',
    },
    mitrovice: {
      nextStep: 'Vizita në terren sot në 09:00',
      roofDescription: 'Strehë metalike mbi pompat, rreth 300 m²',
    },
    podujeve: {
      nextStep: 'Drafti i ofertës gati për kontroll',
      roofDescription: 'E pjerrët · tjegull, rreth 55 m²',
      inverter: 'On-grid 8 kW, trefazor',
    },
    ferizaj: {
      nextStep: 'Pret aprovimin për kyçje (KEDS)',
      roofDescription: 'Llamarinë, rreth 1 400 m²',
      panels: '218 × 550 W',
      inverter: '2 × on-grid 50 kW, trefazor',
      installer: 'Ekipi i kontraktorit',
    },
    fushe: {
      nextStep: '24 panele presin miratimin e Besit',
      roofDescription: 'E pjerrët · tjegull, rreth 80 m²',
      panels: '24 × 550 W',
      inverter: 'On-grid 12 kW, trefazor',
    },
    prizren: {
      nextStep: 'Materiali i rezervuar, pret paradhënien',
      roofDescription: 'E pjerrët · llamarinë, rreth 70 m²',
      panels: '18 × 550 W',
      inverter: 'Hibrid 10 kW, trefazor',
      connection: GridConnection.HYBRID,
    },
    prishtine: {
      nextStep: 'Instalimi: dita 3 nga 5',
      roofDescription: 'E sheshtë, rreth 600 m²',
      inverter: 'On-grid 50 kW, trefazor',
      installer: 'Ekipi i kontraktorit',
      connection: GridConnection.ON_GRID,
    },
    gjilan: {
      nextStep: `Dorëzimi te klienti më ${dm(1)}`,
      roofDescription: 'E pjerrët · tjegull, rreth 65 m²',
      panels: '18 × 550 W',
      inverter: 'Hibrid 10 kW, trefazor',
      connection: GridConnection.HYBRID,
      installer: 'Agoni dhe ekipi',
    },
    lipjan: {
      nextStep: 'Kontrolli i parë i garancisë në janar',
      roofDescription: 'Konstruksion në tokë',
      panels: '104 × 580 W bifacial',
      inverter: 'On-grid 50 kW, trefazor',
      installer: 'Agoni dhe ekipi i kontraktorit',
    },
  };
  for (const [key, data] of Object.entries(cosmetic) as [
    ProjectKey,
    Prisma.ProjectUpdateInput,
  ][]) {
    const row = await p.project.findUniqueOrThrow({
      where: { id: proj(key) },
      select: { updatedAt: true },
    });
    await p.project.update({
      where: { id: proj(key) },
      data: { ...data, updatedAt: row.updatedAt },
    });
  }

  // Older notifications of the demo users count as read.
  const old = await p.notification.findMany({
    where: {
      userId: { in: c.manifest.users },
      createdAt: { lt: at(-1, '00:00') },
      readAt: null,
    },
    select: { id: true, createdAt: true },
  });
  for (const n of old) {
    await p.notification.update({
      where: { id: n.id },
      data: { readAt: new Date(n.createdAt.getTime() + 2 * 60 * 60 * 1000) },
    });
  }

  // ---------- Eriola's bell: a few recent ones ----------

  const now = Date.now();
  const recent = (d: Date) => new Date(Math.min(d.getTime(), now - 60_000));
  const ferizajLate = 11;
  const curated: Prisma.NotificationCreateManyInput[] = [
    {
      userId: ADMIN_USER_ID,
      type: 'STOCK_REQUEST_NEW',
      title: 'Rroni kërkon 24 copë Panel solar monokristalor 550 W',
      body: TITLES.fushe,
      link: '/stock?tab=requests',
      createdAt: recent(at(0, '09:12')),
    },
    {
      userId: ADMIN_USER_ID,
      type: 'DAMAGE_REPORTED',
      title:
        'Rroni raportoi 1 copë Panel solar monokristalor 550 W të dëmtuara',
      body: `Në objekt · ${TITLES.prishtine} · Xhami i plasaritur gjatë montimit`,
      link: '/stock?tab=damaged',
      createdAt: recent(at(-1, '15:20')),
    },
    {
      userId: ADMIN_USER_ID,
      type: 'PROJECT_LATE',
      title: `${TITLES.ferizaj} është ${ferizajLate} ditë me vonesë`,
      body: 'Kyçja (KEDS) · KEDS nuk është përgjigjur prej 26 ditësh',
      link: `/projects/${proj('ferizaj')}`,
      createdAt: recent(at(0, '08:00')),
    },
    {
      userId: ADMIN_USER_ID,
      type: 'FIELD_REPORT_SUBMITTED',
      title: `${FIELD_WORKER.fullName} dërgoi raportin: ${TITLES.gjakove}`,
      body: 'Faza 3 · Shtyllat · 86 shtylla të ngulura, blloku B rreshtat 1–4.',
      link: `/engineer/field/${proj('gjakove')}`,
      createdAt: recent(at(0, '15:40')),
    },
    {
      userId: ADMIN_USER_ID,
      type: 'STOCK_REQUEST_APPROVED',
      title: 'Kërkesa u miratua: 120 m Kabllo solare DC 6 mm²',
      body: `${TITLES.prishtine} · konfirmo shkarkimin nga depoja`,
      link: '/engineer',
      createdAt: at(-1, '14:00'),
    },
    {
      userId: ADMIN_USER_ID,
      type: 'SHIPMENT_IN_TRANSIT',
      title: `${SHIPMENT_IN_TRANSIT} është në rrugë`,
      body: `360 × Panel bifacial 580 W, 6 × Invertor hibrid 10 kW · arrin më ${format(parseISO(dayStr(21)), 'dd.MM.yyyy')}`,
      link: '/stock?tab=shipments',
      createdAt: at(-2, '10:00'),
    },
  ];
  for (const n of curated) {
    const created = await p.notification.create({ data: n });
    c.manifest.notifications.push(created.id);
  }

  // ---------- Manifest: files written ----------

  const files = await p.projectFile.findMany({
    where: { projectId: { in: c.manifest.projects } },
    select: { storagePath: true },
  });
  c.manifest.files = files.map((f) => f.storagePath);
  await c.saveManifest();

  return { stepCount };
}

// ---------------------------------------------------------------------------
// Find / remove
// ---------------------------------------------------------------------------

interface DemoSet {
  users: number[];
  employees: number[];
  roles: number[];
  partners: number[];
  projects: number[];
  products: number[];
  warehouses: number[];
  suppliers: number[];
  shipments: number[];
  calculations: number[];
  contractors: number[];
  notifications: number[];
  manifest: Manifest | null;
}

const uniq = (values: number[]) => [...new Set(values)].sort((a, b) => a - b);

async function findDemo(c: Ctx): Promise<DemoSet> {
  const p = c.prisma;
  const m = c.readManifest();
  const ids = <T extends { id: number }>(rows: T[]) => rows.map((r) => r.id);
  // Logins and employees are always recognisable by their e-mail domain.
  const byEmail = { email: { endsWith: DEMO_DOMAIN } };
  const users = uniq([
    ...(m?.users ?? []),
    ...ids(await p.user.findMany({ where: byEmail, select: { id: true } })),
  ]).filter((id) => id !== ADMIN_USER_ID);
  const employees = uniq([
    ...(m?.employees ?? []),
    ...ids(await p.employee.findMany({ where: byEmail, select: { id: true } })),
  ]);
  if (m) {
    // The manifest lists exactly what the script created.
    return {
      users,
      employees,
      roles: uniq(m.roles),
      partners: uniq(m.partners),
      projects: uniq(m.projects),
      products: uniq(m.products),
      warehouses: uniq(m.warehouses),
      suppliers: uniq(m.suppliers),
      shipments: uniq(m.shipments),
      calculations: uniq(m.calculations),
      contractors: uniq([
        ...(m.contractors ?? []),
        ...(await demoContractors(c)),
      ]),
      notifications: uniq(m.notifications),
      manifest: m,
    };
  }
  // No manifest (lost or a run that failed before writing it): the fixed
  // demo names. Warehouses and suppliers are left alone in that case.
  const partners = uniq(
    ids(
      await p.partner.findMany({
        where: { name: { in: Object.values(PARTNERS).map((x) => x.name) } },
        select: { id: true },
      }),
    ),
  );
  const projects = uniq(
    ids(
      await p.project.findMany({
        where: {
          title: { in: Object.values(TITLES) },
          partnerId: { in: partners },
        },
        select: { id: true },
      }),
    ),
  );
  const products = uniq(
    ids(
      await p.product.findMany({
        where: { sku: { in: DEMO_SKUS } },
        select: { id: true },
      }),
    ),
  );
  const roles = uniq(
    ids(
      await p.companyRole.findMany({
        where: {
          name: { in: ROLES.map((r) => r.name) },
          OR: [{ employeeId: null }, { employeeId: { in: employees } }],
        },
        select: { id: true },
      }),
    ),
  );
  const shipments = uniq(
    ids(
      await p.shipment.findMany({
        where: {
          name: { in: SHIPMENT_NAMES },
          lines: { every: { productId: { in: products } } },
        },
        select: { id: true },
      }),
    ),
  );
  return {
    users,
    employees,
    roles,
    partners,
    projects,
    products,
    warehouses: [],
    suppliers: [],
    shipments,
    calculations: [],
    contractors: await demoContractors(c),
    notifications: [],
    manifest: null,
  };
}

/** The demo contractor, when nothing outside the demo uses it. */
async function demoContractors(c: Ctx) {
  const rows = await c.prisma.contractor.findMany({
    where: {
      name: CONTRACTOR_NAME,
      workers: { every: { email: { endsWith: DEMO_DOMAIN } } },
      fieldPlans: {
        every: { project: { title: { in: Object.values(TITLES) } } },
      },
      projects: { none: {} },
    },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

const isEmpty = (d: DemoSet) =>
  !d.manifest &&
  [
    d.users,
    d.employees,
    d.partners,
    d.projects,
    d.products,
    d.shipments,
    d.roles,
    d.contractors,
  ].every((l) => l.length === 0);

async function removeDemo(c: Ctx, { dryRun }: { dryRun: boolean }) {
  const p = c.prisma;
  const d = await findDemo(c);
  const inP = { in: d.projects };
  const inPr = { in: d.products };
  const inU = { in: d.users };

  // Safety: nothing outside the demo may depend on what is about to go.
  const foreignRequests = await p.stockRequest.count({
    where: { requestedById: inU, productId: { notIn: d.products } },
  });
  const foreignItems = await p.projectItem.count({
    where: { productId: inPr, projectId: { notIn: d.projects } },
  });
  const foreignLines = await p.shipmentLine.count({
    where: { productId: inPr, shipmentId: { notIn: d.shipments } },
  });
  const foreignDamage = await p.damageReport.count({
    where: { reportedById: inU, productId: { notIn: d.products } },
  });
  const foreignField = await p.fieldReport.count({
    where: { submittedById: inU, projectId: { notIn: d.projects } },
  });
  if (
    foreignRequests ||
    foreignItems ||
    foreignLines ||
    foreignDamage ||
    foreignField
  ) {
    throw new Error(
      `Ndalur: të dhëna jo-demo varen nga demo (kërkesa: ${foreignRequests}, rreshta projekti: ${foreignItems}, rreshta dërgese: ${foreignLines}, raporte dëmtimi: ${foreignDamage}, raporte terreni: ${foreignField}). Asgjë nuk u fshi.`,
    );
  }

  // Field reports of the demo projects: their files are in field/{id}/.
  const fieldReports = (
    await p.fieldReport.findMany({
      where: { projectId: inP },
      select: { id: true },
    })
  ).map((r) => r.id);

  // Damage reports on demo products (with their photos and folders).
  const damageReports = (
    await p.damageReport.findMany({
      where: { productId: inPr },
      select: { id: true },
    })
  ).map((r) => r.id);

  const files = (
    await p.projectFile.findMany({
      where: { projectId: inP },
      select: { storagePath: true },
    })
  ).map((f) => f.storagePath);
  const allFiles = [...new Set([...files, ...(d.manifest?.files ?? [])])];

  const counts: [string, number][] = [
    [
      'Njoftime (Eriola, demo)',
      await p.notification.count({
        where: { id: { in: d.notifications }, userId: ADMIN_USER_ID },
      }),
    ],
    [
      'Njoftime (përdoruesit demo)',
      await p.notification.count({ where: { userId: inU } }),
    ],
    ['Fatura', await p.invoice.count({ where: { projectId: inP } })],
    [
      'Pagesa',
      await p.payment.count({ where: { invoice: { projectId: inP } } }),
    ],
    [
      'Lëvizje stoku',
      await p.stockMovement.count({ where: { productId: inPr } }),
    ],
    [
      'Kërkesa për material',
      await p.stockRequest.count({ where: { productId: inPr } }),
    ],
    ['Raporte dëmtimi', damageReports.length],
    [
      'Foto dëmtimi',
      await p.damagePhoto.count({ where: { reportId: { in: damageReports } } }),
    ],
    ['Dërgesa', d.shipments.length],
    [
      'Rreshta dërgese',
      await p.shipmentLine.count({
        where: {
          OR: [{ productId: inPr }, { shipmentId: { in: d.shipments } }],
        },
      }),
    ],
    [
      'Kalkulime',
      await p.solarCalculation.count({
        where: { OR: [{ id: { in: d.calculations } }, { createdById: inU }] },
      }),
    ],
    [
      'Varësi (pres nga)',
      await p.dependency.count({ where: { projectId: inP } }),
    ],
    [
      'Rikujtime',
      await p.followUp.count({ where: { dependency: { projectId: inP } } }),
    ],
    ['Detyra', await p.task.count({ where: { projectId: inP } })],
    ['Projekte', d.projects.length],
    [
      'Pika të listave',
      await p.projectChecklistItem.count({ where: { projectId: inP } }),
    ],
    [
      'Ngjarje (plani)',
      await p.projectEvent.count({ where: { projectId: inP } }),
    ],
    ['Raporte', await p.projectReport.count({ where: { projectId: inP } })],
    ['Plane terreni', await p.fieldPlan.count({ where: { projectId: inP } })],
    ['Raporte terreni', fieldReports.length],
    [
      'Skedarë terreni',
      await p.fieldReportFile.count({
        where: { reportId: { in: fieldReports } },
      }),
    ],
    [
      'Punëtorë terreni',
      await p.user.count({ where: { id: inU, kind: 'FIELD_WORKER' } }),
    ],
    ['Kontraktorë', d.contractors.length],
    ['Skedarë (DB)', await p.projectFile.count({ where: { projectId: inP } })],
    ['Skedarë (disk)', allFiles.length],
    ['Probleme', await p.projectIssue.count({ where: { projectId: inP } })],
    ['Historiku', await p.projectActivity.count({ where: { projectId: inP } })],
    [
      'Ndryshime faze',
      await p.phaseChange.count({ where: { projectId: inP } }),
    ],
    ['Partnerë (klientë)', d.partners.length],
    ['Produkte', d.products.length],
    [
      'Foto produktesh',
      await p.product.count({ where: { id: inPr, imagePath: { not: null } } }),
    ],
    ['Depo', d.warehouses.length],
    ['Furnitorë', d.suppliers.length],
    ['Role', d.roles.length],
    ['Përdorues', d.users.length],
    ['Punonjës', d.employees.length],
  ];
  const settings = d.manifest?.settings ?? null;

  console.log(
    dryRun
      ? '\nDo të fshiheshin (provë, asgjë nuk ndryshon):'
      : '\nPo fshihen:',
  );
  for (const [label, n] of counts) console.log(`  ${label.padEnd(30)} ${n}`);
  console.log(
    `  ${'Cilësimet e kalkulimit'.padEnd(30)} ${settings ? (settings.existed ? 'rikthehen si ishin' : 'fshihen (nuk ekzistonin)') : 'pa ndryshim'}`,
  );

  // Non-demo products: quantities must equal their ledger, before and after.
  const others = await p.product.findMany({
    where: { id: { notIn: d.products } },
    select: { id: true, sku: true, stockQuantity: true },
  });
  const sums = await p.stockMovement.groupBy({
    by: ['productId'],
    where: { productId: { in: others.map((o) => o.id) } },
    _sum: { quantity: true },
  });
  const touched = await p.stockMovement.count({
    where: {
      productId: { notIn: d.products },
      OR: [
        { projectId: inP },
        { userId: inU },
        { shipmentId: { in: d.shipments } },
      ],
    },
  });
  console.log(
    `  Produktet jo-demo: ${others.map((o) => `${o.sku} ${o.stockQuantity} (libri ${sums.find((s) => s.productId === o.id)?._sum.quantity ?? 0})`).join(', ') || '—'} · lëvizje demo mbi to: ${touched}`,
  );
  if (dryRun) return;

  await p.$transaction(
    async (tx) => {
      await tx.notification.deleteMany({
        where: {
          OR: [
            { id: { in: d.notifications }, userId: ADMIN_USER_ID },
            { userId: inU },
          ],
        },
      });
      await tx.invoice.deleteMany({ where: { projectId: inP } }); // payments cascade
      // Photos cascade; their folders go after the transaction.
      await tx.damageReport.deleteMany({
        where: { id: { in: damageReports } },
      });
      await tx.stockMovement.deleteMany({ where: { productId: inPr } });
      await tx.stockRequest.deleteMany({ where: { productId: inPr } });
      await tx.shipmentLine.deleteMany({ where: { productId: inPr } });
      await tx.shipment.deleteMany({
        where: { id: { in: d.shipments }, lines: { none: {} } },
      });
      await tx.solarCalculation.deleteMany({
        where: { OR: [{ id: { in: d.calculations } }, { createdById: inU }] },
      });
      // Leads, meetings and calendar entries: the ones the script made, and
      // any left on a demo project (they would only lose the link).
      const meetings = uniq([
        ...(d.manifest?.meetings ?? []),
        ...(
          await tx.meeting.findMany({
            where: { projectId: inP },
            select: { id: true },
          })
        ).map((x) => x.id),
      ]);
      await tx.task.deleteMany({ where: { meetingId: { in: meetings } } });
      await tx.meeting.deleteMany({ where: { id: { in: meetings } } });
      await tx.calendarEntry.deleteMany({
        where: {
          OR: [
            { id: { in: d.manifest?.calendarEntries ?? [] } },
            { projectId: inP },
          ],
        },
      });
      await tx.lead.deleteMany({
        where: { id: { in: d.manifest?.leads ?? [] } },
      });
      await tx.dependency.deleteMany({ where: { projectId: inP } }); // follow-ups cascade
      await tx.task.deleteMany({ where: { projectId: inP } });
      // Checklists, events, reports, files, issues, history, phase changes cascade.
      await tx.project.deleteMany({ where: { id: inP } });
      await tx.partner.deleteMany({
        where: { id: { in: d.partners }, projects: { none: {} } },
      });
      await tx.product.deleteMany({ where: { id: inPr } });
      if (settings) {
        if (settings.existed) {
          await tx.engineerSettings.update({
            where: { id: 1 },
            data: {
              data: settings.data as Prisma.InputJsonValue,
              updatedById: settings.updatedById,
            },
          });
        } else {
          await tx.engineerSettings.deleteMany({ where: { id: 1 } });
        }
      }
      await tx.warehouse.deleteMany({
        where: { id: { in: d.warehouses }, products: { none: {} } },
      });
      await tx.supplier.deleteMany({
        where: {
          id: { in: d.suppliers },
          products: { none: {} },
          shipments: { none: {} },
        },
      });
      await tx.companyRole.deleteMany({ where: { id: { in: d.roles } } });
      await tx.user.deleteMany({ where: { id: inU } });
      await tx.employee.deleteMany({ where: { id: { in: d.employees } } });
      // Only if nothing else came to use it meanwhile.
      await tx.contractor.deleteMany({
        where: {
          id: { in: d.contractors },
          workers: { none: {} },
          fieldPlans: { none: {} },
          projects: { none: {} },
        },
      });
    },
    { timeout: 120_000 },
  );

  for (const path of allFiles) await c.storage.remove(path);
  for (const id of d.projects) await c.storage.removeProjectDir(id);
  for (const id of d.products) await c.storage.removeDir(productPhotoDir(id));
  await c.damage.removeFolders(damageReports);
  await c.fieldReports.removeFolders(fieldReports);
  if (existsSync(c.manifestPath)) await unlink(c.manifestPath);
  console.log('Të dhënat demo u fshinë.');
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

async function summary(c: Ctx) {
  const p = c.prisma;
  const m = c.manifest;
  const inP = { projectId: { in: m.projects } };
  const rows: [string, number][] = [
    ['Punonjës', m.employees.length],
    ['Përdorues (demo)', m.users.length],
    ['Role të reja', m.roles.length],
    ['Depo', m.warehouses.length],
    ['Furnitorë', m.suppliers.length],
    ['Produkte', m.products.length],
    [
      'Foto produktesh',
      await p.product.count({
        where: { id: { in: m.products }, imagePath: { not: null } },
      }),
    ],
    [
      'Lëvizje stoku',
      await p.stockMovement.count({ where: { productId: { in: m.products } } }),
    ],
    [
      'Kërkesa për material',
      await p.stockRequest.count({ where: { productId: { in: m.products } } }),
    ],
    [
      'Raporte dëmtimi',
      await p.damageReport.count({ where: { productId: { in: m.products } } }),
    ],
    [
      'Foto dëmtimi',
      await p.damagePhoto.count({
        where: { report: { productId: { in: m.products } } },
      }),
    ],
    ['Dërgesa', m.shipments.length],
    ['Partnerë (klientë)', m.partners.length],
    ['Projekte', m.projects.length],
    ['Pika të listave', await p.projectChecklistItem.count({ where: inP })],
    ['Ngjarje', await p.projectEvent.count({ where: inP })],
    ['Raporte', await p.projectReport.count({ where: inP })],
    ['Skedarë', await p.projectFile.count({ where: inP })],
    ['Probleme', await p.projectIssue.count({ where: inP })],
    ['Historiku', await p.projectActivity.count({ where: inP })],
    ['Ndryshime faze', await p.phaseChange.count({ where: inP })],
    ['Kalkulime', m.calculations.length],
    ['Fatura', await p.invoice.count({ where: inP })],
    ['Pagesa', await p.payment.count({ where: { invoice: inP } })],
    ['Varësi', await p.dependency.count({ where: inP })],
    ['Rikujtime', await p.followUp.count({ where: { dependency: inP } })],
    ['Detyra', await p.task.count({ where: inP })],
    ['Njoftime (Eriola)', m.notifications.length],
    [
      'Njoftime (demo)',
      await p.notification.count({ where: { userId: { in: m.users } } }),
    ],
  ];
  console.log('\nU krijuan:');
  for (const [label, n] of rows) console.log(`  ${label.padEnd(24)} ${n}`);

  // Invariants: stock = ledger, project phase = stage map, 9 checklists.
  const products = await p.product.findMany({
    where: { id: { in: m.products } },
    select: { id: true, sku: true, stockQuantity: true },
  });
  const ledger = await p.stockMovement.groupBy({
    by: ['productId'],
    where: { productId: { in: m.products } },
    _sum: { quantity: true },
  });
  const bad = products.filter(
    (x) =>
      (ledger.find((l) => l.productId === x.id)?._sum.quantity ?? 0) !==
      x.stockQuantity,
  );
  const projects = await p.project.findMany({
    where: { id: { in: m.projects } },
    select: { id: true, title: true, stage: true, phase: true },
  });
  const badPhase = projects.filter(
    (x) => STAGE_BY_KEY[x.stage].phase !== x.phase,
  );
  const stages = await p.projectChecklistItem.groupBy({
    by: ['projectId'],
    where: inP,
    _count: { stage: true },
  });
  const distinct = await Promise.all(
    m.projects.map(
      async (id) =>
        (
          await p.projectChecklistItem.findMany({
            where: { projectId: id },
            distinct: ['stage'],
            select: { stage: true },
          })
        ).length,
    ),
  );
  console.log('\nKontrollet:');
  console.log(
    `  Stoku = libri i lëvizjeve: ${bad.length === 0 ? 'OK' : `GABIM ${bad.map((b) => b.sku).join(', ')}`}`,
  );
  console.log(
    `  Faza = harta e etapave:    ${badPhase.length === 0 ? 'OK' : `GABIM ${badPhase.map((b) => b.title).join(', ')}`}`,
  );
  console.log(
    `  5 lista për projekt:       ${distinct.every((n) => n === 5) && stages.length === m.projects.length ? 'OK' : 'GABIM'}`,
  );
  console.log(
    `  Stoku: ${products.map((x) => `${x.sku} ${x.stockQuantity}`).join(' · ')}`,
  );

  // Field execution: the Gjakovë park as the app computes it.
  const park = await p.project.findFirst({
    where: { id: { in: m.projects }, title: TITLES.gjakove },
    select: { id: true, stage: true },
  });
  if (park) {
    const detail = await c.field.detail(park.id);
    const reports = await p.fieldReport.groupBy({
      by: ['status'],
      where: { projectId: park.id },
      _count: { _all: true },
    });
    const phase = (key: FieldPhaseKey) =>
      detail.phases.find((x) => x.phase === key)!;
    const piles = phase(FieldPhaseKey.PILES);
    console.log('\nPuna në terren (Parku solar, Gjakovë):');
    console.log(
      `  Etapa tregtare: ${park.stage} · progresi në terren ${detail.fieldPct}% · faza aktuale ${detail.currentPhase}`,
    );
    console.log(
      `  Fazat: ${detail.phases.map((x) => `${x.number} ${x.status} ${x.pct}%`).join(' · ')}`,
    );
    console.log(
      `  Shtyllat: ${piles.done}/${piles.total} · ritmi ${piles.dailyRate}/ditë · ${piles.daysLeft} ditë të mbetura · parashikimi ${piles.forecastEnd} (plani ${piles.plannedEnd})${piles.warning ? ` · ${piles.warning}` : ''}`,
    );
    console.log(
      `  Konstruksioni: ${phase(FieldPhaseKey.STRUCTURE).done}/${phase(FieldPhaseKey.STRUCTURE).total} rreshta · Kanalet: ${phase(FieldPhaseKey.TRENCHES).done}/${phase(FieldPhaseKey.TRENCHES).total} m`,
    );
    console.log(
      `  Raportet: ${reports.map((r) => `${r.status} ${r._count._all}`).join(' · ')}`,
    );
    const ok =
      piles.done === 310 &&
      piles.total === 576 &&
      phase(FieldPhaseKey.STRUCTURE).done === 7 &&
      park.stage === ProjectStage.INSTALLATION;
    console.log(`  Kontrolli i numrave:        ${ok ? 'OK' : 'GABIM'}`);
    console.log(
      `\n  Hyrja e punëtorit në terren (vetëm demo): /terren/hyr · telefoni ${FIELD_WORKER.phone} (044 111 222) · PIN ${FIELD_WORKER.pin}`,
    );
  }
}

/**
 * What the demo must never touch: field data outside it. Compared before
 * and after a run (excluding the demo's own ids each time).
 */
async function nonDemoFieldSnapshot(c: Ctx, d: DemoSet) {
  const p = c.prisma;
  const notP = { notIn: d.projects };
  const rows = await Promise.all([
    p.fieldPlan.findMany({
      where: { projectId: notP },
      select: { id: true, updatedAt: true },
      orderBy: { id: 'asc' },
    }),
    p.fieldReport.findMany({
      where: { projectId: notP },
      select: { id: true, status: true, updatedAt: true },
      orderBy: { id: 'asc' },
    }),
    p.fieldPhase.findMany({
      where: { projectId: notP },
      select: { id: true, status: true, updatedAt: true },
      orderBy: { id: 'asc' },
    }),
    p.contractor.findMany({
      where: { id: { notIn: d.contractors } },
      select: { id: true, updatedAt: true },
      orderBy: { id: 'asc' },
    }),
    p.user.findMany({
      where: { id: { notIn: d.users } },
      select: { id: true, kind: true, active: true, updatedAt: true },
      orderBy: { id: 'asc' },
    }),
  ]);
  return JSON.stringify(rows);
}

// ---------------------------------------------------------------------------

async function main() {
  const args = process.argv.slice(2);
  const remove = args.includes('--remove');
  const dryRun = args.includes('--dry-run');
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  const c = new Ctx(app);
  try {
    const adminEmail = process.env.DEMO_ADMIN_EMAIL?.trim().toLowerCase();
    if (adminEmail) {
      const admin = await c.prisma.user.findUnique({
        where: { email: adminEmail },
        select: { id: true },
      });
      if (!admin) throw new Error(`Përdoruesi ${adminEmail} nuk u gjet`);
      ADMIN_USER_ID = admin.id;
    } else if (
      !(await c.prisma.user.findUnique({ where: { id: ADMIN_USER_ID } }))
    ) {
      // No Eriola (id 3) in this database: the first active administrator.
      const admin = await c.prisma.user.findFirst({
        where: {
          stockRole: StockRole.ADMIN,
          active: true,
          kind: 'STAFF',
          NOT: { email: { endsWith: DEMO_DOMAIN } },
        },
        orderBy: { id: 'asc' },
        select: { id: true, fullName: true },
      });
      if (!admin) throw new Error('Nuk ka asnjë administrator aktiv');
      ADMIN_USER_ID = admin.id;
      console.log(`Administratori i demos: ${admin.fullName} (id ${admin.id})`);
    }
    const before = await nonDemoFieldSnapshot(c, await findDemo(c));
    const verify = async () => {
      const after = await nonDemoFieldSnapshot(c, await findDemo(c));
      if (after !== before) {
        throw new Error(
          'GABIM: të dhënat jo-demo (terreni, përdoruesit, kontraktorët) ndryshuan!',
        );
      }
      console.log(
        '  Të dhënat jo-demo (terreni, përdoruesit, kontraktorët): pa ndryshim · OK',
      );
    };
    if (remove) {
      await removeDemo(c, { dryRun });
      await verify();
      return;
    }
    const existing = await findDemo(c);
    if (!isEmpty(existing)) {
      if (dryRun) {
        await removeDemo(c, { dryRun: true });
        return;
      }
      console.log(
        'Ka të dhëna demo nga një xhirim i mëparshëm: po krijohen nga e para.',
      );
      await removeDemo(c, { dryRun: false });
    } else if (dryRun) {
      console.log('Nuk ka të dhëna demo.');
      return;
    }
    console.log(`Po krijohen të dhënat demo për ${TODAY} (ora e Kosovës)…`);
    const { stepCount } = await createDemo(c);
    console.log(`${stepCount} hapa u kryen përmes shërbimeve të aplikacionit.`);
    await summary(c);
    await verify();
  } finally {
    await app.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
