import { Box, UnstyledButton } from '@mantine/core';
import { useState } from 'react';
import { PersonAvatar } from '@/components/common';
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
 * "Historiku i ndryshimeve": one timeline row per step, newest first —
 * who, when, what (Dërgoi / Ndryshoi / E dërgoi sërish / Pranoi / E ktheu
 * / E rihapi), the note, and for an edit or a resend what changed, before
 * (struck) → after. Long lists fold to the newest 3.
 */
const FieldReportHistory = ({
  history,
  compact = false,
}: FieldReportHistoryProps) => {
  const [all, setAll] = useState(false);
  const newestFirst = [...history].reverse();
  const shown = all ? newestFirst : newestFirst.slice(0, FOLD);

  return (
    <Box className='flex flex-col gap-2'>
      <Box component='ol' className='flex flex-col'>
        {shown.map((h, i) => {
          const word = h.action
            ? ACTION_WORDS[h.action]
            : STATUS_WORDS[h.status];
          const last = i === shown.length - 1;
          return (
            <Box
              component='li'
              key={`${h.at}-${i}`}
              className={`relative flex gap-3 ${last ? '' : 'pb-3'}`}
            >
              {/* The timeline's line, from this avatar down to the next. */}
              {!last && (
                <span
                  aria-hidden
                  className={`absolute bottom-0 w-px bg-line ${
                    compact ? 'left-3 top-7' : 'left-4 top-9'
                  }`}
                />
              )}
              <Box className='shrink-0'>
                <PersonAvatar person={h.by} size={compact ? 24 : 32} />
              </Box>
              <Box
                className={`min-w-0 flex-1 text-secondary ${compact ? 'text-xs' : 'text-sm'}`}
              >
                <p className={compact ? 'leading-6' : 'leading-8'}>
                  <span className='font-semibold text-default'>
                    {h.by?.fullName ?? 'Sistemi'}
                  </span>{' '}
                  · {formatDayLabel(h.at, { time: true })} ·{' '}
                  <span className='font-semibold text-default'>{word}</span>
                  {h.revision && h.revision > 1
                    ? ` (versioni ${h.revision})`
                    : ''}
                </p>
                {h.note && (
                  <p className='whitespace-pre-line break-words text-default'>
                    {h.note}
                  </p>
                )}
                {(h.action === 'EDITED' || h.action === 'RESUBMITTED') &&
                  h.changes &&
                  h.changes.length > 0 && (
                    <Changes changes={h.changes} compact={compact} />
                  )}
              </Box>
            </Box>
          );
        })}
      </Box>
      {!all && newestFirst.length > FOLD && (
        <ShowAll
          count={newestFirst.length}
          onClick={() => setAll(true)}
          compact={compact}
        />
      )}
    </Box>
  );
};

export default FieldReportHistory;
