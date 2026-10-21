import { Box, Button, Text } from '@mantine/core';
import {
  IconAlertTriangle,
  IconFileText,
  IconPackage,
  type Icon,
} from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { useFieldReportById } from '@/api/queries';
import {
  DetailPanel,
  ReportPhotos,
  SectionLabel,
  StatusPill,
} from '@/components/common';
import {
  FIELD_PHASE_SHORT,
  FIELD_REPORT_STATUS_LOOKS,
  TONE_SURFACE_CLASSES,
  TONE_TEXT_CLASSES,
  type Tone,
} from '@/config';
import { FieldReportStatus, type FieldReport } from '@/interfaces';
import { engineerFieldProjectPath } from '@/routes/paths';
import { fieldZoneText, formatNumber, timeAgo } from '@/utils';
import FieldReportHistory from './FieldReportHistory';
import FieldReportPills from './FieldReportPills';
import FieldReportThumb from './FieldReportThumb';
import ReopenReportButton from './ReopenReportButton';
import ReviewActions from './ReviewActions';
import { reportAuthor, reportHasNeeds, reportHasProblem } from './hubText';

/** A tinted note at the admin's size: the problem, or the material asked. */
const Note = ({
  tone,
  icon: NoteIcon,
  title,
  children,
}: {
  tone: Tone;
  icon: Icon;
  title: string;
  children: ReactNode;
}) => (
  <Box
    className={`flex gap-2.5 rounded-lg p-3 ring-1 ${TONE_SURFACE_CLASSES[tone]}`}
  >
    <NoteIcon
      size={18}
      aria-hidden
      className={`mt-0.5 shrink-0 ${TONE_TEXT_CLASSES[tone]}`}
    />
    <Box className='min-w-0 flex-1 text-sm text-default'>
      <Text className='text-sm font-semibold text-default'>{title}</Text>
      {children}
    </Box>
  </Box>
);

type FieldReviewDetailProps = {
  /** The row from the list: shown at once, then the report's own fetch. */
  report: FieldReport;
  onClose: () => void;
  /** After "Prano" or "Kthe me shënim": the page opens the next one. */
  onReviewed: () => void;
  /** Opens the whole report (ReportDrawer). */
  onOpenFull: (report: FieldReport) => void;
};

/**
 * The right side of "Për shqyrtim" on a computer: who sent what and when,
 * the work done, the problem and the material asked as small callouts,
 * the photos as a grid of thumbnails (a click opens the viewer) and the
 * two answers at the bottom. "Raporti i plotë" opens every field of it.
 */
const FieldReviewDetail = ({
  report: row,
  onClose,
  onReviewed,
  onOpenFull,
}: FieldReviewDetailProps) => {
  const { data } = useFieldReportById(row.id);
  const report = data?.id === row.id ? data : row;
  const zone = fieldZoneText(report.zone);
  const photos = report.photos.map((p) => ({ id: p.id, url: p.url }));
  const problemPhotos = report.problemPhotos.map((p) => ({
    id: p.id,
    url: p.url,
  }));
  const hasProblem = reportHasProblem(report);
  const hasNeeds = reportHasNeeds(report);

  return (
    <DetailPanel
      media={<FieldReportThumb report={report} size='lg' />}
      title={report.project.title}
      titleTo={engineerFieldProjectPath(report.project.id)}
      meta={
        <>
          <span>
            {FIELD_PHASE_SHORT[report.phase]}
            {zone ? ` · ${zone}` : ''}
          </span>
          <span>
            {reportAuthor(report)} · {timeAgo(report.createdAt)}
          </span>
          <FieldReportPills report={report} />
        </>
      }
      actions={
        <Button
          size='xs'
          variant='default'
          leftSection={<IconFileText size={14} aria-hidden />}
          onClick={() => onOpenFull(report)}
        >
          Raporti i plotë
        </Button>
      }
      onClose={onClose}
    >
      <Box className='flex min-h-full flex-col'>
        <Box className='flex flex-1 flex-col gap-4 p-4'>
          <Box>
            <SectionLabel>Çka u krye</SectionLabel>
            <Text className='whitespace-pre-line break-words text-sm text-default'>
              {report.workDone}
            </Text>
          </Box>

          {(hasProblem || hasNeeds) && (
            <Box className='grid gap-3 xl:grid-cols-2'>
              {hasProblem && (
                <Note tone='danger' icon={IconAlertTriangle} title='Problem'>
                  {report.problems && (
                    <Text className='whitespace-pre-line break-words text-sm'>
                      {report.problems}
                    </Text>
                  )}
                  {problemPhotos.length > 0 && (
                    <Box className='mt-2'>
                      <ReportPhotos photos={problemPhotos} compact />
                    </Box>
                  )}
                </Note>
              )}
              {hasNeeds && (
                <Note tone='info' icon={IconPackage} title='Kërkon material'>
                  {report.needs && (
                    <Text className='whitespace-pre-line break-words text-sm'>
                      {report.needs}
                    </Text>
                  )}
                  {report.needLines.length > 0 && (
                    <Box component='ul' className='mt-1 flex flex-col gap-0.5'>
                      {report.needLines.map((line) => (
                        <Text
                          component='li'
                          key={line.product.id}
                          className='text-sm'
                        >
                          <span className='font-semibold tabular-nums'>
                            {formatNumber(line.quantity)} {line.product.unit}
                          </span>{' '}
                          {line.product.name}
                        </Text>
                      ))}
                    </Box>
                  )}
                </Note>
              )}
            </Box>
          )}

          {photos.length > 0 && (
            <Box>
              <SectionLabel>Foto ({photos.length})</SectionLabel>
              <ReportPhotos photos={photos} compact />
            </Box>
          )}

          {report.planTomorrow && (
            <Box>
              <SectionLabel>Plani për nesër</SectionLabel>
              <Text className='whitespace-pre-line break-words text-sm text-default'>
                {report.planTomorrow}
              </Text>
            </Box>
          )}

          {/* A resent report: what changed since Rroni last saw it. */}
          {report.history.length > 0 && (
            <Box>
              <SectionLabel>Historiku i ndryshimeve</SectionLabel>
              <FieldReportHistory history={report.history} compact />
            </Box>
          )}
        </Box>

        <Box className='sticky bottom-0 z-10 border-t border-line bg-surface px-4 py-3'>
          {report.status === FieldReportStatus.SUBMITTED ? (
            <ReviewActions report={report} onDone={onReviewed} inline />
          ) : (
            // Answered elsewhere (the full report's drawer): say so, go on.
            <Box className='flex flex-wrap items-center gap-3'>
              <StatusPill
                look={FIELD_REPORT_STATUS_LOOKS[report.status]}
                size='sm'
              />
              <Button size='sm' variant='default' onClick={onReviewed}>
                Raporti tjetër
              </Button>
              <ReopenReportButton report={report} compact />
            </Box>
          )}
        </Box>
      </Box>
    </DetailPanel>
  );
};

export default FieldReviewDetail;
