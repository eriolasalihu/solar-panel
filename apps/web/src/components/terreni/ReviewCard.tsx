import { Box, Text, UnstyledButton } from '@mantine/core';
import {
  IconAlertTriangle,
  IconClock,
  IconPackage,
  IconPhoto,
  type Icon,
} from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Card, PersonAvatar, StatusPill, TagPill } from '@/components/common';
import { PhaseSketch } from '@/components/field';
import {
  FIELD_PHASE_SHORT,
  FIELD_TEXT,
  TONE_SURFACE_CLASSES,
  TONE_TEXT_CLASSES,
  type Tone,
} from '@/config';
import { UserKind, type FieldReport } from '@/interfaces';
import {
  apiFileUrl,
  fieldAuthorText,
  fieldZoneText,
  pluralize,
  timeAgo,
} from '@/utils';
import ReviewActions from './ReviewActions';

type ReviewCardProps = {
  report: FieldReport;
  onOpen: (report: FieldReport) => void;
};

/** A light tinted row: the problem itself, or the material asked. */
const ReportNote = ({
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
    className={`flex gap-2.5 rounded-xl px-3 py-2.5 ${TONE_SURFACE_CLASSES[tone]}`}
  >
    <span
      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface ${TONE_TEXT_CLASSES[tone]}`}
    >
      <NoteIcon size={14} aria-hidden />
    </span>
    <Text className='line-clamp-3 min-w-0 whitespace-pre-line text-sm leading-snug text-default'>
      <span className={`font-semibold ${TONE_TEXT_CLASSES[tone]}`}>
        {title}:{' '}
      </span>
      {children}
    </Text>
  </Box>
);

/**
 * A report waiting for Rroni: the project and where with a status pill,
 * who sent it and when, what was done, the problem and the material in
 * light rows, the photos as a strip that scrolls sideways (short, however
 * many); a tap opens the whole report, the two buttons answer right here.
 */
const ReviewCard = ({ report, onOpen }: ReviewCardProps) => {
  const zone = fieldZoneText(report.zone);
  const photos = [...report.photos, ...report.problemPhotos];
  const author =
    report.submittedBy.kind === UserKind.STAFF
      ? FIELD_TEXT.reportedByStaff(report.submittedBy.fullName)
      : fieldAuthorText(report);
  const hasProblem =
    Boolean(report.problems) || report.problemPhotos.length > 0;
  const lines = report.needLines.length;

  return (
    <Card component='article' padding='none' className='overflow-hidden'>
      <UnstyledButton
        onClick={() => onOpen(report)}
        aria-label={`Hap raportin: ${report.project.title}, ${FIELD_PHASE_SHORT[report.phase]}`}
        className='flex w-full flex-col gap-3 p-4 text-left transition-colors hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary'
      >
        {/* Project and where first, then who and when: the order he asks. */}
        <Box className='flex items-start gap-3'>
          <PhaseSketch phase={report.phase} size='icon' />
          <Box className='min-w-0 flex-1'>
            <Text className='text-base font-bold leading-snug text-default'>
              {report.project.title}
            </Text>
            <Text className='text-sm text-secondary'>
              {FIELD_PHASE_SHORT[report.phase]}
              {zone ? ` · ${zone}` : ''}
            </Text>
          </Box>
          <StatusPill
            size='sm'
            look={
              hasProblem
                ? { label: 'Problem', tone: 'danger', icon: IconAlertTriangle }
                : { label: 'Pret', tone: 'warning', icon: IconClock }
            }
          />
        </Box>

        <Box className='-mt-1 flex items-center gap-2'>
          <PersonAvatar person={report.submittedBy} size={22} />
          <Text className='min-w-0 truncate text-xs text-secondary'>
            {author} · {timeAgo(report.createdAt)}
          </Text>
          {report.revision > 1 && (
            <TagPill label={`Rregulluar (${report.revision})`} tone='neutral' />
          )}
        </Box>

        <Text className='line-clamp-3 whitespace-pre-line text-[15px] leading-snug text-default'>
          {report.workDone}
        </Text>

        {hasProblem && (
          <ReportNote tone='danger' icon={IconAlertTriangle} title='Problem'>
            {report.problems ||
              pluralize(
                report.problemPhotos.length,
                'foto e problemit',
                'foto të problemit',
              )}
          </ReportNote>
        )}

        {(report.needs || lines > 0) && (
          <ReportNote tone='info' icon={IconPackage} title='Kërkon material'>
            {report.needs || pluralize(lines, 'artikull', 'artikuj')}
          </ReportNote>
        )}

        {photos.length > 0 && (
          <Box>
            <Text className='mb-1.5 flex items-center gap-1 text-xs font-medium text-secondary'>
              <IconPhoto size={14} aria-hidden />
              {pluralize(photos.length, 'foto', 'foto')}
            </Text>
            {/* One short strip, scrolled sideways: the card stays the same
                height with 2 photos or 20. */}
            <Box className='-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'>
              {photos.map((photo) => (
                <img
                  key={photo.id}
                  src={apiFileUrl(photo.url)}
                  alt=''
                  loading='lazy'
                  className='h-20 w-20 shrink-0 snap-start rounded-xl bg-surface-muted object-cover ring-1 ring-line'
                />
              ))}
            </Box>
          </Box>
        )}
      </UnstyledButton>
      <Box className='border-t border-line px-4 pb-4 pt-3'>
        <ReviewActions report={report} />
      </Box>
    </Card>
  );
};

export default ReviewCard;
