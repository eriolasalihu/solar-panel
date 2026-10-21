import { Box, UnstyledButton } from '@mantine/core';
import { useState } from 'react';
import { HistoryTimeline, PersonAvatar } from '@/components/common';
import {
  FieldReportStatus,
  type FieldReportChange,
  type FieldReportHistoryEntry,
} from '@/interfaces';
import { formatDayLabel } from '@/utils';

type HistoryAction = NonNullable<FieldReportHistoryEntry['action']>;

/** What happened, as a verb after the person's name. */
const ACTION_WORDS: Record<HistoryAction, string> = {
  SUBMITTED: 'Dërgoi',
  EDITED: 'Ndryshoi',
  RESUBMITTED: 'E dërgoi sërish',
  APPROVED: 'Pranoi',
  RETURNED: 'E ktheu',
  REOPENED: 'E rihapi',
};

/** Older entries carry only the status. */
const STATUS_WORDS: Record<FieldReportStatus, string> = {
  [FieldReportStatus.SUBMITTED]: 'Dërgoi',
  [FieldReportStatus.APPROVED]: 'Pranoi',
  [FieldReportStatus.RETURNED]: 'E ktheu',
};

/** How many entries / changes show before "Shfaq të gjitha". */
const FOLD = 3;

const ShowAll = ({
  count,
  onClick,
  compact,
}: {
  count: number;
  onClick: () => void;
  compact: boolean;
}) => (
  <UnstyledButton
    onClick={onClick}
    className={`self-start rounded-md font-semibold text-primary-fg hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
      compact ? 'text-xs' : 'min-h-11 text-sm'
    }`}
  >
    Shfaq të gjitha ({count})
  </UnstyledButton>
);

/** «Puna e kryer: "86 shtylla" → "90 shtylla"»; null shows as "—". */
const ChangeLine = ({ change }: { change: FieldReportChange }) => (
  <li className='break-words'>
    <span className='font-semibold text-default'>{change.label}:</span>{' '}
    <span className='text-tertiary line-through'>
      {change.from === null ? '—' : `«${change.from}»`}
    </span>{' '}
    <span aria-label='u bë'>→</span>{' '}
    <span className='text-default'>
      {change.to === null ? '—' : `«${change.to}»`}
    </span>
  </li>
);

const Changes = ({
  changes,
  compact,
}: {
  changes: FieldReportChange[];
  compact: boolean;
}) => {
  const [all, setAll] = useState(false);
  const shown = all ? changes : changes.slice(0, FOLD);
  return (
    <Box className='mt-1 flex flex-col gap-1'>
      <Box component='ul' className='flex flex-col gap-0.5'>
        {shown.map((c, i) => (
          <ChangeLine key={`${c.field}-${i}`} change={c} />
        ))}
      </Box>
      {!all && changes.length > FOLD && (
        <ShowAll
          count={changes.length}
          onClick={() => setAll(true)}
          compact={compact}
        />
      )}
    </Box>
  );
};

type FieldReportHistoryProps = {
  history: FieldReportHistoryEntry[];
  /** Admin size (the desktop review detail): smaller type, tighter rows. */
  compact?: boolean;
};

/**
 * "Historiku i ndryshimeve" on the shared history timeline: one step per
 * row, newest first — the person's avatar on the line, what they did
 * (Dërgoi / Ndryshoi / E dërgoi sërish / Pranoi / E ktheu / E rihapi),
 * when, the note, and for an edit or a resend what changed, before
 * (struck) → after. Long lists fold to the newest 3.
 */
const FieldReportHistory = ({
  history,
  compact = false,
}: FieldReportHistoryProps) => (
  <HistoryTimeline
    byMonth={false}
    compact={compact}
    fold={FOLD}
    items={[...history].reverse().map((h, i) => {
      const word = h.action ? ACTION_WORDS[h.action] : STATUS_WORDS[h.status];
      const changed =
        (h.action === 'EDITED' || h.action === 'RESUBMITTED') &&
        h.changes &&
        h.changes.length > 0;
      return {
        key: `${h.at}-${i}`,
        date: h.at,
        media: <PersonAvatar person={h.by} size={compact ? 32 : 40} />,
        title: `${word}${h.revision && h.revision > 1 ? ` (versioni ${h.revision})` : ''}`,
        subtitle: h.by?.fullName ?? 'Sistemi',
        dateLabel: formatDayLabel(h.at, { time: true }),
        extra:
          h.note || changed ? (
            <Box className='text-xs text-secondary'>
              {h.note && (
                <p className='whitespace-pre-line break-words text-default'>
                  {h.note}
                </p>
              )}
              {changed && <Changes changes={h.changes!} compact={compact} />}
            </Box>
          ) : undefined,
      };
    })}
  />
);

export default FieldReportHistory;
