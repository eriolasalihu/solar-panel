import { AbsenceKind, LejeReason } from '@prisma/client';

// Albanian words of Pushimet for notices and the audit: kinds, reasons,
// "3 Mar – 7 Mar", "1 ditë".

export const ABSENCE_LABEL: Record<AbsenceKind, string> = {
  VJETOR: 'Pushim vjetor',
  MJEKESOR: 'Pushim mjekësor',
  LEJE: 'Leje personale',
  PA_PAGESE: 'Pa pagesë',
};
export const LEJE_LABEL: Record<LejeReason, string> = {
  MARTESE: 'Martesë',
  LINDJE: 'Lindje e fëmijës',
  VDEKJE: 'Vdekje në familjen e ngushtë',
  DHURIM_GJAKU: 'Dhurim gjaku',
};
export const MONTHS = [
  'Jan',
  'Shk',
  'Mar',
  'Pri',
  'Maj',
  'Qer',
  'Kor',
  'Gus',
  'Sht',
  'Tet',
  'Nën',
  'Dhj',
];
/** "28 Dhj" — for notifications and audit lines. */
export const short = (d: string) =>
  `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
export const range = (from: string, to: string) =>
  from === to ? short(from) : `${short(from)} – ${short(to)}`;
export const plural = (n: number) => (n === 1 ? '1 ditë' : `${n} ditë`);
