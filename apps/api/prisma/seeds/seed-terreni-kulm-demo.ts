// DEMO data for roof projects in Terreni (local use): the three demo rows
// of the pack's reference screens (SPEC-terreni-kulm §5 and §6).
//
//   npm run seed:terreni:kulm:demo            create (or recreate) the demo
//   npm run seed:terreni:kulm:demo:remove     remove everything it created
//
// What it makes (rows only; the API services are not booted):
// - the roof template (seed-terreni-kulm.ts), if missing
// - "Demo · Fabrika Ferizaj" (FABRIKE, 600 kWp): the fixtures of
//   SPEC-terreni-kulm §5 on 19 Nov 2026 — phases 1–6 and 7.1 done, 7.2 at
//   1.368 / 2.052 U-profila, 7.3 at 19 / 57 stringje, 7.4 at 198 / 1.026
//   panele, 7.5 at 16%; 3 fields and 57 strings filled to match, the permit
//   track at step 3 of 7, approved reports that give the rates of the
//   screens (114 U-profila, 4 stringje, 48 panele a day) and 3 reports
//   still to review (one of them breaks the order rule on purpose)
// - "Demo · Depo logjistike Fushë Kosovë" (KULM, 450 kWp): in the office,
//   phase 5 of 6, 35%
// - "Demo · Qendra tregtare Gjilan" (KULM, 250 kWp): finished, 100%
//
// Demo rows are recognisable: project codes TERRENI-KULM-DEMO-*, logins
// *@demo-kulm.acesolar.local. Removal deletes exactly those. The phases
// show only with TERRENI_KULM_V1=true in the API's environment.

process.env.TZ = 'Europe/Belgrade';

