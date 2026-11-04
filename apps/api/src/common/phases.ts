import { DealPhase, ProjectStage } from '@prisma/client';

// The 11 phases in order. `number` is what people say ("phase 8"),
// `block` groups them: Supply (1-4), Client (5-8), Delivery (9-11).
export type PhaseBlock = 'SUPPLY' | 'CLIENT' | 'DELIVERY';

interface PhaseMeta {
  phase: DealPhase;
  number: number;
  label: string;
  block: PhaseBlock;
}

export const PHASES: PhaseMeta[] = [
  {
    phase: DealPhase.PRODUCT_SELECTION,
    number: 1,
    label: 'Përzgjedhja e produktit',
    block: 'SUPPLY',
  },
  {
    phase: DealPhase.SUPPLIER_SOURCING,
    number: 2,
    label: 'Gjetja e furnitorit',
    block: 'SUPPLY',
  },
  {
    phase: DealPhase.ORDER_CUSTOMS,
    number: 3,
    label: 'Porosia dhe dogana',
    block: 'SUPPLY',
  },
  { phase: DealPhase.STOCK, number: 4, label: 'Stoku', block: 'SUPPLY' },
  { phase: DealPhase.LEAD, number: 5, label: 'Klient i ri', block: 'CLIENT' },
  {
    phase: DealPhase.SURVEY_DESIGN,
    number: 6,
    label: 'Inspektimi dhe projektimi',
    block: 'CLIENT',
  },
  {
    phase: DealPhase.QUOTE_CONTRACT,
    number: 7,
    label: 'Oferta dhe kontrata',
    block: 'CLIENT',
  },
  {
    phase: DealPhase.PERMITS_GRID,
    number: 8,
    label: 'Lejet dhe rrjeti',
    block: 'CLIENT',
  },
  {
    phase: DealPhase.INSTALLATION,
    number: 9,
    label: 'Instalimi',
    block: 'DELIVERY',
  },
  {
    phase: DealPhase.COMMISSIONING,
    number: 10,
    label: 'Vënia në punë',
    block: 'DELIVERY',
  },
  {
    phase: DealPhase.AFTER_SALES,
    number: 11,
    label: 'Pas shitjes',
    block: 'DELIVERY',
  },
];

export const PHASE_BY_KEY = Object.fromEntries(
  PHASES.map((p) => [p.phase, p]),
) as Record<DealPhase, PhaseMeta>;

export const BLOCK_LABELS: Record<PhaseBlock, string> = {
  SUPPLY: 'Furnizimi',
  CLIENT: 'Klienti',
  DELIVERY: 'Realizimi',
};

/** "8. Lejet dhe rrjeti" */
export const phaseName = (phase: DealPhase) =>
  `${PHASE_BY_KEY[phase].number}. ${PHASE_BY_KEY[phase].label}`;

// ---------- Project stages (the Projects workspace) ----------

// A project goes through 5 stages ("5 fazat e projektit", Tetor 2026), each
// split into numbered sub-steps (1.1 Kërkesa … 5.4 Garancia): they are the
// stage's checklist, with who does each. Three stages are key (Materiali,
// Instalimi, Kyçja & dorëzimi). Each stage maps to one of the 11 phases
// above, and a stage change also sets Project.phase, so the phase board,
// the dashboard and the weekly report keep working unchanged.
//
// Some steps tick themselves: 3.x from the stock (requests, shipments),
// 4.x from the field work (Terreni, common/field-links.ts), 5.1 and 5.3
// from the field work too. 5.3 Dorëzimi done = the job is won.

/** One numbered step of a stage: a line of its checklist. */
export interface StageStep {
  code: string;
  label: string;
  description: string;
  /** Who does it, as the team says it ("Rroni → Besi"); none = the team. */
  owner: string | null;
}

interface StageMeta {
  key: ProjectStage;
  number: number;
  label: string;
  description: string;
  /** Materiali, Instalimi, Kyçja & dorëzimi. */
  isKey: boolean;
  phase: DealPhase;
  /** Created for every new project; editable per project. */
  checklist: StageStep[];
}

