import type { ReportView } from '@/features/terreni/shared';
import { reportWorkPhrases } from '@/features/terreni/shared';
import { formatDay, formatTime } from '@/features/terreni/format';
import { firstName } from '@/utils';
import type { ChipTone } from '../ui';

// The words of the reporter's home under Raporti v2 (SPEC §6.5, canvas
// p. 7). Pure, so the page and its tests say the same.

export const HOME_TEXT = {
  newReport: 'Raport i ri',
  noWork: 'Sot nuk u punua',
  toCorrect: 'Duhet korrigjuar',
  mine: 'Raportet e mia',
  all: 'Të gjitha raportet e mia →',
  fewer: 'Më pak',
  correct: 'Korrigjo raportin',
  afterSend:
    'Sasitë hyjnë në projekt pasi inxhinieri ta miratojë. Përgjigjja të vjen këtu.',
} as const;

const who = (r: ReportView) =>
  r.reviewedBy ? firstName(r.reviewedBy.fullName) : null;

/** "sot", "dje", "21 nën". */
export const dayWord = (today: string, iso: string, yesterday: string) =>
  iso === today ? 'sot' : iso === yesterday ? 'dje' : formatDay(iso);

/** "nr. 28 · sot, 15:42" (a report sent on another day: its work day). */
export const reportHeading = (
  r: ReportView,
  today: string,
  yesterday: string,
) =>
  `${r.reportNo ? `nr. ${r.reportNo} · ` : ''}${dayWord(today, r.reportDate, yesterday)}, ${formatTime(r.submittedAt)}`;

/** The chip of "Raportet e mia". */
export const statusChip = (
  r: ReportView,
): { label: string; tone: ChipTone } => {
  if (r.status === 'APPROVED') {
    const corrected = r.lines.some(
      (l) => l.qtyAccepted !== null && l.qtyAccepted !== undefined,
    );
    return {
      label: corrected ? 'Miratuar me korrigjim' : 'Miratuar',
      tone: 'success',
    };
  }
  if (r.status === 'REJECTED') return { label: 'Kthyer', tone: 'warning' };
  return { label: 'Në shqyrtim', tone: 'primary' };
};

/** "+3 AC · +3 DC inverterë · 4 foto", or the day without work. */
export const workSummary = (r: ReportView) => {
  if (r.isNoWork) return 'Ditë pa punë';
  const parts = reportWorkPhrases(r.lines);
  const photos = r.photosExpected || r.photos.length;
  if (photos) parts.push(`${photos} foto`);
  return parts.join(' · ');
};

/** The end of a row: "pret vendimin", "miratoi Vigan", «Në rregull.» — Vigan. */
export const decisionText = (r: ReportView) => {
  const name = who(r);
  if (r.status === 'SENT') return 'pret vendimin';
  if (r.reviewNote) return `«${r.reviewNote}»${name ? ` — ${name}` : ''}`;
  if (r.status === 'APPROVED') return name ? `miratoi ${name}` : 'miratuar';
  return name ? `ktheu ${name}` : 'kthyer';
};

export type TrackerState = 'done' | 'current' | 'todo';

/** Dërguar · Në shqyrtim · Vendimi (the card after sending). */
export const trackerSteps = (
  r: ReportView,
): { label: string; state: TrackerState }[] => {
  const decided = r.status !== 'SENT';
  const opened = decided || Boolean(r.openedAt);
  return [
    { label: 'Dërguar', state: 'done' },
    {
      label: 'Në shqyrtim',
      state: opened ? 'done' : 'current',
    },
    {
      label:
        r.status === 'APPROVED'
          ? 'Miratuar'
          : r.status === 'REJECTED'
            ? 'Kthyer'
            : 'Vendimi',
      state: decided ? 'done' : opened ? 'current' : 'todo',
    },
  ];
};

/** "Shënimi i inxhinierit: … — Vigan" of a returned report. */
export const returnNote = (r: ReportView) =>
  r.reviewNote
    ? `${r.reviewNote}${who(r) ? ` — ${who(r)}` : ''}`
    : 'Inxhinieri e ktheu pa shënim.';
