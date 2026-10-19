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

// The workspace follows a project through 9 stages. Each maps to one of the
// 11 phases above, and a stage change also sets Project.phase, so the phase
// board, the dashboard and the weekly report keep working unchanged.

/** The board groups the 9 stages into 5 columns. */
export type StageColumn =
  | 'REQUEST_VISIT'
  | 'OFFER_CONTRACT'
  | 'MATERIAL_INSTALL'
  | 'GRID_HANDOVER'
  | 'WARRANTY';

interface StageMeta {
  key: ProjectStage;
  number: number;
  label: string;
  description: string;
  column: StageColumn;
  phase: DealPhase;
  /** Created for every new project; editable per project. */
  checklist: string[];
}

/** The OFFER stage's first line: done when a calculation is saved. */
export const CALCULATION_ITEM_LABEL = 'Kalkulimi i sistemit';

// KEDS in two steps: the application goes in with the contract (4), the
// grid connection comes after the installation (7).
export const STAGES: StageMeta[] = [
  {
    key: ProjectStage.REQUEST,
    number: 1,
    label: 'Kërkesa',
    description: 'Të dhënat e klientit, lloji i objektit, konsumi.',
    column: 'REQUEST_VISIT',
    phase: DealPhase.LEAD,
    checklist: [
      'Të dhënat e klientit të plota',
      'Lloji i objektit dhe konsumi mujor',
      'Data e vizitës u caktua',
    ],
  },
  {
    key: ProjectStage.VISIT,
    number: 2,
    label: 'Vizita',
    description: 'Matjet, fotot e çatisë, paneli elektrik.',
    column: 'REQUEST_VISIT',
    phase: DealPhase.SURVEY_DESIGN,
    checklist: [
      'Matjet e çatisë',
      'Fotot e çatisë',
      'Kontrolli i panelit elektrik',
      'Raporti i vizitës',
    ],
  },
  {
    key: ProjectStage.OFFER,
    number: 3,
    label: 'Oferta',
    description: 'Kalkulimi me çmimet e stokut dhe oferta.',
    column: 'OFFER_CONTRACT',
    phase: DealPhase.QUOTE_CONTRACT,
    checklist: [
      CALCULATION_ITEM_LABEL,
      'Oferta u përgatit',
      'Oferta u dërgua te klienti',
      'Oferta u pranua',
    ],
  },
  {
    key: ProjectStage.CONTRACT,
    number: 4,
    label: 'Kontrata',
    description:
      'Kontrata e nënshkruar, paradhënia, aplikimi për kyçje në KEDS.',
    column: 'OFFER_CONTRACT',
    phase: DealPhase.QUOTE_CONTRACT,
    checklist: [
      'Kontrata u nënshkrua',
      'Paradhënia u pagua',
      'Skema elektrike',
      'Aplikimi për kyçje u dorëzua në KEDS',
    ],
  },
  {
    key: ProjectStage.MATERIAL,
    number: 5,
    label: 'Materiali',
    description: 'Kërkesa për material te stoku, materiali i rezervuar.',
    column: 'MATERIAL_INSTALL',
    phase: DealPhase.STOCK,
    checklist: [
      'Kërkesa për material u dërgua',
      'Materiali u miratua',
      'Materiali doli nga depoja',
    ],
  },
  {
    key: ProjectStage.INSTALLATION,
    number: 6,
    label: 'Instalimi',
    description: 'Lista e kontrollit, raportet, fotot.',
    column: 'MATERIAL_INSTALL',
    phase: DealPhase.INSTALLATION,
    checklist: [
      'Konstruksioni i montuar në çati',
      'Panelet e montuara',
      'Kabllimi DC dhe konektorët MC4',
      'Invertori i montuar',
      'Kuti mbrojtëse DC/AC e montuar',
      'Tokëzimi dhe mbrojtja nga rrufeja',
      'Foto të çdo vargu panelesh',
    ],
  },
  {
    key: ProjectStage.GRID,
    number: 7,
    label: 'Kyçja (KEDS)',
    description: 'Aprovimi nga KEDS, kyçja në rrjet, njehsori.',
    column: 'GRID_HANDOVER',
    phase: DealPhase.PERMITS_GRID,
    checklist: [
      'Aprovimi nga KEDS',
      'Kyçja në rrjet u krye',
      'Njehsori dydrejtimësh u vendos',
    ],
  },
  {
    key: ProjectStage.HANDOVER,
    number: 8,
    label: 'Testimi & dorëzimi',
    description: 'Matjet, procesverbali, trajnimi i klientit.',
    column: 'GRID_HANDOVER',
    phase: DealPhase.COMMISSIONING,
    checklist: [
      'Matjet dhe testimi',
      'Procesverbali i dorëzimit',
      'Trajnimi i klientit',
      'Fotot e dorëzimit',
    ],
  },
  {
    key: ProjectStage.WARRANTY,
    number: 9,
    label: 'Garancia',
    description: 'Kontrollet periodike, ankesat.',
    column: 'WARRANTY',
    phase: DealPhase.AFTER_SALES,
    checklist: ['Kontrolli i parë periodik'],
  },
];

export const STAGE_BY_KEY = Object.fromEntries(
  STAGES.map((s) => [s.key, s]),
) as Record<ProjectStage, StageMeta>;

/** Stage -> the DealPhase kept in sync with it. */
export const STAGE_TO_PHASE = Object.fromEntries(
  STAGES.map((s) => [s.key, s.phase]),
) as Record<ProjectStage, DealPhase>;

export const STAGE_COLUMNS: { key: StageColumn; label: string }[] = [
  { key: 'REQUEST_VISIT', label: 'Kërkesa & vizita' },
  { key: 'OFFER_CONTRACT', label: 'Oferta & kontrata' },
  { key: 'MATERIAL_INSTALL', label: 'Materiali & instalimi' },
  { key: 'GRID_HANDOVER', label: 'Kyçja & dorëzimi' },
  { key: 'WARRANTY', label: 'Garancia' },
];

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
  SURVEY_DESIGN: ProjectStage.VISIT,
  QUOTE_CONTRACT: ProjectStage.OFFER,
  PERMITS_GRID: ProjectStage.GRID,
  INSTALLATION: ProjectStage.INSTALLATION,
  COMMISSIONING: ProjectStage.HANDOVER,
  AFTER_SALES: ProjectStage.WARRANTY,
};

// Stage moves are only kept as history lines, written by ProjectsService
// (changeStage and the phase board) as "Faza u ndryshua: Oferta → Kontrata".
export const STAGE_MOVE_PREFIX = 'Faza u ndryshua: ';
const STAGE_MOVE = /^Faza u ndryshua: (.+) → (.+)$/;
const STAGE_BY_LABEL = new Map(STAGES.map((s) => [s.label, s.key]));
export const parseStageMove = (text: string) => {
  const m = STAGE_MOVE.exec(text);
  const from = m && STAGE_BY_LABEL.get(m[1]);
  const to = m && STAGE_BY_LABEL.get(m[2]);
  return from && to ? { from, to } : null;
};
