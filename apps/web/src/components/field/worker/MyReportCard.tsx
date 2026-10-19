import { Button, Image, Text } from '@mantine/core';
import { IconArrowBackUp } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { Callout, Card, StatusPill } from '@/components/common';
import {
  FIELD_PHASE_SHORT,
  FIELD_TEXT,
  FIELD_WORKER_REPORT_LOOKS,
  fieldPhaseNumber,
} from '@/config';
import { FieldReportStatus, type FieldReport } from '@/interfaces';
import { terrenReportPath } from '@/routes/paths';
import {
  apiFileUrl,
  fieldReopenedBy,
  fieldZoneText,
  formatDayLabel,
} from '@/utils';
import PhaseSketch from '../PhaseSketch';

/**
 * One of the worker's reports: phase, day, what was done, its status
 * (changes live when Rroni reviews it) and Rroni's note. A returned
 * report has the big "Rregullo dhe dërgo përsëri" button.
 */
const MyReportCard = ({ report }: { report: FieldReport }) => {
  const returned = report.status === FieldReportStatus.RETURNED;
  const reopenedBy = returned ? fieldReopenedBy(report) : null;
  const zone = fieldZoneText(report.zone);
  const photos = [...report.photos, ...report.problemPhotos];

  return (
    <Card
      component='article'
      padding='none'
      tone={returned ? 'danger' : undefined}
      className='flex flex-col gap-3 p-4'
    >
      <div className='flex items-start gap-3'>
        <PhaseSketch phase={report.phase} size='icon' className='mt-0.5 w-14' />
        <div className='min-w-0 flex-1'>
          <Text className='text-lg font-bold leading-snug text-default'>
            {fieldPhaseNumber(report.phase)}. {FIELD_PHASE_SHORT[report.phase]}{' '}
            ·{' '}
            <span className='first-letter:uppercase'>
              {formatDayLabel(report.date)}
            </span>
          </Text>
          <Text className='text-base text-secondary'>
            {report.project.title}
            {zone ? ` · ${zone}` : ''}
          </Text>
        </div>
      </div>

      <div>
        <StatusPill look={FIELD_WORKER_REPORT_LOOKS[report.status]} />
      </div>

      {report.workDone && (
        <Text className='text-base text-default'>{report.workDone}</Text>
      )}

      {photos.length > 0 && (
        <ul className='flex gap-2' aria-label={`${photos.length} foto`}>
          {photos.slice(0, 4).map((photo) => (
            <li key={photo.id} className='h-16 w-16 shrink-0'>
              <Image
                src={apiFileUrl(photo.url)}
                alt=''
                radius='md'
                className='h-16 w-16 object-cover'
              />
            </li>
          ))}
          {photos.length > 4 && (
            <li className='flex h-16 w-16 items-center justify-center rounded-md bg-surface-muted text-base font-bold text-secondary'>
              +{photos.length - 4}
            </li>
          )}
        </ul>
      )}

      {report.reviewNote && (
        <Callout
          tone={returned ? 'danger' : 'info'}
          title={
            reopenedBy
              ? `U rihap nga ${reopenedBy}:`
              : returned
                ? 'Inxhinieri shkruan:'
                : 'Shënimi i inxhinierit:'
          }
        >
          <span className='text-base'>{report.reviewNote}</span>
        </Callout>
      )}

      {returned && (
        <Button
          component={Link}
          to={terrenReportPath(report.project.id, report.id)}
          size='xl'
          h={64}
          color='danger'
          leftSection={<IconArrowBackUp size={28} aria-hidden />}
          className='text-lg'
        >
          {FIELD_TEXT.fixAndResend}
        </Button>
      )}
    </Card>
  );
};

export default MyReportCard;
