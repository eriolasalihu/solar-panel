import { Box, Text } from '@mantine/core';
import { IconClipboardText } from '@tabler/icons-react';
import { useProjectReports } from '@/api/queries';
import {
  Card,
  EmptyState,
  ReportPhotos,
  VoicePlayer,
} from '@/components/common';
import { cx } from '@/components/common/cx';
import { ENGINEER_TEXT, PHASE_LABELS } from '@/config';
import type { IFieldReport } from '@/interfaces';
import { formatDayLabel, formatDuration, pluralize } from '@/utils';

type ReportHistoryProps = {
  projectId: number;
  reports: IFieldReport[];
  /**
   * The split view on a computer: one card of 14px rows with small
   * thumbnails instead of a big card per report.
   */
  compact?: boolean;
};

/** "4 foto · zë 0:42", only what the report has. */
const attachments = (r: IFieldReport) =>
  [
    r.photoCount > 0 && pluralize(r.photoCount, 'foto', 'foto'),
    r.voiceSeconds > 0 && `zë ${formatDuration(r.voiceSeconds)}`,
  ]
    .filter(Boolean)
    .join(' · ');

/**
 * The project's field reports, newest first: the note, the photos (tap
 * to enlarge) and the voice message to play. The files' signed links come
 * with the project's reports (the same reports, by id).
 */
const ReportHistory = ({
  projectId,
  reports,
  compact = false,
}: ReportHistoryProps) => {
  const { data: files = [] } = useProjectReports(projectId);
  const media = new Map(files.map((r) => [r.id, r]));

  if (reports.length === 0) {
    return compact ? (
      <EmptyState icon={IconClipboardText} compact>
        {ENGINEER_TEXT.reportsEmpty}
      </EmptyState>
    ) : (
      <EmptyState>{ENGINEER_TEXT.reportsEmpty}</EmptyState>
    );
  }

  const text = compact ? 'text-sm' : 'text-base';
  const items = reports.map((r) => {
    const own = media.get(r.id);
    const body = (
      <>
        <Text
          className={cx(
            'text-secondary',
            compact ? 'text-xs' : 'text-sm font-medium',
          )}
        >
          {formatDayLabel(r.createdAt, { time: true })} ·{' '}
          {PHASE_LABELS[r.phase]}
          {attachments(r) && ` · ${attachments(r)}`}
        </Text>
        {r.note && (
          <Text className={cx('whitespace-pre-line text-default', text)}>
            {r.note}
          </Text>
        )}
        {r.bullets.length > 0 && (
          <Box component='ul' className='list-disc pl-5'>
            {r.bullets.map((b) => (
              <Text component='li' key={b} className={cx('text-default', text)}>
                {b}
              </Text>
            ))}
          </Box>
        )}
        {own && <ReportPhotos photos={own.photos} compact={compact} />}
        {own?.voice &&
          (compact ? (
            // A full-width player is out of scale in a wide panel.
            <Box className='max-w-sm'>
              <VoicePlayer file={own.voice} seconds={r.voiceSeconds} />
            </Box>
          ) : (
            <VoicePlayer file={own.voice} seconds={r.voiceSeconds} />
          ))}
      </>
    );
    return compact ? (
      <Box
        component='li'
        key={r.id}
        className='flex flex-col gap-1.5 px-4 py-3'
      >
        {body}
      </Box>
    ) : (
      <Card
        component='li'
        key={r.id}
        padding='none'
        className='flex flex-col gap-2 p-4'
      >
        {body}
      </Card>
    );
  });

  return compact ? (
    <Card
      component='ol'
      padding='none'
      className='divide-y divide-line overflow-hidden'
    >
      {items}
    </Card>
  ) : (
    <Box component='ol' className='flex flex-col gap-2'>
      {items}
    </Box>
  );
};

export default ReportHistory;
