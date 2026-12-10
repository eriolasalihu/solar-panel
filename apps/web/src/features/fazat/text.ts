import {
  FAZA_STATUS_LABEL,
  type FazaView,
} from '@/features/terreni/shared/terreni-fazat';
import { formatDate, formatWeekdayDate } from '@/utils';

/** "14 dhj" */
export const shortDay = (iso: string | null) =>
  iso ? formatDate(iso, 'd MMM').toLowerCase() : '…';

/** "16 nën → 18 dhj", or "14 → 23 dhj" inside one month. */
export const dateRange = (start: string | null, end: string | null) => {
  if (!start && !end) return 'pa data';
  if (start && end && start.slice(0, 7) === end.slice(0, 7)) {
    return `${Number(start.slice(8, 10))} → ${shortDay(end)}`;
  }
  return `${shortDay(start)} → ${shortDay(end)}`;
};

/** "7 dhjetor 2026" */
export const longDay = (iso: string | null) =>
  iso ? formatDate(iso, 'd MMMM yyyy').toLowerCase() : '…';

/** "e hënë, 14 dhjetor" */
export const weekDay = (iso: string | null) =>
  iso ? formatWeekdayDate(iso) : 'pa datë';

/** The needs that run late (after their date, or past the start). */
export const lateNeeds = (p: FazaView) =>
  p.needs.filter(
    (n) =>
      n.state !== 'GATI' && (n.timing === 'vonon' || n.timing === 'rrezikon'),
  );

/** "1 nevojë vonon", or the status's own name. */
export const statusText = (p: FazaView) => {
  if (p.status === 'nevoje_vonon') {
    const n = lateNeeds(p).length || 1;
    return n === 1 ? '1 nevojë vonon' : `${n} nevoja vonojnë`;
  }
  return FAZA_STATUS_LABEL[p.status];
};
