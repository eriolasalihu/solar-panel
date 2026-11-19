// DEMO data for Terreni (local use): the four projects of the prototype
// (docs/terreni-toke/prototype.html) with the Drenas numbers of SPEC §5.8.
//
//   npm run seed:terreni:demo            create (or recreate) the demo
//   npm run seed:terreni:demo:remove     remove everything it created
//
// What it makes (rows only; the API services are not booted):
// - the blueprint template (seed-terreni-blueprint.ts), if missing
// - "Parku Solar Drenas" (TOKE, 1.22 MWp): the whole blueprint on 9 Nov 2026
//   — 7 office phases done, F1/F2 done, F3–F7 in progress with the exact
//   step quantities, plan dates, 40 tables and 17 trench segments filled by
//   the engine, 2 open problems, 6 reports (3 of today still to review,
//   with placeholder photos on disk), 2 field reporters (phone + PIN)
// - "Parku Solar Klinë" (TOKE, 2.4 MWp): still in the office, trafostacioni off
// - "Fabrika Ferizaj" (FABRIKE) and "Depo logjistike Fushë Kosovë" (KULM):
//   roof projects, no blueprint ("Fazat për kulme: në përgatitje")
//
// Demo rows are recognisable: project codes TERRENI-DEMO-*, logins
// *@demo-terreni.acesolar.local. Removal deletes exactly those (and the
// partners / contractor it created when nothing else uses them).

process.env.TZ = 'Europe/Belgrade';

