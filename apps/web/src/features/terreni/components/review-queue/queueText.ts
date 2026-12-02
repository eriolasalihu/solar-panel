import { dayOfInstant, formatDay, formatTime } from '@/features/terreni/format';
import type { QueueGroup, ReviewQueueItem } from '@/features/terreni/shared';

/** The three headings of the queue, in order (SPEC §5.3, canvas p. 1). */
export const QUEUE_HEADING: Record<QueueGroup, string> = {
  ndalon: 'Ndalon punën',
  shiko: "Për t'u parë",
  gati: 'Gati për miratim',
};

export const QUEUE_FILTER_LABEL: Record<QueueGroup, string> = {
  ndalon: 'Ndalon punën',
  shiko: "Për t'u parë",
  gati: 'Gati',
};

export const QUEUE_GROUPS: QueueGroup[] = ['ndalon', 'shiko', 'gati'];

export type QueueFilter = 'te-gjitha' | QueueGroup;

/** An item without a group (flag off): the rest. */
export const groupOf = (item: ReviewQueueItem): QueueGroup =>
  item.group ?? 'gati';

/** "+3 AC · +3 DC inverterë · 4 foto"; a day without work says so. */
export const queueSummary = (item: ReviewQueueItem) => {
  const { report } = item;
  if (report.isNoWork) return 'Ditë pa punë';
  const parts = [...item.lineLabels];
  parts.push(`${report.photosUploaded} foto`);
  return parts.join(' · ');
};

/** When it was sent: "sot 15:10", "dje 17:48", "22 nën 09:30". */
export const sentLabel = (today: string, submittedAt: string) => {
  const day = dayOfInstant(submittedAt);
  const time = formatTime(submittedAt);
  if (day === today) return `sot ${time}`;
  const [y, m, d] = today.split('-').map(Number);
  const yesterday = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) - 1))
    .toISOString()
    .slice(0, 10);
  if (day === yesterday) return `dje ${time}`;
  return `${formatDay(day)} ${time}`;
};

/** "5 raporte presin shqyrtimin tënd, 1 me problem që ndalon punën". */
export const queueLine = (items: ReviewQueueItem[]) => {
  const n = items.length;
  if (!n) return 'Asnjë raport nuk pret shqyrtimin tënd';
  const head =
    n === 1
      ? '1 raport pret shqyrtimin tënd'
      : `${n} raporte presin shqyrtimin tënd`;
  const stops = items.filter((i) => i.group === 'ndalon').length;
  return stops ? `${head}, ${stops} me problem që ndalon punën` : head;
};

/** The report after the decided one, in the order shown (else the one before). */
export const nextAfter = (
  order: ReviewQueueItem[],
  reportId: string,
): ReviewQueueItem | null => {
  const i = order.findIndex((x) => x.report.id === reportId);
  if (i < 0) return order[0] ?? null;
  return order[i + 1] ?? order[i - 1] ?? null;
};
