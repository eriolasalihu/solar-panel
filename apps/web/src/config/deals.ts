import { DealPhase, type PhaseBlock } from '@/interfaces';
import type { Tone } from './tones';

/** The three blocks of the process, each told apart by a tone (always shown with its name). */
const PHASE_BLOCKS: { block: PhaseBlock; label: string; tone: Tone }[] = [
  { block: 'SUPPLY', label: 'Furnizimi', tone: 'info' },
  { block: 'CLIENT', label: 'Klienti', tone: 'warning' },
  { block: 'DELIVERY', label: 'Realizimi', tone: 'success' },
];

export const BLOCK_BY_KEY = Object.fromEntries(
  PHASE_BLOCKS.map((b) => [b.block, b]),
) as Record<PhaseBlock, (typeof PHASE_BLOCKS)[number]>;

// Same order and numbers as apps/api/src/common/phases.ts.
export const PHASES: {
  phase: DealPhase;
  number: number;
  label: string;
  block: PhaseBlock;
}[] = [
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
) as Record<DealPhase, (typeof PHASES)[number]>;

/** "8. Lejet dhe rrjeti" */
export const phaseName = (phase: DealPhase) =>
  `${PHASE_BY_KEY[phase].number}. ${PHASE_BY_KEY[phase].label}`;

/** The block's tone for a phase (its TagPill), e.g. CLIENT phases are 'warning'. */
export const phaseTone = (phase: DealPhase) =>
  BLOCK_BY_KEY[PHASE_BY_KEY[phase].block].tone;
