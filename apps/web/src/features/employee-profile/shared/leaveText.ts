import { formatDate } from '@/utils';
import type {
  AbsenceKind,
  AbsenceState,
  LejeReason,
} from '../api/employeeProfile';

// Pushimet's words and colours (spec 8.4): the four kinds look the same on
// every screen, and every tinted day also carries its word.

export const ABSENCE_KINDS: AbsenceKind[] = [
  'VJETOR',
  'MJEKESOR',
  'LEJE',
  'PA_PAGESE',
];

export const ABSENCE_LABEL: Record<AbsenceKind, string> = {
  VJETOR: 'Pushim vjetor',
  MJEKESOR: 'Pushim mjekësor',
  LEJE: 'Leje personale',
  PA_PAGESE: 'Pa pagesë',
};

/** The word on a calendar day. */
export const ABSENCE_TAG: Record<AbsenceKind, string> = {
  VJETOR: 'Vjetor',
  MJEKESOR: 'Mjekësor',
  LEJE: 'Leje',
  PA_PAGESE: 'Pa pagesë',
};

export const LEJE_LABEL: Record<LejeReason, string> = {
  MARTESE: 'Martesë',
  LINDJE: 'Lindje e fëmijës',
  VDEKJE: 'Vdekje në familjen e ngushtë',
  DHURIM_GJAKU: 'Dhurim gjaku',
};
export const LEJE_REASONS: LejeReason[] = [
  'MARTESE',
  'LINDJE',
  'VDEKJE',
  'DHURIM_GJAKU',
];

/** Dot, tinted day and its text, the solid edge of an approved day. */
export const ABSENCE_LOOK: Record<
  AbsenceKind,
  { dot: string; soft: string; fg: string; edge: string; dashed: string }
> = {
  VJETOR: {
    dot: 'bg-leave-annual',
    soft: 'bg-leave-annual-soft',
    fg: 'text-leave-annual-fg',
    edge: 'border border-leave-annual',
    dashed: 'border-[1.5px] border-dashed border-leave-annual',
  },
  MJEKESOR: {
    dot: 'bg-leave-sick',
    soft: 'bg-leave-sick-soft',
    fg: 'text-leave-sick-fg',
    edge: 'border border-leave-sick',
    dashed: 'border-[1.5px] border-dashed border-leave-sick',
  },
  LEJE: {
    dot: 'bg-leave-leje',
    soft: 'bg-leave-leje-soft',
    fg: 'text-leave-leje-fg',
    edge: 'border border-leave-leje',
    dashed: 'border-[1.5px] border-dashed border-leave-leje',
  },
  PA_PAGESE: {
    dot: 'bg-leave-unpaid',
    soft: 'bg-leave-unpaid-soft',
    fg: 'text-leave-unpaid-fg',
    edge: 'border border-leave-unpaid',
    dashed: 'border-[1.5px] border-dashed border-leave-unpaid',
  },
};

export const STATE_LABEL: Record<AbsenceState, string> = {
  KERKUAR: 'Në pritje',
  APROVUAR: 'Aprovuar',
  REFUZUAR: 'Refuzuar',
  ANULUAR: 'Anuluar',
};
export const STATE_TONE = {
  KERKUAR: 'primary',
  APROVUAR: 'success',
  REFUZUAR: 'danger',
  ANULUAR: 'neutral',
} as const satisfies Record<AbsenceState, string>;

/** "1 ditë", "3 ditë" (Albanian keeps "ditë" for both). */
export const daysText = (n: number) => `${formatNumber(n)} ditë`;

/** 7.5 → "7,5". */
export const formatNumber = (n: number) =>
  Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',');

const month = (d: string) => formatDate(d, 'MMMM').toLowerCase();
const dayN = (d: string) => String(Number(d.slice(8, 10)));

/** "28–30 dhjetor", "28 dhjetor – 4 janar 2027", "19 qershor". */
export function rangeText(from: string, to: string, withYear = false) {
  const y = (d: string) => (withYear ? ` ${d.slice(0, 4)}` : '');
  if (from === to) return `${dayN(from)} ${month(from)}${y(from)}`;
  if (from.slice(0, 7) === to.slice(0, 7)) {
    return `${dayN(from)}–${dayN(to)} ${month(to)}${y(to)}`;
  }
  if (from.slice(0, 4) === to.slice(0, 4)) {
    return `${dayN(from)} ${month(from)} – ${dayN(to)} ${month(to)}${y(to)}`;
  }
  return `${dayN(from)} ${month(from)} ${from.slice(0, 4)} – ${dayN(to)} ${month(to)} ${to.slice(0, 4)}`;
}

/** "9 Dhj", for the small pill "Në pushim deri 9 Dhj". */
export const shortDate = (d: string) => {
  const m = formatDate(d, 'MMM');
  return `${dayN(d)} ${m.charAt(0).toUpperCase()}${m.slice(1).replace('.', '')}`;
};

const WEEKDAY_NAMES = [
  'E hënë',
  'E martë',
  'E mërkurë',
  'E enjte',
  'E premte',
  'E shtunë',
  'E diel',
];

/** "E hënë 28", a chip in the dialog (board 7). */
export const chipDay = (d: string) =>
  `${WEEKDAY_NAMES[weekdayIndex(d)]} ${dayN(d)}`;

/** Monday-first short weekday names. */
export const WEEKDAYS = ['Hën', 'Mar', 'Mër', 'Enj', 'Pre', 'Sht', 'Die'];

/** "Dhjetor 2026". */
export const monthTitle = (year: number, monthIndex: number) => {
  const m = formatDate(
    `${year}-${String(monthIndex + 1).padStart(2, '0')}-01`,
    'MMMM yyyy',
  );
  return `${m.charAt(0).toUpperCase()}${m.slice(1)}`;
};

/** "yyyy-MM-dd" for a day of a month. */
export const dayKey = (year: number, monthIndex: number, day: number) =>
  `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

export const addDays = (d: string, n: number) =>
  new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

/** 0 = Monday … 6 = Sunday. */
export const weekdayIndex = (d: string) =>
  (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7;
