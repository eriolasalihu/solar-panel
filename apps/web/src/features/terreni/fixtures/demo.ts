import type { BlueprintJson } from '../shared/terreni-blueprint';
import type { PhaseStatus } from '../shared/terreni-progress';
import type {
  MemberRoleCode,
  MemberView,
  PersonRef,
  ProjectHeader,
  ReportStatusCode,
} from '../shared/terreni-types';
import blueprintJson from './blueprint-toke.json';

// The prototype's demo data (docs/terreni-toke/prototype.html, SPEC §5.8),
// the same numbers the API demo seed writes (prisma/seeds/seed-terreni-demo.ts).
// "Today" in the prototype is 9 November 2026.

export const DEMO_BLUEPRINT = blueprintJson as unknown as BlueprintJson;
export const DEMO_TODAY = '2026-11-09';

export interface DemoUser extends PersonRef {
  kind: 'STAFF' | 'FIELD_WORKER';
  phone: string | null;
  contractor: string | null;
  /** "Fatos · nënkontraktori" */
  roleLabel: string;
}

export const DEMO_USERS = {
  vigan: {
    id: 1,
    fullName: 'Vigan',
    kind: 'STAFF',
    phone: null,
    contractor: null,
    roleLabel: 'Vigan · ACE',
  },
  rroni: {
    id: 2,
    fullName: 'Rroni',
    kind: 'STAFF',
    phone: null,
    contractor: null,
    roleLabel: 'Rroni · inxhinieri',
  },
  agoni: {
    id: 3,
    fullName: 'Agoni',
    kind: 'STAFF',
    phone: null,
    contractor: null,
    roleLabel: 'Agoni · ACE',
  },
  besi: {
    id: 4,
    fullName: 'Besi',
    kind: 'STAFF',
    phone: null,
    contractor: null,
    roleLabel: 'Besi · logjistika',
  },
  fatos: {
    id: 5,
    fullName: 'Fatos',
    kind: 'FIELD_WORKER',
    phone: '+38344100001',
    contractor: 'Nënkontraktori A',
    roleLabel: 'Fatos · nënkontraktori',
  },
  arben: {
    id: 6,
    fullName: 'Arben',
    kind: 'FIELD_WORKER',
    phone: '+38344100002',
    contractor: 'Nënkontraktori A',
    roleLabel: 'Arben · elektricisti',
  },
} satisfies Record<string, DemoUser>;

export type DemoUserKey = keyof typeof DEMO_USERS;

export interface DemoPhase {
  status: PhaseStatus;
  /** Office phases: the day it was done. */
  done?: string;
  plan?: [string, string];
  doneQty?: number;
  steps?: Record<string, number | boolean>;
}

export interface DemoLine {
  stepCode: string | null;
  qtyDelta?: number;
  checkDone?: boolean;
  tableLabel?: string;
  segmentIndex?: number;
}

export interface DemoReport {
  id: string;
  reportDate: string;
  time: string; // "16:40", local
  phaseCode: string;
  reporter: DemoUserKey;
  status: ReportStatusCode;
  lines: DemoLine[];
  photos: number;
  note: string | null;
  problemText?: string;
}

export interface DemoProblem {
  phaseCode: string;
  text: string;
  date: string;
  reportId?: string;
}

export interface DemoBlueprint {
  options: Record<string, boolean>;
  quantities: Record<string, number>;
  quantitiesNote: string;
  blocks: { id: string; tables: number }[];
  workdays: number[];
  fieldStart: string;
  plannedEnd: string;
  phases: Record<string, DemoPhase>;
  problems: DemoProblem[];
  reports: DemoReport[];
  members: { user: DemoUserKey; role: MemberRoleCode }[];
}

export interface DemoProject {
  header: ProjectHeader;
  blueprint: DemoBlueprint | null;
}

const officeDone = (done: string, steps: string[]): DemoPhase => ({
  status: 'kryer',
  done,
  steps: Object.fromEntries(steps.map((s) => [s, true])),
});