/** Who does the installation steps (as in the Terreni work). */
const FIELD_OWNER = 'Raportuesi i terrenit · konfirmon Rroni';

export const STAGES: StageMeta[] = [
  {
    key: ProjectStage.REQUEST,
    number: 1,
    label: 'Kërkesa & vizita',
    description: 'Të dhënat e klientit dhe vizita në sit.',
    isKey: false,
    phase: DealPhase.LEAD,
    checklist: [
      {
        code: '1.1',
        label: 'Kërkesa',
        description: 'Të dhënat e klientit, vendndodhja, çfarë dëshiron',
        owner: null,
      },
      {
        code: '1.2',
        label: 'Vizita në sit',
        description: 'Matje, foto, kontrolli i panelit elektrik',
        owner: null,
      },
    ],
  },
  {
    key: ProjectStage.OFFER,
    number: 2,
    label: 'Oferta & kontrata',
    description: 'Dizajni, kalkulimi, oferta, kontrata dhe avansi.',
    isKey: false,
    phase: DealPhase.QUOTE_CONTRACT,
    checklist: [
      {
        code: '2.1',
        label: 'Oferta',
        description: 'Dizajni, kalkulimi, miratimi',
        owner: 'Rroni → Edon/Vigan',
      },
      {
        code: '2.2',
        label: 'Kontrata',
        description: 'Nënshkrimi dhe avansi',
        owner: null,
      },
    ],
  },
  {
    key: ProjectStage.MATERIAL,
    number: 3,
    label: 'Materiali',
    description: 'Stoku, porosia, dërgesa dhe mbërritja e materialit.',
    isKey: true,
    phase: DealPhase.STOCK,
    checklist: [
      {
        code: '3.1',
        label: 'Kontrolli me stokun',
        description: 'Çfarë ka në depo dhe çfarë mungon',
        owner: 'Rroni → Besi',
      },
      {
        code: '3.2',
        label: 'Porosia nga Kina',
        description: 'Çmimi, afati, dokumentet e furnitorit',
        owner: 'Edon / Vigan',
      },
      {
        code: '3.3',
        label: 'Dërgesa',
        description: 'Ndjekja e transportit dhe e dokumenteve',
        owner: 'Besi',
      },
      {
        code: '3.4',
        label: 'Mbërritja në depo',
        description: 'Numërimi dhe konfirmimi, Stoku përditësohet',
        owner: 'Besi',
      },
    ],
  },
  {
    key: ProjectStage.INSTALLATION,
    number: 4,
    label: 'Instalimi',
    description:
      'Të gjitha: bën Raportuesi i terrenit, konfirmon Rroni. Raport ditor me foto.',
    isKey: true,
    phase: DealPhase.INSTALLATION,
    checklist: [
      {
        code: '4.1',
        label: 'Përgatitja',
        description: 'Qasja, siguria, materiali në sit',
        owner: FIELD_OWNER,
      },
      {
        code: '4.2',
        label: 'Struktura',
        description: 'Kornizat dhe shinat, fiksimet',
        owner: FIELD_OWNER,
      },
      {
        code: '4.3',
        label: 'Panelet',
        description: 'Montimi, numri i konfirmuar',
        owner: FIELD_OWNER,
      },
      {
        code: '4.4',
        label: 'Kabllimi',
        description: 'Kabllot DC/AC, metrat, lidhjet',
        owner: FIELD_OWNER,
      },
      {
        code: '4.5',
        label: 'Inverteri',
        description: 'Inverteri dhe mbrojtjet',
        owner: FIELD_OWNER,
      },
      {
        code: '4.6',
        label: 'Testimi',
        description: 'Tensioni, fuqia, kontrolli i sigurisë',
        owner: FIELD_OWNER,
      },
    ],
  },
  {
    key: ProjectStage.HANDOVER,
    number: 5,
    label: 'Kyçja & dorëzimi',
    description: 'Kyçja në KEDS, pranimi, dorëzimi te klienti dhe garancia.',
    isKey: true,
    phase: DealPhase.COMMISSIONING,
    checklist: [
      {
        code: '5.1',
        label: 'Kyçja me KEDS',
        description: 'Procedura e rrjetit dhe dokumentet',
        owner: 'Rroni / Edon',
      },
      {
        code: '5.2',
        label: 'Testimi dhe pranimi',
        description: 'Prova përfundimtare e sistemit',
        owner: 'Rroni',
      },
      {
        code: '5.3',
        label: 'Dorëzimi',
        description: 'Trajnimi, dokumentet, raporti i mbylljes, faturimi final',
        owner: 'Rroni, Erza',
      },
      {
        code: '5.4',
        label: 'Garancia',
        description: 'Monitorim, pastrim, riparime sipas kontratës',
        owner: 'Rroni',
      },
    ],
  },
];

