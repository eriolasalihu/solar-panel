import { Link } from 'react-router-dom';
import { cx, FilterPills } from '@/components/common';
import { formatWaited } from '@/features/terreni/format';
import type {
  QueueGroup,
  QueueTone,
  ReviewQueueItem,
} from '@/features/terreni/shared';
import { terreniReviewPath } from '../../routes';
import { Chip, TCard, type ChipTone } from '../ui';
import {
  groupOf,
  QUEUE_FILTER_LABEL,
  QUEUE_GROUPS,
  QUEUE_HEADING,
  queueSummary,
  sentLabel,
  type QueueFilter,
} from './queueText';

const REASON_TONE: Record<QueueTone, ChipTone> = {
  bad: 'danger',
  warn: 'warning',
  good: 'success',
  none: 'soft',
};

const QueueRow = ({
  item,
  today,
  selected,
  now,
}: {
  item: ReviewQueueItem;
  today: string;
  selected: boolean;
  now: Date;
}) => {
  const { report } = item;
  return (
    <li>
      <Link
        to={terreniReviewPath(report.id)}
        aria-current={selected ? 'true' : undefined}
        className={cx(
          'block rounded-[14px] px-3 py-3 transition-colors hover:bg-surface-hover',
          selected && 'bg-surface-muted ring-2 ring-inset ring-navy-fg',
        )}
      >
        <span className='flex items-baseline justify-between gap-3'>
          <b className='min-w-0 truncate text-[15px] text-default'>
            {report.projectTitle}
          </b>
          <span className='shrink-0 text-xs tabular-nums text-secondary'>
            {sentLabel(today, report.submittedAt)}
          </span>
        </span>
        <span className='mt-1.5 block'>
          <Chip tone='primary'>
            {report.phase.nr} {report.phase.shortTitle}
          </Chip>
        </span>
        <span className='mt-1.5 block text-[13px] tabular-nums text-secondary'>
          {queueSummary(item)}
        </span>
        <span className='mt-2 flex items-center justify-between gap-3'>
          {item.reason ? (
            <Chip tone={REASON_TONE[item.reasonTone ?? 'none']}>
              {item.reason}
            </Chip>
          ) : (
            <span />
          )}
          <span className='shrink-0 text-xs text-secondary'>
            pret {formatWaited(report.submittedAt, now)}
          </span>
        </span>
      </Link>
    </li>
  );
};

/**
 * "Radha e shqyrtimit" (SPEC §6.1, canvas p. 1): the waiting reports under
 * three headings — a problem that stops work, something to look at,
 * ready — with filter pills; the open report is marked.
 */
const ReviewQueueList = ({
  items,
  today,
  selectedId,
  filter,
  onFilter,
  now = new Date(),
}: {
  /** In queue order (the server's). */
  items: ReviewQueueItem[];
  today: string;
  selectedId: string | null;
  filter: QueueFilter;
  onFilter: (next: QueueFilter) => void;
  now?: Date;
}) => {
  const count = (g: QueueGroup) => items.filter((i) => groupOf(i) === g).length;
  const groups = QUEUE_GROUPS.filter(
    (g) => (filter === 'te-gjitha' || filter === g) && count(g) > 0,
  );
  return (
    <TCard as='section' aria-label='Radha e shqyrtimit' className='px-4 py-4'>
      <h2 className='text-lg font-extrabold text-default'>
        Radha e shqyrtimit
      </h2>
      <p className='mt-1 text-[13px] text-secondary'>
        {
          "Problemet dalin të parat, pastaj raportet me diçka për t'u parë, pastaj më të vjetrat."
        }
      </p>
      <div className='mt-3'>
        <FilterPills
          wrap
          value={filter}
          onChange={onFilter}
          options={[
            { value: 'te-gjitha', label: 'Të gjitha', count: items.length },
            ...QUEUE_GROUPS.map((g) => ({
              value: g,
              label: QUEUE_FILTER_LABEL[g],
              count: count(g),
            })),
          ]}
        />
      </div>
      {groups.length === 0 ? (
        <p className='mt-4 text-sm text-secondary'>
          {items.length
            ? 'Asnjë raport nën këtë filtër.'
            : 'Asnjë raport për shqyrtim.'}
        </p>
      ) : (
        groups.map((g) => (
          <div key={g} className='mt-4'>
            <h3 className='px-3 text-xs font-bold uppercase tracking-wide text-secondary'>
              {QUEUE_HEADING[g]} · {count(g)}
            </h3>
            <ul className='mt-1 flex flex-col gap-1'>
              {items
                .filter((i) => groupOf(i) === g)
                .map((item) => (
                  <QueueRow
                    key={item.report.id}
                    item={item}
                    today={today}
                    selected={item.report.id === selectedId}
                    now={now}
                  />
                ))}
            </ul>
          </div>
        ))
      )}
    </TCard>
  );
};

export default ReviewQueueList;