export const DRENAS: DemoProject = {
  header: {
    id: 101,
    code: 'TERRENI-DEMO-DRENAS',
    title: 'Parku Solar Drenas',
    location: 'Drenas',
    client: 'Investitor privat',
    contractor: 'Nënkontraktori A',
    capacityKw: 1220,
    capacityLabel: '1.22 MWp',
    mountType: 'TOKE',
    mountTypeLabel: 'Në tokë',
    stage: 'INSTALLATION',
    isLive: true,
  },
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
    workdays: [1, 2, 3, 4, 5, 6],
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
        phaseCode: 'F3',
        text: 'Tabela B7: pila nr. 4 hasi gur në 1,1 m — nuk arrin thellësinë 1,6 m. Pritet përgjigja e Rronit.',
        date: '2026-11-06',
        reportId: '5d0a7a3e-0001-4d00-8000-000000000006',
      },
      {
        phaseCode: 'F7',
        text: 'Segmenti 120–180 m: shiriti sinjalizues mungon në punishte — nuk vazhdohet mbulimi.',
        date: '2026-11-08',
      },
    ],
    reports: [
      {
        id: '5d0a7a3e-0001-4d00-8000-000000000001',
        reportDate: '2026-11-09',
        time: '16:40',
        phaseCode: 'F3',
        reporter: 'fatos',
        status: 'SENT',
        lines: [
          { stepCode: 'F3.1', qtyDelta: 14 },
          { stepCode: 'F3.2', qtyDelta: 2 },
          { stepCode: 'F3.3', qtyDelta: 2 },
        ],
        photos: 6,
        note: 'Makina e ngulitjes punoi gjithë ditën në bllokun B.',
      },
      {
        id: '5d0a7a3e-0001-4d00-8000-000000000002',
        reportDate: '2026-11-09',
        time: '16:20',
        phaseCode: 'F4',
        reporter: 'fatos',
        status: 'SENT',
        lines: [
          { stepCode: null, qtyDelta: 52, tableLabel: 'A7' },
          { stepCode: null, qtyDelta: 52, tableLabel: 'A8' },
        ],
        photos: 4,
        note: null,
      },
      {
        id: '5d0a7a3e-0001-4d00-8000-000000000003',
        reportDate: '2026-11-09',
        time: '15:50',
        phaseCode: 'F7',
        reporter: 'arben',
        status: 'SENT',
        lines: [
          { stepCode: 'F7.1', qtyDelta: 30 },
          { stepCode: 'F7.2', qtyDelta: 30 },
          { stepCode: 'F7.3', qtyDelta: 30 },
        ],
        photos: 5,
        note: 'Mbulimi i segmentit 120–180 m pezullohet: mungon shiriti sinjalizues.',
      },
      {
        id: '5d0a7a3e-0001-4d00-8000-000000000004',
        reportDate: '2026-11-08',
        time: '17:05',
        phaseCode: 'F6',
        reporter: 'fatos',
        status: 'APPROVED',
        lines: [{ stepCode: null, qtyDelta: 60 }],
        photos: 3,
        note: null,
      },
      {
        id: '5d0a7a3e-0001-4d00-8000-000000000005',
        reportDate: '2026-11-07',
        time: '16:55',
        phaseCode: 'F3',
        reporter: 'fatos',
        status: 'APPROVED',
        lines: [
          { stepCode: 'F3.1', qtyDelta: 12 },
          { stepCode: 'F3.5', qtyDelta: 2 },
          { stepCode: 'F3.6', qtyDelta: 2 },
        ],
        photos: 7,
        note: 'Agoni kontrolloi shenjat e bulonave në A11–A12.',
      },
      {
        id: '5d0a7a3e-0001-4d00-8000-000000000006',
        reportDate: '2026-11-06',
        time: '16:30',
        phaseCode: 'F3',
        reporter: 'fatos',
        status: 'APPROVED',
        lines: [{ stepCode: 'F3.1', qtyDelta: 10 }],
        photos: 5,
        note: 'Problem: pila B7-4 hasi gur. Foto të bashkangjitura.',
        problemText:
          'Tabela B7: pila nr. 4 hasi gur në 1,1 m — nuk arrin thellësinë 1,6 m. Pritet përgjigja e Rronit.',
      },
    ],
    members: [
      { user: 'rroni', role: 'INXHINIER' },
      { user: 'agoni', role: 'MBIKEQYRES' },
      { user: 'fatos', role: 'RAPORTUES' },
      { user: 'arben', role: 'RAPORTUES' },
    ],
  },
};

export const KLINE: DemoProject = {
  header: {
    id: 102,
    code: 'TERRENI-DEMO-KLINE',
    title: 'Parku Solar Klinë',
    location: 'Klinë',
    client: 'Pinarch',
    contractor: null,
    capacityKw: 2400,
    capacityLabel: '2.4 MWp',
    mountType: 'TOKE',
    mountTypeLabel: 'Në tokë',
    stage: 'OFFER',
    isLive: true,
  },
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
    workdays: [1, 2, 3, 4, 5, 6],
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
    members: [{ user: 'rroni', role: 'INXHINIER' }],
  },
};

export const FERIZAJ: DemoProject = {
  header: {
    id: 103,
    code: 'TERRENI-DEMO-FERIZAJ',
    title: 'Fabrika Ferizaj',
    location: 'Ferizaj',
    client: 'Fabrika Ferizaj',
    contractor: null,
    capacityKw: 600,
    capacityLabel: '600 kWp',
    mountType: 'FABRIKE',
    mountTypeLabel: 'Në kulm · fabrikë',
    stage: 'MATERIAL',
    isLive: true,
  },
  blueprint: null,
};

export const FUSHE_KOSOVE: DemoProject = {
  header: {
    id: 104,
    code: 'TERRENI-DEMO-FUSHEKOSOVE',
    title: 'Depo logjistike Fushë Kosovë',
    location: 'Fushë Kosovë',
    client: 'Depo logjistike Fushë Kosovë',
    contractor: null,
    capacityKw: 450,
    capacityLabel: '450 kWp',
    mountType: 'KULM',
    mountTypeLabel: 'Në kulm · depo',
    stage: 'OFFER',
    isLive: true,
  },
  blueprint: null,
};

export const DEMO_PROJECTS: DemoProject[] = [
  DRENAS,
  KLINE,
  FERIZAJ,
  FUSHE_KOSOVE,
];

export const demoMember = (
  id: number,
  user: DemoUser,
  role: MemberRoleCode,
): MemberView => ({
  id,
  user: {
    id: user.id,
    fullName: user.fullName,
    kind: user.kind,
    phone: user.phone,
    contractor: user.contractor,
  },
  role,
});