import {
  MountType,
  PartnerType,
  Prisma,
  PrismaClient,
  ProjectStage,
  SiteType,
  TerreniMemberRole,
  TerreniPermitStatus,
  TerreniPhaseStatus,
  TerreniReportStatus,
  UserKind,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { mkdirSync, rmSync, writeFileSync } from 'fs';
import { join, resolve } from 'path';
import { STAGES } from '../../src/common/phases';
import {
  roofFromConfig,
  roofQuantities,
  type RoofConfig,
  type RoofState,
} from '../../src/modules/terreni/shared/terreni-kulm';
import type { PhaseStatus } from '../../src/modules/terreni/shared/terreni-progress';
import { placeholderPng } from './seed-terreni-demo';
import { readKulmBlueprint, seedTerreniKulm } from './seed-terreni-kulm';

export const KULM_DEMO_TODAY = '2026-11-19';
const CODE_PREFIX = 'TERRENI-KULM-DEMO-';
const LOGIN_DOMAIN = 'demo-kulm.acesolar.local';
const PIN = '1234';
const CONTRACTOR = 'Nënkontraktori A';
const LIVE_CONTRACTOR = 'Nënkontraktori A (demo)';

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const at = (iso: string, time: string) => new Date(`${iso}T${time}:00+01:00`);

interface DemoPhase {
  status: PhaseStatus;
  /** Office phases: the day it was done. */
  done?: string;
  plan?: [string, string];
  doneQty?: number;
  /** Step code -> quantity, or ticked. `all`: every step ticked / at target. */
  steps?: Record<string, number | boolean>;
  all?: boolean;
  /** How many engineer checks are ticked (default: all when done, else 0). */
  checksDone?: number;
}

interface DemoLine {
  step: string | null;
  qty?: number;
  field?: string;
  strings?: string[];
  voc?: string[];
}

interface DemoReport {
  date: string;
  time: string;
  phase: string;
  reporter: 'fatos' | 'arben' | 'engineer';
  status: TerreniReportStatus;
  lines: DemoLine[];
  photos: number;
  note?: string;
}

interface DemoProject {
  code: string;
  title: string;
  location: string;
  capacityKw: number;
  client: string;
  mountType: MountType;
  siteType: SiteType;
  stage: ProjectStage;
  roof: RoofConfig;
  quantities: { uprofila: number; invertere: number; kanale_metalike: number };
  quantitiesNote: string;
  fieldStart: string;
  plannedEnd: string;
  phases: Record<string, DemoPhase>;
  /** What is done on the roof (the Harta). */
  fill: (roof: RoofState) => void;
  /** Permit steps done, and the one in process (1-based), if any. */
  permit: { done: number; inProcess?: number };
  reports: DemoReport[];
  reporters: boolean;
}

const done = (date: string): DemoPhase => ({
  status: 'kryer',
  done: date,
  all: true,
});

const A_STRINGS = (from: number, to: number) => {
  // Fusha A of Ferizaj: INV1-S01…S12, then INV2-S01…S07 (1-based positions).
  const names: string[] = [];
  for (let i = from; i <= to; i++) {
    names.push(
      i <= 12
        ? `INV1-S${String(i).padStart(2, '0')}`
        : `INV2-S${String(i - 12).padStart(2, '0')}`,
    );
  }
  return names;
};

const APPROVED = TerreniReportStatus.APPROVED;
const SENT = TerreniReportStatus.SENT;

const FERIZAJ: DemoProject = {
  code: `${CODE_PREFIX}FERIZAJ`,
  title: 'Demo · Fabrika Ferizaj',
  location: 'Ferizaj',
  capacityKw: 600,
  client: 'Investitor demo Ferizaj',
  mountType: MountType.FABRIKE,
  siteType: SiteType.INDUSTRY,
  stage: ProjectStage.INSTALLATION,
  roof: {
    fields: [
      { id: 'A', strings: 19, panels: 342, uprofila: 684 },
      { id: 'B', strings: 19, panels: 342, uprofila: 684 },
      { id: 'C', strings: 19, panels: 342, uprofila: 684 },
    ],
    stringsPerInverter: [12, 12, 11, 11, 11],
    panelsPerString: 18,
  },
  quantities: { uprofila: 2052, invertere: 5, kanale_metalike: 240 },
  quantitiesNote:
    'Nga lista e materialeve (faza 5.4): 3 fusha × 342 panele × 585 W · 2 U-profila / panel · 19 stringje / fushë · 5 inverterë × 110 kW.',
  fieldStart: '2026-10-26',
  plannedEnd: '2026-12-18',
  phases: {
    P1: done('2026-08-24'),
    P2: done('2026-09-04'),
    P3: done('2026-09-18'),
    P4: done('2026-09-25'),
    P5: done('2026-10-09'),
    P6: done('2026-10-23'),
    F1: {
      status: 'kryer',
      plan: ['2026-10-26', '2026-10-30'],
      done: '2026-10-30',
      all: true,
    },
    F2: {
      status: 'ne_pune',
      plan: ['2026-11-02', '2026-11-27'],
      doneQty: 1368,
      steps: { 'F2.1': 1368, 'F2.2': 2, 'F2.3': 2, 'F2.4': 1, 'F2.5': 1 },
      checksDone: 2,
    },
    F3: {
      status: 'ne_pune',
      plan: ['2026-11-09', '2026-12-01'],
      doneQty: 19,
      steps: { 'F3.1': 19 },
      checksDone: 1,
    },
    F4: {
      status: 'ne_pune',
      plan: ['2026-11-12', '2026-12-09'],
      doneQty: 198,
      checksDone: 1,
    },
    F5: {
      status: 'ne_pune',
      plan: ['2026-11-16', '2026-12-08'],
      steps: { 'F5.1': 5, 'F5.2': 2, 'F5.4': 96 },
    },
    F6: { status: 'planifikuar', plan: ['2026-12-07', '2026-12-12'] },
    F7: { status: 'planifikuar', plan: ['2026-12-14', '2026-12-18'] },
  },
  fill: (roof) => {
    const field = (label: string) =>
      roof.fields.find((f) => f.label === label)!;
    Object.assign(field('A'), {
      uprofilaDone: 684,
      endClamps: true,
      midClamps: true,
      boltsInspected: true,
      roofInspected: true,
    });
    Object.assign(field('B'), {
      uprofilaDone: 684,
      endClamps: true,
      midClamps: true,
    });
    roof.strings
      .filter((s) => s.fieldLabel === 'A')
      .forEach((s, i) => {
        s.dcLaid = true;
        if (i < 11) {
          s.panelsMounted = 18;
          s.vocMeasured = true;
        }
      });
  },
  permit: { done: 2, inProcess: 3 },
  reporters: true,
  reports: [
    // 7.2 — U-profiles field by field, then clamps and the two inspections.
    {
      date: '2026-11-05',
      time: '16:20',
      phase: 'F2',
      reporter: 'fatos',
      status: APPROVED,
      lines: [{ step: 'F2.1', qty: 342, field: 'A' }],
      photos: 4,
    },
    {
      date: '2026-11-09',
      time: '16:10',
      phase: 'F2',
      reporter: 'fatos',
      status: APPROVED,
      lines: [{ step: 'F2.1', qty: 342, field: 'A' }],
      photos: 4,
    },
    {
      date: '2026-11-10',
      time: '15:30',
      phase: 'F2',
      reporter: 'fatos',
      status: APPROVED,
      lines: [
        { step: 'F2.2', qty: 1, field: 'A' },
        { step: 'F2.3', qty: 1, field: 'A' },
      ],
      photos: 3,
    },
    {
      date: '2026-11-12',
      time: '16:40',
      phase: 'F2',
      reporter: 'fatos',
      status: APPROVED,
      lines: [{ step: 'F2.1', qty: 342, field: 'B' }],
      photos: 5,
    },
    {
      date: '2026-11-13',
      time: '16:15',
      phase: 'F2',
      reporter: 'fatos',
      status: APPROVED,
      lines: [{ step: 'F2.1', qty: 108, field: 'B' }],
      photos: 3,
    },
    {
      date: '2026-11-14',
      time: '15:20',
      phase: 'F2',
      reporter: 'engineer',
      status: APPROVED,
      lines: [
        { step: 'F2.4', qty: 1, field: 'A' },
        { step: 'F2.5', qty: 1, field: 'A' },
      ],
      photos: 9,
      note: '3 vida u zëvendësuan me vida riparimi. Asnjë vrimë e hapur.',
    },
    {
      date: '2026-11-18',
      time: '16:35',
      phase: 'F2',
      reporter: 'fatos',
      status: APPROVED,
      lines: [{ step: 'F2.1', qty: 120, field: 'B' }],
      photos: 4,
    },
    {
      date: '2026-11-19',
      time: '12:01',
      phase: 'F2',
      reporter: 'fatos',
      status: APPROVED,
      lines: [
        { step: 'F2.1', qty: 114, field: 'B' },
        { step: 'F2.2', qty: 1, field: 'B' },
        { step: 'F2.3', qty: 1, field: 'B' },
      ],
      photos: 6,
      note: 'Fusha B u mbyll. Ashklat u pastruan në fund të ditës.',
    },
    // 7.3 — DC cables on Fusha A.
    {
      date: '2026-11-10',
      time: '16:30',
      phase: 'F3',
      reporter: 'arben',
      status: APPROVED,
      lines: [{ step: 'F3.1', qty: 4, strings: A_STRINGS(1, 4) }],
      photos: 3,
    },
    {
      date: '2026-11-11',
      time: '16:30',
      phase: 'F3',
      reporter: 'arben',
      status: APPROVED,
      lines: [{ step: 'F3.1', qty: 3, strings: A_STRINGS(5, 7) }],
      photos: 3,
    },
    {
      date: '2026-11-16',
      time: '16:45',
      phase: 'F3',
      reporter: 'arben',
      status: APPROVED,
      lines: [{ step: 'F3.1', qty: 4, strings: A_STRINGS(8, 11) }],
      photos: 4,
    },
    {
      date: '2026-11-17',
      time: '16:40',
      phase: 'F3',
      reporter: 'arben',
      status: APPROVED,
      lines: [{ step: 'F3.1', qty: 4, strings: A_STRINGS(12, 15) }],
      photos: 4,
    },
    {
      date: '2026-11-18',
      time: '16:50',
      phase: 'F3',
      reporter: 'arben',
      status: APPROVED,
      lines: [{ step: 'F3.1', qty: 4, strings: A_STRINGS(16, 19) }],
      photos: 5,
      note: 'Etiketat janë në të dy skajet. Traseja u fotografua para paneleve.',
    },
    // 7.4 — panels string by string, Voc when a string closes.
    {
      date: '2026-11-12',
      time: '17:00',
      phase: 'F4',
      reporter: 'fatos',
      status: APPROVED,
      lines: [{ step: null, qty: 6, strings: A_STRINGS(1, 1) }],
      photos: 2,
    },
    {
      date: '2026-11-14',
      time: '16:20',
      phase: 'F4',
      reporter: 'fatos',
      status: APPROVED,
      lines: [
        {
          step: null,
          qty: 54,
          strings: A_STRINGS(1, 4),
          voc: A_STRINGS(1, 3),
        },
      ],
      photos: 5,
    },
    {
      date: '2026-11-16',
      time: '16:25',
      phase: 'F4',
      reporter: 'fatos',
      status: APPROVED,
      lines: [
        {
          step: null,
          qty: 36,
          strings: A_STRINGS(4, 5),
          voc: A_STRINGS(4, 5),
        },
      ],
      photos: 4,
    },
    {
      date: '2026-11-17',
      time: '16:30',
      phase: 'F4',
      reporter: 'fatos',
      status: APPROVED,
      lines: [
        {
          step: null,
          qty: 54,
          strings: A_STRINGS(6, 8),
          voc: A_STRINGS(6, 8),
        },
      ],
      photos: 5,
    },
    {
      date: '2026-11-18',
      time: '16:35',
      phase: 'F4',
      reporter: 'fatos',
      status: APPROVED,
      lines: [
        {
          step: null,
          qty: 48,
          strings: A_STRINGS(9, 11),
          voc: A_STRINGS(9, 11),
        },
      ],
      photos: 5,
    },
    // 7.5 — inverters and metal trays.
    {
      date: '2026-11-16',
      time: '15:10',
      phase: 'F5',
      reporter: 'arben',
      status: APPROVED,
      lines: [{ step: 'F5.1', qty: 5 }],
      photos: 3,
    },
    {
      date: '2026-11-17',
      time: '15:05',
      phase: 'F5',
      reporter: 'arben',
      status: APPROVED,
      lines: [
        { step: 'F5.2', qty: 2 },
        { step: 'F5.4', qty: 96 },
      ],
      photos: 4,
      note: 'Numrat serikë u shënuan te projekti.',
    },
    // Today, still to review.
    {
      date: KULM_DEMO_TODAY,
      time: '11:40',
      phase: 'F4',
      reporter: 'fatos',
      status: SENT,
      lines: [
        {
          step: null,
          qty: 54,
          field: 'A',
          voc: A_STRINGS(12, 14),
        },
      ],
      photos: 6,
    },
    {
      date: KULM_DEMO_TODAY,
      time: '12:20',
      phase: 'F3',
      reporter: 'arben',
      status: SENT,
      // Fusha B is not inspected yet: the order rule warns the engineer.
      lines: [{ step: 'F3.1', qty: 4, field: 'B' }],
      photos: 3,
      note: 'Fillova te Fusha B sa pritej inspektimi.',
    },
    {
      date: KULM_DEMO_TODAY,
      time: '12:45',
      phase: 'F5',
      reporter: 'arben',
      status: SENT,
      lines: [{ step: 'F5.2', qty: 1 }],
      photos: 2,
    },
  ],
};

const FUSHE_KOSOVE: DemoProject = {
  code: `${CODE_PREFIX}FUSHEKOSOVE`,
  title: 'Demo · Depo logjistike Fushë Kosovë',
  location: 'Fushë Kosovë',
  capacityKw: 450,
  client: 'Investitor demo',
  mountType: MountType.KULM,
  siteType: SiteType.BUSINESS,
  stage: ProjectStage.OFFER,
  roof: {
    fields: [
      { id: 'A', strings: 14 },
      { id: 'B', strings: 14 },
      { id: 'C', strings: 14 },
    ],
    stringsPerInverter: [11, 11, 10, 10],
    panelsPerString: 18,
  },
  quantities: { uprofila: 1512, invertere: 4, kanale_metalike: 180 },
  quantitiesNote: 'Paraprake: saktësohen me listën e materialeve (faza 5.4).',
  fieldStart: '2026-12-07',
  plannedEnd: '2027-01-22',
  phases: {
    P1: done('2026-10-05'),
    P2: done('2026-10-16'),
    P3: done('2026-10-28'),
    P4: done('2026-11-06'),
    P5: {
      status: 'ne_pune',
      steps: { 'P5.1': true, 'P5.2': true },
    },
  },
  fill: () => undefined,
  permit: { done: 1, inProcess: 2 },
  reporters: false,
  reports: [],
};

const GJILAN: DemoProject = {
  code: `${CODE_PREFIX}GJILAN`,
  title: 'Demo · Qendra tregtare Gjilan',
  location: 'Gjilan',
  capacityKw: 250,
  client: 'Investitor demo Gjilan',
  mountType: MountType.KULM,
  siteType: SiteType.BUSINESS,
  stage: ProjectStage.HANDOVER,
  roof: {
    fields: [
      { id: 'A', strings: 12 },
      { id: 'B', strings: 12 },
    ],
    stringsPerInverter: [8, 8, 8],
    panelsPerString: 18,
  },
  quantities: { uprofila: 864, invertere: 3, kanale_metalike: 120 },
  quantitiesNote: 'Nga lista e materialeve (faza 5.4).',
  fieldStart: '2026-08-03',
  plannedEnd: '2026-09-18',
  phases: {
    P1: done('2026-05-11'),
    P2: done('2026-05-22'),
    P3: done('2026-06-05'),
    P4: done('2026-06-12'),
    P5: done('2026-06-26'),
    P6: done('2026-07-24'),
    F1: { ...done('2026-08-07'), plan: ['2026-08-03', '2026-08-07'] },
    F2: { ...done('2026-08-21'), plan: ['2026-08-10', '2026-08-21'] },
    F3: { ...done('2026-08-26'), plan: ['2026-08-17', '2026-08-26'] },
    F4: { ...done('2026-09-04'), plan: ['2026-08-20', '2026-09-04'] },
    F5: { ...done('2026-09-09'), plan: ['2026-08-24', '2026-09-09'] },
    F6: { ...done('2026-09-12'), plan: ['2026-09-07', '2026-09-12'] },
    F7: { ...done('2026-09-18'), plan: ['2026-09-14', '2026-09-18'] },
  },
  fill: (roof) => {
    for (const f of roof.fields) {
      Object.assign(f, {
        uprofilaDone: f.uprofilaTarget,
        endClamps: true,
        midClamps: true,
        boltsInspected: true,
        roofInspected: true,
        clampBoltsTested: true,
      });
    }
    for (const s of roof.strings) {
      Object.assign(s, {
        dcLaid: true,
        panelsMounted: s.panelsTarget,
        vocMeasured: true,
        connected: true,
      });
    }
  },
  permit: { done: 7 },
  reporters: false,
  reports: [],
};

const PROJECTS = [FERIZAJ, FUSHE_KOSOVE, GJILAN];

const REPORTERS = {
  fatos: {
    fullName: 'Fatos',
    email: `fatos@${LOGIN_DOMAIN}`,
    phone: '+38344100011',
    role: 'nënkontraktori',
  },
  arben: {
    fullName: 'Arben',
    email: `arben@${LOGIN_DOMAIN}`,
    phone: '+38344100012',
    role: 'elektricisti',
  },
};

const STATUS: Record<PhaseStatus, TerreniPhaseStatus> = {
  planifikuar: TerreniPhaseStatus.PLANIFIKUAR,
  ne_pune: TerreniPhaseStatus.NE_PUNE,
  kryer: TerreniPhaseStatus.KRYER,
  nuk_aplikohet: TerreniPhaseStatus.NUK_APLIKOHET,
};

const uploadsRoot = resolve(process.env.UPLOADS_DIR || './uploads');

// ---------- Create ----------

export async function createKulmDemo(
  prisma: PrismaClient,
  options: { photos?: boolean; projects?: DemoProject[]; live?: boolean } = {},
) {
  // live: the same demo in a shared (production) database. The reporters
  // get no PIN and "(demo)" in their names, no report is filed under a
  // real staff login, and reports carry no photos: files written from here
  // would not exist on the server.
  const live = options.live === true;
  const withPhotos = !live && options.photos !== false;
  const contractorName = live ? LIVE_CONTRACTOR : CONTRACTOR;
  const json = readKulmBlueprint();
  const { templateId } = await seedTerreniKulm(prisma, json);
  const templatePhases = await prisma.terreniTemplatePhase.findMany({
    where: { templateId },
    orderBy: { sort: 'asc' },
    include: {
      steps: { orderBy: { sort: 'asc' } },
      checks: { orderBy: { sort: 'asc' } },
    },
  });

  const contractor =
    (await prisma.contractor.findFirst({ where: { name: contractorName } })) ??
    (await prisma.contractor.create({
      data: { name: contractorName, city: 'Ferizaj' },
    }));
  const pinHash = live ? null : await bcrypt.hash(PIN, 10);
  const reporters: Record<string, number> = {};
  for (const [key, r] of Object.entries(REPORTERS)) {
    const user = await prisma.user.upsert({
      where: { email: r.email },
      create: {
        fullName: live ? `${r.fullName} (demo)` : r.fullName,
        email: r.email,
        passwordHash: 'not-used',
        kind: UserKind.FIELD_WORKER,
        phone: r.phone,
        pinHash,
        contractorId: contractor.id,
      },
      update: {
        phone: r.phone,
        pinHash,
        contractorId: contractor.id,
        active: true,
      },
      select: { id: true },
    });
    reporters[key] = user.id;
  }
  // The inspection report of the reference is the engineer's own: an
  // office login named Agoni when there is one, else the first reporter.
  const engineer = live
    ? null
    : await prisma.user.findFirst({
        where: { kind: UserKind.STAFF, active: true, fullName: 'Agoni' },
        select: { id: true },
      });
  reporters.engineer = engineer?.id ?? reporters.fatos;

  const ids: Record<string, number> = {};
  for (const demo of options.projects ?? PROJECTS) {
    const partner =
      (await prisma.partner.findFirst({ where: { name: demo.client } })) ??
      (await prisma.partner.create({
        data: {
          name: demo.client,
          type: PartnerType.BUSINESS,
          city: demo.location,
        },
      }));
    const project = await prisma.project.upsert({
      where: { code: demo.code },
      create: {
        code: demo.code,
        title: demo.title,
        location: demo.location,
        capacityKw: new Prisma.Decimal(demo.capacityKw),
        mountType: demo.mountType,
        siteType: demo.siteType,
        stage: demo.stage,
        partnerId: partner.id,
        contractorId: contractor.id,
        installer: CONTRACTOR,
        checklistItems: {
          create: STAGES.flatMap((stage) =>
            stage.checklist.map((step, position) => ({
              stage: stage.key,
              code: step.code,
              label: step.label,
              position,
            })),
          ),
        },
      },
      update: {
        title: demo.title,
        location: demo.location,
        capacityKw: new Prisma.Decimal(demo.capacityKw),
        mountType: demo.mountType,
        stage: demo.stage,
        partnerId: partner.id,
        contractorId: contractor.id,
      },
      select: { id: true },
    });
    const projectId = project.id;
    ids[demo.code] = projectId;

    // Start from a clean copy: the demo is the same on every run. Only
    // rows of the demo project itself are removed.
    await prisma.terreniReport.deleteMany({ where: { projectId } });
    await prisma.terreniProblem.deleteMany({ where: { projectId } });
    await prisma.terreniPhase.deleteMany({ where: { projectId } });
    await prisma.terreniString.deleteMany({ where: { projectId } });
    await prisma.terreniRoofField.deleteMany({ where: { projectId } });
    await prisma.terreniPermitStep.deleteMany({ where: { projectId } });
    await prisma.terreniMember.deleteMany({ where: { projectId } });
    rmSync(join(uploadsRoot, 'terreni', String(projectId)), {
      recursive: true,
      force: true,
    });

    const quantities: Record<string, number> = {
      ...roofQuantities(demo.roof),
      ...demo.quantities,
    };
    const bpData = {
      templateId,
      options: {},
      quantities,
      quantitiesNote: demo.quantitiesNote,
      blocks: [],
      roofConfig: demo.roof as unknown as Prisma.InputJsonValue,
      fieldStart: day(demo.fieldStart),
      plannedEnd: day(demo.plannedEnd),
    };
    await prisma.terreniBlueprint.upsert({
      where: { projectId },
      create: { projectId, ...bpData },
      update: bpData,
    });

    // Phases, steps and checks with the demo state.
    const phaseIds: Record<string, number> = {};
    const stepIds: Record<string, number> = {};
    for (const tp of templatePhases) {
      const d: DemoPhase = demo.phases[tp.code] ?? { status: 'planifikuar' };
      const when = day(d.done ?? d.plan?.[1] ?? KULM_DEMO_TODAY);
      const stepState = (s: (typeof tp.steps)[number]) => {
        const v = d.steps?.[s.code];
        const target = s.unitQuantityKey
          ? (quantities[s.unitQuantityKey] ?? 0)
          : 0;
        return {
          doneQty:
            typeof v === 'number' ? v : d.all && s.kind === 'UNIT' ? target : 0,
          isDone: typeof v === 'boolean' ? v : !!d.all && s.kind === 'CHECK',
        };
      };
      const phaseTarget = tp.unitQuantityKey
        ? (quantities[tp.unitQuantityKey] ?? 0)
        : 0;
      const checksDone =
        d.checksDone ?? (d.status === 'kryer' ? tp.checks.length : 0);
      const phase = await prisma.terreniPhase.create({
        data: {
          projectId,
          templatePhaseId: tp.id,
          code: tp.code,
          status: STATUS[d.status],
          planStart: d.plan ? day(d.plan[0]) : null,
          planEnd: d.plan ? day(d.plan[1]) : null,
          actualStart:
            d.status === 'kryer' || d.status === 'ne_pune'
              ? day(d.plan?.[0] ?? d.done ?? KULM_DEMO_TODAY)
              : null,
          actualEnd: d.status === 'kryer' ? when : null,
          doneQty: new Prisma.Decimal(
            d.doneQty ?? (d.all && tp.unitQuantityKey ? phaseTarget : 0),
          ),
          steps: {
            create: tp.steps.map((s) => {
              const st = stepState(s);
              return {
                templateStepId: s.id,
                code: s.code,
                doneQty: new Prisma.Decimal(st.doneQty),
                isDone: st.isDone,
                doneAt: st.isDone ? when : null,
              };
            }),
          },
          checks: {
            create: tp.checks.map((c, i) => ({
              templateCheckId: c.id,
              isDone: i < checksDone,
              doneAt: i < checksDone ? when : null,
            })),
          },
        },
        include: { steps: { select: { id: true, code: true } } },
      });
      phaseIds[tp.code] = phase.id;
      for (const s of phase.steps) stepIds[s.code] = s.id;
    }

    // The roof: fields and strings, filled as the screens show them.
    const roof = roofFromConfig(demo.roof, quantities.uprofila ?? 0);
    demo.fill(roof);
    for (const f of roof.fields) {
      const field = await prisma.terreniRoofField.create({
        data: {
          projectId,
          label: f.label,
          sort: f.sort,
          panelsTarget: f.panelsTarget,
          uprofilaTarget: f.uprofilaTarget,
          uprofilaDone: f.uprofilaDone,
          endClamps: f.endClamps,
          midClamps: f.midClamps,
          boltsInspected: f.boltsInspected,
          roofInspected: f.roofInspected,
          clampBoltsTested: f.clampBoltsTested,
        },
        select: { id: true },
      });
      await prisma.terreniString.createMany({
        data: roof.strings
          .filter((s) => s.fieldLabel === f.label)
          .map((s) => ({
            projectId,
            fieldId: field.id,
            name: s.name,
            inverter: s.inverter,
            nr: s.nr,
            sort: s.sort,
            panelsTarget: s.panelsTarget,
            dcLaid: s.dcLaid,
            panelsMounted: s.panelsMounted,
            vocMeasured: s.vocMeasured,
            connected: s.connected,
          })),
      });
    }

    // "Leja dhe kyçja".
    await prisma.terreniPermitStep.createMany({
      data: json.parallelTrack.steps.map((s, i) => ({
        projectId,
        code: s.code,
        sort: s.sort,
        status:
          i < demo.permit.done
            ? TerreniPermitStatus.KRYER
            : i + 1 === demo.permit.inProcess
              ? TerreniPermitStatus.NE_PROCES
              : TerreniPermitStatus.PLANIFIKUAR,
      })),
    });

    if (demo.reporters) {
      await prisma.terreniMember.createMany({
        data: [reporters.fatos, reporters.arben].map((userId) => ({
          projectId,
          userId,
          role: TerreniMemberRole.RAPORTUES,
        })),
      });
    }

    let seq = 0;
    for (const r of demo.reports) {
      seq += 1;
      const id = randomUUID();
      const png = withPhotos ? placeholderPng() : null;
      const dir = join(uploadsRoot, 'terreni', String(projectId), id);
      if (png) mkdirSync(dir, { recursive: true });
      const photos = Array.from({ length: live ? 0 : r.photos }, (_, i) => {
        const name = `${randomUUID()}.png`;
        if (png) writeFileSync(join(dir, name), png);
        return {
          clientPhotoId: `demo-${seq}-${i + 1}`,
          storagePath: `terreni/${projectId}/${id}/${name}`,
          mimeType: 'image/png',
          size: png?.length ?? 0,
          width: 64,
          height: 48,
          takenAt: at(r.date, r.time),
          uploadedAt: at(r.date, r.time),
        };
      });
      await prisma.terreniReport.create({
        data: {
          id,
          clientId: `demo-kulm-${demo.code}:${seq}`,
          projectId,
          projectPhaseId: phaseIds[r.phase],
          reporterId: reporters[r.reporter],
          reportDate: day(r.date),
          submittedAt: at(r.date, r.time),
          status: r.status,
          note: r.note ?? null,
          reviewedAt: r.status === APPROVED ? at(r.date, '18:30') : null,
          lines: {
            create: r.lines.map((l) => ({
              projectStepId: l.step ? stepIds[l.step] : null,
              qtyDelta: new Prisma.Decimal(l.qty ?? 0),
              fieldLabel: l.field ?? null,
              stringLabels: l.strings ?? [],
              vocLabels: l.voc ?? [],
            })),
          },
          photos: { create: photos },
        },
      });
    }
  }
  return ids;
}

// ---------- Remove ----------

export async function removeKulmDemo(prisma: PrismaClient) {
  const projects = await prisma.project.findMany({
    where: { code: { startsWith: CODE_PREFIX } },
    select: { id: true, partnerId: true },
  });
  for (const p of projects) {
    rmSync(join(uploadsRoot, 'terreni', String(p.id)), {
      recursive: true,
      force: true,
    });
  }
  // Reports point at their reporter with Restrict: the projects go first
  // (their reports cascade), then the demo logins.
  await prisma.project.deleteMany({
    where: { code: { startsWith: CODE_PREFIX } },
  });
  await prisma.user.deleteMany({
    where: { email: { endsWith: `@${LOGIN_DOMAIN}` } },
  });
  // The live demo's own contractor, once nothing points at it.
  await prisma.contractor
    .deleteMany({
      where: {
        name: LIVE_CONTRACTOR,
        projects: { none: {} },
        workers: { none: {} },
      },
    })
    .catch(() => undefined);
  for (const partnerId of new Set(projects.map((p) => p.partnerId))) {
    if (partnerId === null) continue;
    const used = await prisma.project.count({ where: { partnerId } });
    const leads = await prisma.lead
      .count({ where: { partnerId } })
      .catch(() => 0);
    if (used === 0 && leads === 0) {
      await prisma.partner
        .delete({ where: { id: partnerId } })
        .catch(() => undefined);
    }
  }
  return projects.length;
}

if (require.main === module) {
  const prisma = new PrismaClient();
  const run = process.argv.includes('--remove')
    ? removeKulmDemo(prisma).then((n) =>
        console.log(`Terreni roof demo removed (${n} projects).`),
      )
    : createKulmDemo(prisma, { live: process.argv.includes('--live') }).then(
        () => {
          console.log(
            'Terreni roof demo ready (today on the reference screens is 19 Nov 2026):',
          );
          console.log(
            `  ${PROJECTS.map((p) => `${p.title} [${p.code}]`).join('\n  ')}`,
          );
          if (process.argv.includes('--live')) {
            console.log(
              '  Live mode: reporters have no PIN, reports have no photos.',
            );
            return;
          }
          for (const r of Object.values(REPORTERS)) {
            console.log(
              `  Reporter ${r.fullName} (${r.role}): phone ${r.phone}, PIN ${PIN}`,
            );
          }
          console.log(
            '  Set TERRENI_KULM_V1=true in apps/api/.env to see them.',
          );
        },
      );
  run
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
