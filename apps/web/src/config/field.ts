import {
  IconAlertTriangle,
  IconArrowBackUp,
  IconCircleCheck,
  IconCircleDashed,
  IconClock,
  IconProgress,
} from '@tabler/icons-react';
import {
  FieldPhaseKey,
  FieldPhaseStatus,
  FieldReportStatus,
  type FieldProgressUnit,
} from '@/interfaces';
import type { StatusLook, Tone } from './tones';

// "Puna në terren": the words of the client's PDF "Procesi i plotë i një
// projekti solar në terren". The full template (sub-phases, checks, report
// fields) comes from GET /field/process; these are the labels every
// screen needs before it loads.

/** The 10 phases, in order (index = phase number). */
export const FIELD_PHASE_ORDER: FieldPhaseKey[] = [
  FieldPhaseKey.OFFICE,
  FieldPhaseKey.SURVEY,
  FieldPhaseKey.SITE,
  FieldPhaseKey.PILES,
  FieldPhaseKey.STRUCTURE,
  FieldPhaseKey.TRENCHES,
  FieldPhaseKey.PANELS,
  FieldPhaseKey.INVERTERS,
  FieldPhaseKey.TESTING,
  FieldPhaseKey.HANDOVER,
];

/** 0–9 */
export const fieldPhaseNumber = (phase: FieldPhaseKey) =>
  FIELD_PHASE_ORDER.indexOf(phase);

export const FIELD_PHASE_TITLES: Record<FieldPhaseKey, string> = {
  [FieldPhaseKey.OFFICE]: 'Puna në zyrë',
  [FieldPhaseKey.SURVEY]: 'Matja e tokës – gjeodeti',
  [FieldPhaseKey.SITE]: 'Organizimi i terrenit',
  [FieldPhaseKey.PILES]: 'Vendosja e shtyllave',
  [FieldPhaseKey.STRUCTURE]: 'Konstruksioni dhe profilet',
  [FieldPhaseKey.TRENCHES]: 'Kanalet dhe kabllot',
  [FieldPhaseKey.PANELS]: 'Montimi i paneleve',
  [FieldPhaseKey.INVERTERS]: 'Inverterët dhe lidhja elektrike',
  [FieldPhaseKey.TESTING]: 'Testimi dhe vënia në punë',
  [FieldPhaseKey.HANDOVER]: 'Dorëzimi te klienti',
};

/** One word, for the phase rail and tight table cells. */
export const FIELD_PHASE_SHORT: Record<FieldPhaseKey, string> = {
  [FieldPhaseKey.OFFICE]: 'Zyra',
  [FieldPhaseKey.SURVEY]: 'Matja',
  [FieldPhaseKey.SITE]: 'Terreni',
  [FieldPhaseKey.PILES]: 'Shtyllat',
  [FieldPhaseKey.STRUCTURE]: 'Konstruksioni',
  [FieldPhaseKey.TRENCHES]: 'Kanalet',
  [FieldPhaseKey.PANELS]: 'Panelet',
  [FieldPhaseKey.INVERTERS]: 'Inverterët',
  [FieldPhaseKey.TESTING]: 'Testimi',
  [FieldPhaseKey.HANDOVER]: 'Dorëzimi',
};

/** "Faza 3 · Vendosja e shtyllave" */
export const fieldPhaseName = (phase: FieldPhaseKey) =>
  `Faza ${fieldPhaseNumber(phase)} · ${FIELD_PHASE_TITLES[phase]}`;

/** PDF: "fazat ku gabimi kushton më shumë" (shown in yellow). */
export const FIELD_CRITICAL_PHASES: ReadonlySet<FieldPhaseKey> = new Set([
  FieldPhaseKey.PILES,
  FieldPhaseKey.TRENCHES,
  FieldPhaseKey.TESTING,
]);

export const FIELD_PHASE_OPTIONS = FIELD_PHASE_ORDER.map((phase) => ({
  value: phase,
  label: `${fieldPhaseNumber(phase)}. ${FIELD_PHASE_TITLES[phase]}`,
}));

export const FIELD_PHASE_STATUS_LOOKS: Record<FieldPhaseStatus, StatusLook> = {
  [FieldPhaseStatus.NOT_STARTED]: {
    label: 'Pa filluar',
    tone: 'neutral',
    icon: IconCircleDashed,
  },
  [FieldPhaseStatus.IN_PROGRESS]: {
    label: 'Në punë',
    tone: 'info',
    icon: IconProgress,
  },
  [FieldPhaseStatus.DONE]: {
    label: 'E kryer',
    tone: 'success',
    icon: IconCircleCheck,
  },
};

/** A late phase in progress reads as danger, else its status' tone. */
export const fieldPhaseTone = (status: FieldPhaseStatus, late = false): Tone =>
  late && status !== FieldPhaseStatus.DONE
    ? 'danger'
    : FIELD_PHASE_STATUS_LOOKS[status].tone;

/** For the staff (Rroni, Edon). The worker app has its own words below. */
export const FIELD_REPORT_STATUS_LOOKS: Record<FieldReportStatus, StatusLook> =
  {
    [FieldReportStatus.SUBMITTED]: {
      label: 'Për shqyrtim',
      tone: 'warning',
      icon: IconClock,
    },
    [FieldReportStatus.APPROVED]: {
      label: 'U pranua',
      tone: 'success',
      icon: IconCircleCheck,
    },
    [FieldReportStatus.RETURNED]: {
      label: 'U kthye',
      tone: 'danger',
      icon: IconArrowBackUp,
    },
  };

