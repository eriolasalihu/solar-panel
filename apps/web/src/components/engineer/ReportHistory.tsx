import { Box, Text } from '@mantine/core';
import { useProjectReports } from '@/api/queries';
import {
  Card,
  EmptyState,
  ReportPhotos,
  VoicePlayer,
} from '@/components/common';
import { ENGINEER_TEXT, PHASE_LABELS } from '@/config';
import type { IFieldReport } from '@/interfaces';
import { formatDayLabel, formatDuration, pluralize } from '@/utils';

type ReportHistoryProps = {
  projectId: number;
  reports: IFieldReport[];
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
const ReportHistory = ({ projectId, reports }: ReportHistoryProps) => {
  const { data: files = [] } = useProjectReports(projectId);
  const media = new Map(files.map((r) => [r.id, r]));

  if (reports.length === 0) {
    return <EmptyState>{ENGINEER_TEXT.reportsEmpty}</EmptyState>;
  }
  return (
    <Box component='ol' className='flex flex-col gap-2'>
      {reports.map((r) => {
        const own = media.get(r.id);
        return (
          <Card
            component='li'
            key={r.id}
            padding='none'
            className='flex flex-col gap-2 p-4'
          >
            <Text className='text-sm font-medium text-secondary'>
              {formatDayLabel(r.createdAt, { time: true })} ·{' '}
              {PHASE_LABELS[r.phase]}
              {attachments(r) && ` · ${attachments(r)}`}
            </Text>
            {r.note && (
              <Text className='whitespace-pre-line text-base text-default'>
                {r.note}
              </Text>
            )}
            {r.bullets.length > 0 && (
              <Box component='ul' className='list-disc pl-5'>
                {r.bullets.map((b) => (
                  <Text
                    component='li'
                    key={b}
                    className='text-base text-default'
                  >
                    {b}
                  </Text>
                ))}
              </Box>
            )}
            {own && <ReportPhotos photos={own.photos} />}
            {own?.voice && (
              <VoicePlayer file={own.voice} seconds={r.voiceSeconds} />
            )}
          </Card>
        );
      })}
    </Box>
  );
};

export default ReportHistory;