export const STAGE_BY_KEY = Object.fromEntries(
  STAGES.map((s) => [s.key, s]),
) as Record<ProjectStage, StageMeta>;

/** Stage -> the DealPhase kept in sync with it. */
export const STAGE_TO_PHASE = Object.fromEntries(
  STAGES.map((s) => [s.key, s.phase]),
) as Record<ProjectStage, DealPhase>;

/** "3.2" -> the step and its stage. */
export const STEP_BY_CODE = new Map(
  STAGES.flatMap((s) =>
    s.checklist.map((step) => [step.code, { ...step, stage: s.key }] as const),
  ),
);

/** 2.1 Oferta: a saved calculation marks it under way (the design is done). */
export const OFFER_STEP = '2.1';
/** 5.3 Dorëzimi done: the job is handed over, the deal is won. */
export const HANDOVER_STEP = '5.3';

/**
 * Phase -> stage, for deals moved on the older phase board (PATCH phase).
 * The supply phases (1-3) come before any client work, so REQUEST.
 */
export const PHASE_TO_STAGE: Record<DealPhase, ProjectStage> = {
  PRODUCT_SELECTION: ProjectStage.REQUEST,
  SUPPLIER_SOURCING: ProjectStage.REQUEST,
  ORDER_CUSTOMS: ProjectStage.REQUEST,
  STOCK: ProjectStage.MATERIAL,
  LEAD: ProjectStage.REQUEST,
  SURVEY_DESIGN: ProjectStage.REQUEST,
  QUOTE_CONTRACT: ProjectStage.OFFER,
  PERMITS_GRID: ProjectStage.HANDOVER,
  INSTALLATION: ProjectStage.INSTALLATION,
  COMMISSIONING: ProjectStage.HANDOVER,
  AFTER_SALES: ProjectStage.HANDOVER,
};

// Stage moves are only kept as history lines, written by ProjectsService
// (changeStage and the phase board) as "Faza u ndryshua: Oferta → Kontrata".
export const STAGE_MOVE_PREFIX = 'Faza u ndryshua: ';
const STAGE_MOVE = /^Faza u ndryshua: (.+) → (.+)$/;
// The 9 stages before November 2026, so older history lines still place a
// project in time (a move between two of them inside one new stage, e.g.
// Kërkesa → Vizita, is no longer a move: see parseStageMove).
const LEGACY_STAGE_LABELS: [string, ProjectStage][] = [
  ['Kërkesa', ProjectStage.REQUEST],
  ['Vizita', ProjectStage.REQUEST],
  ['Oferta', ProjectStage.OFFER],
  ['Kontrata', ProjectStage.OFFER],
  ['Materiali', ProjectStage.MATERIAL],
  ['Instalimi', ProjectStage.INSTALLATION],
  ['Kyçja (KEDS)', ProjectStage.HANDOVER],
  ['Testimi & dorëzimi', ProjectStage.HANDOVER],
  ['Garancia', ProjectStage.HANDOVER],
];
const STAGE_BY_LABEL = new Map<string, ProjectStage>([
  ...LEGACY_STAGE_LABELS,
  ...STAGES.map((s) => [s.label, s.key] as [string, ProjectStage]),
]);
export const parseStageMove = (text: string) => {
  const m = STAGE_MOVE.exec(text);
  const from = m && STAGE_BY_LABEL.get(m[1]);
  const to = m && STAGE_BY_LABEL.get(m[2]);
  return from && to && from !== to ? { from, to } : null;
};