/** The worker's view of his report's status. */
export const FIELD_WORKER_REPORT_LOOKS: Record<FieldReportStatus, StatusLook> =
  {
    [FieldReportStatus.SUBMITTED]: {
      label: 'U dërgua — pret shqyrtimin',
      tone: 'info',
      icon: IconClock,
    },
    [FieldReportStatus.APPROVED]: {
      label: 'U pranua',
      tone: 'success',
      icon: IconCircleCheck,
    },
    [FieldReportStatus.RETURNED]: {
      label: 'U kthye',
      tone: 'danger',
      icon: IconArrowBackUp,
    },
  };

export const FIELD_MISSING_REPORT_LOOK: StatusLook = {
  label: 'Raporti i sotëm mungon',
  tone: 'danger',
  icon: IconAlertTriangle,
};

/** Reports are due every day before this hour (Kosovo time). */
export const FIELD_REPORT_DEADLINE_HOUR = 17;

/** Photos per report (common daily report). */
export const FIELD_MAX_PHOTOS = 10;

/** PIN length for field workers. */
export const FIELD_PIN = { min: 4, max: 6 } as const;

/** Defaults of the pitch calculator (PDF p.14, Prishtinë). */
export const FIELD_CALC_DEFAULTS = {
  latitude: 42.6,
  panelLengthM: 4.6,
  tiltDeg: 25,
} as const;

/** What the progress field counts, in "86 shtylla të ngulura". */
const DONE_WORDS: Record<FieldProgressUnit, string> = {
  shtylla: 'shtylla të ngulura',
  rreshta: 'rreshta të montuar',
  'metra kanal': 'metra kanal të hapur',
  panele: 'panele të montuara',
  inverterë: 'inverterë të montuar',
  stringje: 'stringje të testuara',
  pika: 'pika të matura',
  'metra rrugë': 'metra rrugë të përfunduara',
};

const qtyFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

/** 310 → "310", 1234.5 → "1 234,5" (the PDF's number style). */
const formatQty = (n: number) => qtyFormat.format(n).replace(/\./g, ' ');

/** The server's 0–100 percentage, clamped and whole (48.4 → 48). */
export const fieldPct = (pct: number | null | undefined) =>
  Math.round(Math.min(100, Math.max(0, pct ?? 0)));

/** "310 / 576 shtylla" (or "310 shtylla" without a total). */
export const fieldProgressText = (
  done: number | null,
  total: number | null,
  unit: FieldProgressUnit | null,
) => {
  if (done === null || unit === null) return null;
  return total
    ? `${formatQty(done)} / ${formatQty(total)} ${unit}`
    : `${formatQty(done)} ${unit}`;
};

/** "Çka u krye sot", prefilled: "86 shtylla të ngulura (nga 640)". */
export const fieldWorkDoneSentence = (
  qty: number,
  unit: FieldProgressUnit,
  total?: number | null,
) =>
  `${formatQty(qty)} ${DONE_WORDS[unit]}${total ? ` (nga ${formatQty(total)})` : ''}`;

/** "Faza Shtyllat do të vonohet 3 ditë sipas ritmit." */
export const fieldLateSentence = (phase: FieldPhaseKey, days: number) =>
  `Faza ${FIELD_PHASE_SHORT[phase]} do të vonohet ${days} ditë sipas ritmit.`;

/** "Ritmi ditor: 42 shtylla/ditë" */
export const fieldRateText = (
  rate: number | null,
  unit: FieldProgressUnit | null,
) =>
  rate === null || unit === null ? null : `${formatQty(rate)} ${unit}/ditë`;

/** Sentences shared by the staff screens and the worker app. */
export const FIELD_TEXT = {
  workspace: 'Puna në terren',
  missingToday: 'Raporti i sotëm mungon',
  sentWaiting: 'U dërgua — pret shqyrtimin',
  approved: 'U pranua',
  returned: (note: string | null) => (note ? `U kthye: ${note}` : 'U kthye'),
  fixAndResend: 'Rregullo dhe dërgo përsëri',
  sendFailed: 'Nuk u dërgua — provo përsëri',
  approve: 'Prano',
  returnWithNote: 'Kthe me shënim',
  returnNoteRequired: 'Shkruaj çka mungon, që ekipi ta rregullojë.',
  reportedByStaff: (name: string) => `Raportuar nga ${name}`,
  checksMissing: (done: number, total: number) =>
    `Kontrollet e inxhinierit nuk janë plotësuar (${done} nga ${total}).`,
  markPhaseDone: 'Shëno fazën të kryer',
  startPhase: 'Fillo fazën',
  noReportsYet: 'Ende nuk ka raporte nga terreni.',
  noPlan: 'Ky projekt nuk ka ende plan terreni.',
  loadError: 'Të dhënat e terrenit nuk u ngarkuan. Provoni përsëri.',
  pinWrong: 'Numri ose PIN-i është gabim.',
} as const;

/**
 * The project stages with work in the field (the API's FIELD_STAGES): a
 * new plan or daily report only for these. From "Materiali", so the plan
 * and the workers are set before the first day, to "Testimi & dorëzimi".
 */
export const FIELD_STAGES: readonly string[] = [
  'MATERIAL',
  'INSTALLATION',
  'GRID',
  'HANDOVER',
];
export const NOT_FIELD_STAGE_TEXT =
  'Puna në terren fillon kur projekti arrin fazën «Materiali».';

/**
 * A project reaching the field late (no plan yet, already at "Kyçja" or
 * "Testimi & dorëzimi"): the field phases its stage says are behind it,
 * as "0–7", for the question asked before the first plan. Mirrors the
 * API's fieldDoneThroughFor.
 */
export const LATE_FIELD_STAGES: Record<
  string,
  { through: number; label: string }
> = {
  GRID: { through: 7, label: 'Kyçja (KEDS)' },
  HANDOVER: { through: 8, label: 'Testimi & dorëzimi' },
};
