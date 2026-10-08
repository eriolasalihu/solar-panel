import { Box, Text, UnstyledButton } from '@mantine/core';
import { IconAlertTriangle, IconPackage } from '@tabler/icons-react';
import { Card, TagPill } from '@/components/common';
import { PhaseSketch } from '@/components/field';
import { FIELD_PHASE_SHORT, FIELD_TEXT } from '@/config';
import { UserKind, type FieldReport } from '@/interfaces';
import { apiFileUrl, fieldAuthorText, fieldZoneText, timeAgo } from '@/utils';
import ReviewActions from './ReviewActions';

type ReviewCardProps = {
  report: FieldReport;
  onOpen: (report: FieldReport) => void;
};

const SHOWN_PHOTOS = 4;

/**
 * A report waiting for Rroni: phase sketch, project, what was done, the
 * first photos and flags; a tap on it opens the whole report, the two
 * buttons answer right here.
 */
const ReviewCard = ({ report, onOpen }: ReviewCardProps) => {
  const zone = fieldZoneText(report.zone);
  const photos = [...report.photos, ...report.problemPhotos];
  const more = photos.length - SHOWN_PHOTOS;

  return (
    <Card
      component='article'
      padding='none'
      tone='warning'
      className='overflow-hidden'
    >
      <UnstyledButton
        onClick={() => onOpen(report)}
        aria-label={`Hap raportin: ${report.project.title}, ${FIELD_PHASE_SHORT[report.phase]}`}
        className='flex w-full flex-col gap-3 p-4 text-left transition-colors hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary'
      >
        <Box className='flex items-start gap-3'>
          <PhaseSketch phase={report.phase} size='icon' />
          <Box className='min-w-0 flex-1'>
            <Text className='text-lg font-bold leading-snug text-default'>
              {report.project.title}
            </Text>
            <Text className='text-base text-secondary'>
              {FIELD_PHASE_SHORT[report.phase]}
              {zone ? ` · ${zone}` : ''}
            </Text>
          </Box>
          <Text className='shrink-0 text-sm text-secondary'>
            {timeAgo(report.createdAt)}
          </Text>
        </Box>

        <Text className='line-clamp-3 whitespace-pre-line text-base font-semibold text-default'>
          {report.workDone}
        </Text>

        {photos.length > 0 && (
          <Box className='grid grid-cols-4 gap-2'>
            {photos.slice(0, SHOWN_PHOTOS).map((photo, i) => (
              <Box
                key={photo.id}
                className='relative overflow-hidden rounded-lg'
              >
                <img
                  src={apiFileUrl(photo.url)}
                  alt=''
                  loading='lazy'
                  className='aspect-square w-full bg-surface-muted object-cover'
                />
                {i === SHOWN_PHOTOS - 1 && more > 0 && (
                  <span className='keep-colors absolute inset-0 flex items-center justify-center bg-navy/70 text-lg font-bold text-on-navy'>
                    +{more}
                  </span>
                )}
              </Box>
            ))}
          </Box>
        )}

        <Box className='flex flex-wrap items-center gap-1.5'>
          {report.problems && (
            <TagPill
              label='Ka probleme'
              tone='warning'
              icon={IconAlertTriangle}
            />
          )}
          {report.needLines.length > 0 && (
            <TagPill label='Kërkon material' tone='info' icon={IconPackage} />
          )}
          {report.revision > 1 && (
            <TagPill label={`Rregulluar (${report.revision})`} tone='neutral' />
          )}
          <Text className='text-sm text-secondary'>
            {report.submittedBy.kind === UserKind.STAFF
              ? FIELD_TEXT.reportedByStaff(report.submittedBy.fullName)
              : fieldAuthorText(report)}
          </Text>
        </Box>
      </UnstyledButton>
      <Box className='border-t border-line px-4 pb-4 pt-3'>
        <ReviewActions report={report} />
      </Box>
    </Card>
  );
};

export default ReviewCard;
