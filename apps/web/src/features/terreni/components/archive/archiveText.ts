import {
  dayOfInstant,
  formatDayTime,
  formatMonthLong,
  formatTime,
  formatWaited,
  formatWorkDay,
} from '@/features/terreni/format';
import type {
  ArchiveDay,
  ArchiveMissing,
  ArchiveRow,
} from '@/features/terreni/shared';

// "Arkivi i raporteve" (SPEC §6.3, canvas p. 4): the words and the dates
// of the archive. Pure (archiveText.test.ts).

const utc = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
};

/** "2026-11-23" + 1 -> "2026-11-24" */
export const addDaysIso = (iso: string, n: number) => {
  const d = utc(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** "2026-11-23" -> "2026-11" */
export const monthOf = (iso: string) => iso.slice(0, 7);

/** "2026-11" + 1 -> "2026-12" */
export const shiftMonth = (month: string, n: number) => {
  const d = utc(`${month}-01`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
};

/** "2026-11" -> "Nëntor 2026" */
export const monthTitle = (month: string) => {
  const name = formatMonthLong(`${month}-01`);
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${month.slice(0, 4)}`;
};

/** "2026-11-23" -> "e hënë, 23 nëntor 2026" (the day header). */
export const longDay = (iso: string) => {
  const weekday = formatWorkDay(iso).split(',')[0];
  return `${weekday}, ${Number(iso.slice(8, 10))} ${formatMonthLong(iso)} ${iso.slice(0, 4)}`;
};

/** The month as weeks from Monday; null pads the first and last week. */
export const monthGrid = (month: string): (string | null)[][] => {
  const first = utc(`${month}-01`);
  const lead = (first.getUTCDay() + 6) % 7;
  const days: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = first; d.toISOString().slice(0, 7) === month;) {
    days.push(d.toISOString().slice(0, 10));
    d = new Date(d.getTime() + 86_400_000);
  }
  while (days.length % 7) days.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  return weeks;
};

/** The four counters of the day, as the canvas writes them. */
export const counterCards = (c: ArchiveDay['counters']) => {
  const closed = c.approved + c.returned;
  const closedParts = [
    c.approved ? `${c.approved} miratuar` : null,
    c.returned ? `${c.returned} kthyer` : null,
  ].filter(Boolean);
  return [
    {
      value: c.reports,
      label:
        `${c.reports === 1 ? 'raport' : 'raporte'}` +
        (c.projects
          ? ` nga ${c.projects} ${c.projects === 1 ? 'projekt' : 'projekte'}`
          : ''),
    },
    {
      value: closed,
      label: `${closed === 1 ? 'i mbyllur' : 'të mbyllura'}${closedParts.length ? `: ${closedParts.join(', ')}` : ''}`,
    },
    {
      value: c.waiting,
      label: c.waiting === 1 ? 'pret shqyrtimin' : 'presin shqyrtimin',
    },
    {
      value: c.missing,
      label: `${c.missing === 1 ? 'projekt' : 'projekte'} pa raport pune`,
    },
  ];
};

/** When it was decided: "17:40" on the work day, else "24 nën, 08:10". */
const decidedWhen = (row: ArchiveRow) =>
  row.decidedAt
    ? dayOfInstant(row.decidedAt) === row.reportDate
      ? formatTime(row.decidedAt)
      : formatDayTime(row.decidedAt)
    : null;

/**
 * The line under a row's status: who decided and when, the correction or
 * the engineer's note; how long a waiting one has waited.
 */
export const rowAside = (
  row: ArchiveRow,
  deadline: string,
  now: Date = new Date(),
) => {
  if (row.statusLabel === 'per_shqyrtim') {
    return row.late
      ? `dërguar pas afatit ${deadline}`
      : `pret ${formatWaited(row.submittedAt, now)}`;
  }
  if (row.statusLabel === 'zevendesuar') {
    return 'u zëvendësua nga raporti i korrigjuar';
  }
  const parts = [row.decidedBy, decidedWhen(row)];
  if (row.correction) parts.push(row.correction);
  else if (row.reviewNote) {
    parts.push(
      row.statusLabel === 'kthyer' ? row.reviewNote : `«${row.reviewNote}»`,
    );
  }
  return parts.filter(Boolean).join(' · ');
};

const NO_WORK_SHORT = {
  shi: 'shi',
  material: 'mungon materiali',
  ekipi: 'mungon ekipi',
  vendim: 'pritet një vendim',
  tjeter: 'arsye tjetër',
} as const;

/**
 * The line of a project without a work report: "Nuk u punua: mot i keq.
 * Shënuar nga raportuesi në 08:10." / "Faza 7.2 ishte në punë. Asnjë
 * raport deri në afatin 17:00." / today before the deadline: "Ende pa
 * raport; afati 17:00."
 */
export const missingText = (
  m: ArchiveMissing,
  deadline: string,
  date: string,
  today: string,
) => {
  if (m.kind === 'pa_pune' && m.report) {
    const why = m.report.noWorkReason
      ? NO_WORK_SHORT[m.report.noWorkReason]
      : null;
    const when = formatTime(m.report.submittedAt);
    return `Nuk u punua${why ? `: ${why}` : ''}. Shënuar nga raportuesi në ${when}.`;
  }
  const many = m.phases.length > 1;
  const verb =
    date === today ? (many ? 'janë' : 'është') : many ? 'ishin' : 'ishte';
  const phases = m.phases.length
    ? `${many ? 'Fazat' : 'Faza'} ${m.phases.join(', ')} ${verb} në punë. `
    : '';
  return m.beforeDeadline
    ? `${phases}Ende pa raport; afati ${deadline}.`
    : `${phases}Asnjë raport deri në afatin ${deadline}.`;
};