import {
  MountType,
  PartnerType,
  Prisma,
  PrismaClient,
  ProjectStage,
  SiteType,
  TerreniMemberRole,
  TerreniPhaseStatus,
  TerreniProblemStatus,
  TerreniReportStatus,
  UserKind,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { mkdirSync, rmSync, writeFileSync } from 'fs';
import { join, resolve } from 'path';
import { deflateSync } from 'zlib';
import { STAGES } from '../../src/common/phases';
import { templateFromBlueprint } from '../../src/modules/terreni/shared/terreni-blueprint';
import {
  hartaTotals,
  PhaseStatus,
  ProjectState,
  segmentsFromLength,
  syncSegments,
  syncTables,
  tablesFromBlocks,
} from '../../src/modules/terreni/shared/terreni-progress';
import { readBlueprint, seedTerreniBlueprint } from './seed-terreni-blueprint';

const TODAY = '2026-11-09';
const CODE_PREFIX = 'TERRENI-DEMO-';
const LOGIN_DOMAIN = 'demo-terreni.acesolar.local';
const PIN = '1234';
const CONTRACTOR = 'Nënkontraktori A';

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const at = (iso: string, time: string) => new Date(`${iso}T${time}:00+01:00`);

// ---------- The demo projects (the prototype's data) ----------

interface DemoPhase {
  status: PhaseStatus;
  done?: string; // office phases: the day it was done
  plan?: [string, string];
  doneQty?: number;
  steps?: Record<string, number | boolean>;
}

interface DemoReport {
  id: string;
  date: string;
  time: string;
  phase: string;
  reporter: 'fatos' | 'arben';
  status: TerreniReportStatus;
  lines: {
    step: string | null;
    qty?: number;
    check?: boolean;
    table?: string;
    segment?: number;
  }[];
  photos: number;
  note: string | null;
  problem?: string;
}

interface DemoProject {
  code: string;
  title: string;
  location: string;
  capacityKw: number;
  client: string;
  contractor: string | null;
  mountType: MountType;
  siteType: SiteType;
  stage: ProjectStage;
  blueprint?: {
    options: Record<string, boolean>;
    quantities: Record<string, number>;
    quantitiesNote: string;
    blocks: { id: string; tables: number }[];
    fieldStart: string;
    plannedEnd: string;
    phases: Record<string, DemoPhase>;
    problems: { phase: string; text: string; date: string }[];
    reports: DemoReport[];
    reporters: boolean;
  };
}

const officeDone = (done: string, steps: string[]): DemoPhase => ({
  status: 'kryer',
  done,
  steps: Object.fromEntries(steps.map((s) => [s, true])),
});

const DRENAS: DemoProject = {
  code: `${CODE_PREFIX}DRENAS`,
  title: 'Parku Solar Drenas',
  location: 'Drenas',
  capacityKw: 1220,
  client: 'Investitor privat',
  contractor: CONTRACTOR,
  mountType: MountType.TOKE,
  siteType: SiteType.OTHER,
  stage: ProjectStage.INSTALLATION,
  blueprint: {
    options: { kontejneri: true, rrethoja: true, trafostacioni: true },
    quantities: {
      panele: 2080,
      tabela: 40,
      pila: 280,
      invertere: 10,
      kanale: 850,
      rrethoja: 620,
      senzore: 3,
      stringje: 80,
    },
    quantitiesNote:
      'Nga lista e materialeve (faza 5.4): 40 tabela × 52 panele × 585 W · 7 pila / tabelë · 10 inverterë × 110 kW',
    blocks: [
      { id: 'A', tables: 14 },
      { id: 'B', tables: 14 },
      { id: 'C', tables: 12 },
    ],
    fieldStart: '2026-10-19',
    plannedEnd: '2027-01-09',
    phases: {
      P1: officeDone('2026-06-15', ['P1.1', 'P1.2', 'P1.3']),
      P2: officeDone('2026-06-29', ['P2.1', 'P2.2']),
      P3: officeDone('2026-07-24', ['P3.1', 'P3.2', 'P3.3']),
      P4: officeDone('2026-08-07', []),
      P5: officeDone('2026-09-04', ['P5.1', 'P5.2', 'P5.3', 'P5.4', 'P5.5']),
      P6: officeDone('2026-10-09', ['P6.1', 'P6.2', 'P6.3', 'P6.4']),
      P7: officeDone('2026-10-15', ['P7.1', 'P7.2', 'P7.3']),
      F1: {
        status: 'kryer',
        plan: ['2026-10-19', '2026-10-23'],
        steps: { 'F1.1': true, 'F1.2': true, 'F1.3': true, 'F1.4': true },
      },
      F2: { status: 'kryer', plan: ['2026-10-21', '2026-11-01'], doneQty: 620 },
      F3: {
        status: 'ne_pune',
        plan: ['2026-10-26', '2026-12-05'],
        steps: {
          'F3.1': 196,
          'F3.2': 24,
          'F3.3': 20,
          'F3.4': 18,
          'F3.5': 16,
          'F3.6': 12,
        },
      },
      F4: {
        status: 'ne_pune',
        plan: ['2026-11-04', '2026-12-19'],
        doneQty: 416,
        steps: { 'F4.1': 6 },
      },
      F5: {
        status: 'ne_pune',
        plan: ['2026-11-09', '2026-11-28'],
        steps: { 'F5.1': 4, 'F5.2': 0, 'F5.3': 0 },
      },
      F6: {
        status: 'ne_pune',
        plan: ['2026-11-02', '2026-11-21'],
        doneQty: 320,
        steps: { 'F6.1': true, 'F6.2': true },
      },
      F7: {
        status: 'ne_pune',
        plan: ['2026-11-05', '2026-12-05'],
        steps: {
          'F7.1': 180,
          'F7.2': 180,
          'F7.3': 120,
          'F7.4': 120,
          'F7.5': 90,
          'F7.6': 60,
          'F7.7': 60,
        },
      },
      F8: { status: 'planifikuar', plan: ['2026-12-08', '2026-12-10'] },
      F9: { status: 'planifikuar', plan: ['2026-11-17', '2026-12-12'] },
      F10: { status: 'planifikuar', plan: ['2026-12-08', '2026-12-19'] },
      F11: { status: 'planifikuar', plan: ['2026-12-15', '2026-12-23'] },
      F12: { status: 'planifikuar', plan: ['2027-01-06', '2027-01-09'] },
    },
    problems: [
      {
        phase: 'F3',
        text: 'Tabela B7: pila nr. 4 hasi gur në 1,1 m — nuk arrin thellësinë 1,6 m. Pritet përgjigja e Rronit.',
        date: '2026-11-06',
      },
      {
        phase: 'F7',
        text: 'Segmenti 120–180 m: shiriti sinjalizues mungon në punishte — nuk vazhdohet mbulimi.',
        date: '2026-11-08',
      },
    ],
    // Fixed UUIDs, so the demo is the same on every machine.
    reports: [
      {
        id: '5d0a7a3e-0001-4d00-8000-000000000001',
        date: '2026-11-09',
        time: '16:40',
        phase: 'F3',
        reporter: 'fatos',
        status: TerreniReportStatus.SENT,
        lines: [
          { step: 'F3.1', qty: 14 },
          { step: 'F3.2', qty: 2 },
          { step: 'F3.3', qty: 2 },
        ],
        photos: 6,
        note: 'Makina e ngulitjes punoi gjithë ditën në bllokun B.',
      },
      {
        id: '5d0a7a3e-0001-4d00-8000-000000000002',
        date: '2026-11-09',
        time: '16:20',
        phase: 'F4',
        reporter: 'fatos',
        status: TerreniReportStatus.SENT,
        lines: [
          { step: null, qty: 52, table: 'A7' },
          { step: null, qty: 52, table: 'A8' },
        ],
        photos: 4,
        note: null,
      },
      {
        id: '5d0a7a3e-0001-4d00-8000-000000000003',
        date: '2026-11-09',
        time: '15:50',
        phase: 'F7',
        reporter: 'arben',
        status: TerreniReportStatus.SENT,
        lines: [
          { step: 'F7.1', qty: 30 },
          { step: 'F7.2', qty: 30 },
          { step: 'F7.3', qty: 30 },
        ],
        photos: 5,
        note: 'Mbulimi i segmentit 120–180 m pezullohet: mungon shiriti sinjalizues.',
      },
      {
        id: '5d0a7a3e-0001-4d00-8000-000000000004',
        date: '2026-11-08',
        time: '17:05',
        phase: 'F6',
        reporter: 'fatos',
        status: TerreniReportStatus.APPROVED,
        lines: [{ step: null, qty: 60 }],
        photos: 3,
        note: null,
      },
      {
        id: '5d0a7a3e-0001-4d00-8000-000000000005',
        date: '2026-11-07',
        time: '16:55',
        phase: 'F3',
        reporter: 'fatos',
        status: TerreniReportStatus.APPROVED,
        lines: [
          { step: 'F3.1', qty: 12 },
          { step: 'F3.5', qty: 2 },
          { step: 'F3.6', qty: 2 },
        ],
        photos: 7,
        note: 'Agoni kontrolloi shenjat e bulonave në A11–A12.',
      },
      {
        id: '5d0a7a3e-0001-4d00-8000-000000000006',
        date: '2026-11-06',
        time: '16:30',
        phase: 'F3',
        reporter: 'fatos',
        status: TerreniReportStatus.APPROVED,
        lines: [{ step: 'F3.1', qty: 10 }],
        photos: 5,
        note: 'Problem: pila B7-4 hasi gur. Foto të bashkangjitura.',
        problem:
          'Tabela B7: pila nr. 4 hasi gur në 1,1 m — nuk arrin thellësinë 1,6 m. Pritet përgjigja e Rronit.',
      },
    ],
    reporters: true,
  },
};

const KLINE: DemoProject = {
  code: `${CODE_PREFIX}KLINE`,
  title: 'Parku Solar Klinë',
  location: 'Klinë',
  capacityKw: 2400,
  client: 'Pinarch',
  contractor: null,
  mountType: MountType.TOKE,
  siteType: SiteType.OTHER,
  stage: ProjectStage.OFFER,
  blueprint: {
    options: { kontejneri: true, rrethoja: true, trafostacioni: false },
    quantities: {
      panele: 4104,
      tabela: 76,
      pila: 532,
      invertere: 20,
      kanale: 1400,
      rrethoja: 900,
      senzore: 4,
      stringje: 152,
    },
    quantitiesNote:
      'Sasitë paraprake nga paramasa (faza 2.1). Përfundimtare pas fazës 5.4.',
    blocks: [
      { id: 'A', tables: 20 },
      { id: 'B', tables: 20 },
      { id: 'C', tables: 20 },
      { id: 'D', tables: 16 },
    ],
    fieldStart: '2027-03-15',
    plannedEnd: '2027-06-30',
    phases: {
      P1: officeDone('2026-09-21', ['P1.1', 'P1.2', 'P1.3']),
      P2: officeDone('2026-10-05', ['P2.1', 'P2.2']),
      P3: officeDone('2026-10-28', ['P3.1', 'P3.2', 'P3.3']),
      P4: officeDone('2026-11-03', []),
      P5: { status: 'ne_pune', steps: { 'P5.1': true, 'P5.2': true } },
      P6: { status: 'planifikuar' },
      P7: { status: 'planifikuar' },
      F1: { status: 'planifikuar', plan: ['2027-03-15', '2027-03-19'] },
      F2: { status: 'planifikuar', plan: ['2027-03-17', '2027-03-31'] },
      F3: { status: 'planifikuar', plan: ['2027-03-22', '2027-05-14'] },
      F4: { status: 'planifikuar', plan: ['2027-04-05', '2027-05-28'] },
      F5: { status: 'planifikuar', plan: ['2027-04-19', '2027-05-14'] },
      F6: { status: 'planifikuar', plan: ['2027-03-29', '2027-04-23'] },
      F7: { status: 'planifikuar', plan: ['2027-04-05', '2027-05-14'] },
      F8: { status: 'planifikuar', plan: ['2027-05-17', '2027-05-19'] },
      F9: { status: 'nuk_aplikohet' },
      F10: { status: 'planifikuar', plan: ['2027-05-24', '2027-06-11'] },
      F11: { status: 'planifikuar', plan: ['2027-06-07', '2027-06-18'] },
      F12: { status: 'planifikuar', plan: ['2027-06-21', '2027-06-30'] },
    },
    problems: [],
    reports: [],
    reporters: false,
  },
};

const FERIZAJ: DemoProject = {
  code: `${CODE_PREFIX}FERIZAJ`,
  title: 'Fabrika Ferizaj',
  location: 'Ferizaj',
  capacityKw: 600,
  client: 'Fabrika Ferizaj',
  contractor: null,
  mountType: MountType.FABRIKE,
  siteType: SiteType.INDUSTRY,
  stage: ProjectStage.MATERIAL,
};

const FUSHE_KOSOVE: DemoProject = {
  code: `${CODE_PREFIX}FUSHEKOSOVE`,
  title: 'Depo logjistike Fushë Kosovë',
  location: 'Fushë Kosovë',
  capacityKw: 450,
  client: 'Depo logjistike Fushë Kosovë',
  contractor: null,
  mountType: MountType.KULM,
  siteType: SiteType.BUSINESS,
  stage: ProjectStage.OFFER,
};

const PROJECTS = [DRENAS, KLINE, FERIZAJ, FUSHE_KOSOVE];

const REPORTERS = {
  fatos: {
    fullName: 'Fatos',
    email: `fatos@${LOGIN_DOMAIN}`,
    phone: '+38344100001',
    role: 'nënkontraktori',
  },
  arben: {
    fullName: 'Arben',
    email: `arben@${LOGIN_DOMAIN}`,
    phone: '+38344100002',
    role: 'elektricisti',
  },
};

const STATUS: Record<PhaseStatus, TerreniPhaseStatus> = {
  planifikuar: TerreniPhaseStatus.PLANIFIKUAR,
  ne_pune: TerreniPhaseStatus.NE_PUNE,
  kryer: TerreniPhaseStatus.KRYER,
  nuk_aplikohet: TerreniPhaseStatus.NUK_APLIKOHET,
};

// ---------- Placeholder photos (a small PNG, so signed links work) ----------

const crcTable = (() => {
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

const crc32 = (buf: Buffer) => {
  let crc = 0xffffffff;
  for (const b of buf) crc = crcTable[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
};

const chunk = (type: string, data: Buffer) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};

/** A 64×48 flat PNG in the ACE navy, for demo photos. */
export function placeholderPng(width = 64, height = 48) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  const row = Buffer.alloc(1 + width * 3);
  for (let x = 0; x < width; x++) {
    row[1 + x * 3] = 0x12;
    row[2 + x * 3] = 0x14;
    row[3 + x * 3] = 0x3a;
  }
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const uploadsRoot = resolve(process.env.UPLOADS_DIR || './uploads');

// ---------- Create ----------

async function create(prisma: PrismaClient) {
  const json = readBlueprint();
  const { templateId } = await seedTerreniBlueprint(prisma, json);
  const template = templateFromBlueprint(json);
  const templatePhases = await prisma.terreniTemplatePhase.findMany({
    where: { templateId },
    include: { steps: true, checks: true },
  });

  // Reporters (phone + PIN) and their subcontractor.
  const contractor = await prisma.contractor.upsert({
    where: {
      id:
        (await prisma.contractor.findFirst({ where: { name: CONTRACTOR } }))
          ?.id ?? 0,
    },
    create: { name: CONTRACTOR, city: 'Drenas' },
    update: {},
  });
  const pinHash = await bcrypt.hash(PIN, 10);
  const reporters: Record<string, number> = {};
  for (const [key, r] of Object.entries(REPORTERS)) {
    const user = await prisma.user.upsert({
      where: { email: r.email },
      create: {
        fullName: r.fullName,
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

  for (const demo of PROJECTS) {
    const partner =
      (await prisma.partner.findFirst({ where: { name: demo.client } })) ??
      (await prisma.partner.create({
        data: {
          name: demo.client,
          type: PartnerType.BUSINESS,
          city: demo.location,
        },
      }));
    const projectContractor = demo.contractor
      ? await prisma.contractor.findFirst({ where: { name: demo.contractor } })
      : null;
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
        contractorId: projectContractor?.id ?? null,
        installer: demo.contractor,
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
        contractorId: projectContractor?.id ?? null,
      },
      select: { id: true },
    });
    if (!demo.blueprint) continue;
    const bp = demo.blueprint;

    // Start from a clean copy: the demo is the same on every run.
    await prisma.terreniReport.deleteMany({ where: { projectId: project.id } });
    await prisma.terreniProblem.deleteMany({
      where: { projectId: project.id },
    });
    await prisma.terreniPhase.deleteMany({ where: { projectId: project.id } });
    await prisma.terreniTable.deleteMany({ where: { projectId: project.id } });
    await prisma.terreniTrenchSegment.deleteMany({
      where: { projectId: project.id },
    });
    await prisma.terreniMember.deleteMany({ where: { projectId: project.id } });
    rmSync(join(uploadsRoot, 'terreni', String(project.id)), {
      recursive: true,
      force: true,
    });

    await prisma.terreniBlueprint.upsert({
      where: { projectId: project.id },
      create: {
        projectId: project.id,
        templateId,
        options: bp.options,
        quantities: bp.quantities,
        quantitiesNote: bp.quantitiesNote,
        blocks: bp.blocks,
        fieldStart: day(bp.fieldStart),
        plannedEnd: day(bp.plannedEnd),
      },
      update: {
        options: bp.options,
        quantities: bp.quantities,
        quantitiesNote: bp.quantitiesNote,
        blocks: bp.blocks,
        fieldStart: day(bp.fieldStart),
        plannedEnd: day(bp.plannedEnd),
      },
    });

    // Phases, steps, checks with the demo state.
    const phaseIds: Record<string, number> = {};
    const stepIds: Record<string, number> = {};
    const state: ProjectState = {
      options: bp.options,
      quantities: bp.quantities,
      workdays: [1, 2, 3, 4, 5, 6],
      phases: [],
    };
    for (const tp of templatePhases) {
      const d = bp.phases[tp.code] ?? { status: 'planifikuar' };
      const stepsState = tp.steps.map((s) => {
        const v = d.steps?.[s.code];
        return {
          code: s.code,
          doneQty: typeof v === 'number' ? v : 0,
          isDone: typeof v === 'boolean' ? v : false,
        };
      });
      const lastUnit = [...tp.steps].filter((s) => s.kind === 'UNIT').pop();
      const doneQty =
        tp.isSequential && lastUnit
          ? (stepsState.find((s) => s.code === lastUnit.code)?.doneQty ?? 0)
          : (d.doneQty ?? 0);
      const phase = await prisma.terreniPhase.create({
        data: {
          projectId: project.id,
          templatePhaseId: tp.id,
          code: tp.code,
          status: STATUS[d.status],
          planStart: d.plan ? day(d.plan[0]) : null,
          planEnd: d.plan ? day(d.plan[1]) : null,
          actualStart:
            d.status === 'kryer' || d.status === 'ne_pune'
              ? day(d.plan?.[0] ?? d.done ?? TODAY)
              : null,
          actualEnd:
            d.status === 'kryer' ? day(d.done ?? d.plan?.[1] ?? TODAY) : null,
          doneQty: new Prisma.Decimal(doneQty),
          steps: {
            create: tp.steps.map((s) => {
              const st = stepsState.find((x) => x.code === s.code)!;
              return {
                templateStepId: s.id,
                code: s.code,
                doneQty: new Prisma.Decimal(st.doneQty),
                isDone: st.isDone,
                doneAt: st.isDone ? day(d.done ?? d.plan?.[1] ?? TODAY) : null,
              };
            }),
          },
          checks: {
            create: tp.checks.map((c) => ({
              templateCheckId: c.id,
              isDone: d.status === 'kryer',
              doneAt:
                d.status === 'kryer'
                  ? day(d.done ?? d.plan?.[1] ?? TODAY)
                  : null,
            })),
          },
        },
        include: { steps: { select: { id: true, code: true } } },
      });
      phaseIds[tp.code] = phase.id;
      for (const s of phase.steps) stepIds[s.code] = s.id;
      state.phases.push({
        code: tp.code,
        status: d.status,
        doneQty,
        planStart: d.plan?.[0] ?? null,
        planEnd: d.plan?.[1] ?? null,
        actualStart: null,
        actualEnd: null,
        steps: stepsState,
        checks: tp.checks.map((c) => ({
          templateCheckId: c.id,
          isDone: d.status === 'kryer',
        })),
      });
    }

    // The Harta, filled by the engine from the step totals.
    const totals = hartaTotals(template, state);
    const tables = syncTables(tablesFromBlocks(bp.blocks), totals);
    await prisma.terreniTable.createMany({
      data: tables.map((t) => ({ projectId: project.id, ...t })),
    });
    const segments = syncSegments(
      segmentsFromLength(bp.quantities.kanale ?? 0),
      totals,
    );
    await prisma.terreniTrenchSegment.createMany({
      data: segments.map((s) => ({
        projectId: project.id,
        segIndex: s.segIndex,
        fromM: new Prisma.Decimal(s.fromM),
        toM: new Prisma.Decimal(s.toM),
        isOpen: s.isOpen,
        layersDone: s.layersDone,
      })),
    });

    // Members: the two reporters on Drenas.
    if (bp.reporters) {
      await prisma.terreniMember.createMany({
        data: Object.values(reporters).map((userId) => ({
          projectId: project.id,
          userId,
          role: TerreniMemberRole.RAPORTUES,
        })),
      });
    }

    // Problems and reports.
    const problemByText = new Map<string, number>();
    for (const p of bp.problems) {
      const row = await prisma.terreniProblem.create({
        data: {
          projectId: project.id,
          projectPhaseId: phaseIds[p.phase],
          text: p.text,
          status: TerreniProblemStatus.HAPUR,
          createdAt: at(p.date, '16:45'),
        },
      });
      problemByText.set(p.text, row.id);
    }
    let seq = 0;
    for (const r of bp.reports) {
      seq += 1;
      const reporterId = reporters[r.reporter];
      const dir = join(uploadsRoot, 'terreni', String(project.id), r.id);
      mkdirSync(dir, { recursive: true });
      const png = placeholderPng();
      const photos = Array.from({ length: r.photos }, (_, i) => {
        const name = `${randomUUID()}.png`;
        writeFileSync(join(dir, name), png);
        return {
          clientPhotoId: `demo-${r.id}-${i + 1}`,
          storagePath: `terreni/${project.id}/${r.id}/${name}`,
          mimeType: 'image/png',
          size: png.length,
          width: 64,
          height: 48,
          takenAt: at(r.date, r.time),
          uploadedAt: at(r.date, r.time),
        };
      });
      const submittedAt = at(r.date, r.time);
      await prisma.terreniReport.create({
        data: {
          id: r.id,
          clientId: `demo-${r.reporter}:${seq}`,
          projectId: project.id,
          projectPhaseId: phaseIds[r.phase],
          reporterId,
          reportDate: day(r.date),
          submittedAt,
          status: r.status,
          note: r.note,
          hasProblem: !!r.problem,
          problemText: r.problem ?? null,
          reviewedAt:
            r.status === TerreniReportStatus.APPROVED
              ? at(r.date, '18:30')
              : null,
          lines: {
            create: r.lines.map((l) => ({
              projectStepId: l.step ? stepIds[l.step] : null,
              qtyDelta: new Prisma.Decimal(l.qty ?? 0),
              checkDone: l.check ?? false,
              tableLabel: l.table ?? null,
              segmentIndex: l.segment ?? null,
            })),
          },
          photos: { create: photos },
        },
      });
      if (r.problem && problemByText.has(r.problem)) {
        await prisma.terreniProblem.update({
          where: { id: problemByText.get(r.problem) },
          data: { reportId: r.id },
        });
      }
    }
  }

  console.log('Terreni demo ready (today in the prototype is 9 Nov 2026):');
  console.log(
    `  ${PROJECTS.map((p) => `${p.title} [${p.code}]`).join('\n  ')}`,
  );
  for (const r of Object.values(REPORTERS)) {
    console.log(
      `  Reporter ${r.fullName} (${r.role}): phone ${r.phone}, PIN ${PIN}`,
    );
  }
  console.log(`  Photos: placeholders under ${join(uploadsRoot, 'terreni')}`);
}

// ---------- Remove ----------

async function remove(prisma: PrismaClient) {
  const projects = await prisma.project.findMany({
    where: { code: { startsWith: CODE_PREFIX } },
    select: { id: true, partnerId: true, contractorId: true },
  });
  for (const p of projects) {
    rmSync(join(uploadsRoot, 'terreni', String(p.id)), {
      recursive: true,
      force: true,
    });
  }
  // Reports point at their reporter with Restrict: reports go with the
  // project (cascade), so delete projects first, then the logins.
  await prisma.project.deleteMany({
    where: { code: { startsWith: CODE_PREFIX } },
  });
  await prisma.user.deleteMany({
    where: { email: { endsWith: `@${LOGIN_DOMAIN}` } },
  });
  for (const partnerId of new Set(projects.map((p) => p.partnerId))) {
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
  const contractor = await prisma.contractor.findFirst({
    where: { name: CONTRACTOR },
  });
  if (contractor) {
    const used =
      (await prisma.project.count({ where: { contractorId: contractor.id } })) +
      (await prisma.user.count({ where: { contractorId: contractor.id } }));
    if (used === 0)
      await prisma.contractor.delete({ where: { id: contractor.id } });
  }
  console.log(`Terreni demo removed (${projects.length} projects).`);
}

if (require.main === module) {
  const prisma = new PrismaClient();
  const run = process.argv.includes('--remove') ? remove : create;
  run(prisma)
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
