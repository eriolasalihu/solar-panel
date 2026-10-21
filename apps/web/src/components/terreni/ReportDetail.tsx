import { Anchor, Box, Text } from '@mantine/core';
import { IconFile, IconMicrophone } from '@tabler/icons-react';
import { useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Callout,
  DetailRows,
  ReportPhotos,
  SectionLabel,
  StatusPill,
  TagPill,
} from '@/components/common';
import { PhaseSketch } from '@/components/field';
import {
  FIELD_REPORT_STATUS_LOOKS,
  FIELD_TEXT,
  fieldPhaseName,
  STOCK_REQUEST_STATUS_LOOKS,
} from '@/config';
import { useFieldTemplate } from '@/hooks';
import {
  FieldReportStatus,
  ReportFieldType,
  UserKind,
  type FieldReport,
} from '@/interfaces';
import { engineerFieldProjectPath } from '@/routes/paths';
import {
  apiFileUrl,
  fieldAuthorText,
  fieldReopenedBy,
  fieldValueText,
  fieldZoneText,
  formatDayLabel,
  formatDuration,
  formatNumber,
  formatQuantity,
} from '@/utils';
import FieldReportHistory from './FieldReportHistory';
import ReopenReportButton from './ReopenReportButton';
import ReviewActions from './ReviewActions';

const Section = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => {
  const id = useId();
  return (
    <Box component='section' aria-labelledby={id}>
      <SectionLabel className='mb-2'>
        <span id={id}>{title}</span>
      </SectionLabel>
      {children}
    </Box>
  );
};

const Paragraph = ({ children }: { children: ReactNode }) => (
  <Text className='whitespace-pre-line break-words text-base text-default'>
    {children}
  </Text>
);

type ReportDetailProps = {
  report: FieldReport;
  /** The phase's target, for "86 (nga 640)". */
  total?: number | null;
  /** After an approval, a return or a reopen. */
  onReviewed?: () => void;
  /** Hide the link to the project (already on it). */
  inProject?: boolean;
};

/**
 * A daily report in full, each fact said once: the phase with the zone
 * and who reported under it (the day is in the drawer's title), what was
 * done, the photos, the phase's own numbers, problems, needs, tomorrow's
 * plan, the voice message and files, the reviewer's note and the history;
 * "Prano" / "Kthe me shënim" while it waits.
 */
const ReportDetail = ({
  report,
  total,
  onReviewed,
  inProject = false,
}: ReportDetailProps) => {
  const template = useFieldTemplate().phase(report.phase);
  const fields = template?.reportFields ?? [];
  const labelOf = new Map(fields.map((f) => [f.key, f.label]));

  const valueRows = fields
    // The zone is said once, under the title; photos and files below.
    .filter(
      (f) =>
        f.type !== ReportFieldType.PHOTO &&
        f.type !== ReportFieldType.FILE &&
        f.type !== ReportFieldType.ZONE,
    )
    .map((f) => ({
      label: f.label,
      value: fieldValueText(f, report.values[f.key], total),
    }))
    .filter((r): r is { label: string; value: string } => r.value !== null);

  const photos = report.photos.map((p) => ({
    id: p.id,
    url: p.url,
    name: p.fieldKey ? labelOf.get(p.fieldKey) : undefined,
  }));
  const zone = fieldZoneText(report.zone);
  const staff = report.submittedBy.kind === UserKind.STAFF;
  const reopenedBy = fieldReopenedBy(report);

  const facts = [
    ...(inProject
      ? []
      : [
          {
            label: 'Projekti',
            value: (
              <Anchor
                component={Link}
                to={engineerFieldProjectPath(report.project.id)}
                inherit
              >
                {report.project.title}
              </Anchor>
            ),
          },
        ]),
    {
      label: 'Dërguar',
      value: formatDayLabel(report.createdAt, { time: true }),
    },
    ...(report.revision > 1
      ? [{ label: 'Versioni', value: String(report.revision) }]
      : []),
  ];

  return (
    <Box className='flex flex-col gap-6'>
      <Box className='flex items-center gap-3'>
        <PhaseSketch phase={report.phase} size='sm' />
        <Box className='min-w-0'>
          <Text className='text-base font-semibold leading-snug text-default'>
            {fieldPhaseName(report.phase)}
          </Text>
          <Text className='text-sm text-secondary'>
            {[zone, fieldAuthorText(report)].filter(Boolean).join(' · ')}
          </Text>
          <Box className='mt-1 flex flex-wrap gap-1.5'>
            <StatusPill
              look={FIELD_REPORT_STATUS_LOOKS[report.status]}
              size='sm'
            />
            {staff && (
              <TagPill
                label={FIELD_TEXT.reportedByStaff(report.submittedBy.fullName)}
                tone='primary'
              />
            )}
          </Box>
        </Box>
      </Box>

      {report.status === FieldReportStatus.RETURNED && report.reviewNote && (
        <Callout
          tone='danger'
          title={
            reopenedBy ? `U rihap nga ${reopenedBy}` : 'Shënimi i inxhinierit'
          }
        >
          {report.reviewNote}
        </Callout>
      )}

      <Section title='Çka u krye sot'>
        <Text className='whitespace-pre-line break-words text-lg font-semibold text-default'>
          {report.workDone}
        </Text>
      </Section>

      {photos.length > 0 && (
        <Section title={`Foto (${photos.length})`}>
          <ReportPhotos photos={photos} />
        </Section>
      )}

      {valueRows.length > 0 && (
        <DetailRows title='Të dhënat e fazës' rows={valueRows} />
      )}

      {(report.problems || report.problemPhotos.length > 0) && (
        <Section title='Probleme'>
          <Box className='flex flex-col gap-3 rounded-xl bg-warning-soft p-3 ring-1 ring-warning-line'>
            {report.problems && <Paragraph>{report.problems}</Paragraph>}
            <ReportPhotos
              photos={report.problemPhotos.map((p) => ({
                id: p.id,
                url: p.url,
              }))}
            />
          </Box>
        </Section>
      )}

      {(report.needs || report.needLines.length > 0) && (
        <Section title='Çka nevojitet'>
          {report.needs && <Paragraph>{report.needs}</Paragraph>}
          {report.needLines.length > 0 && (
            <Box component='ul' className='mt-2 flex flex-col gap-1'>
              {report.needLines.map((line) => (
                <Text
                  component='li'
                  key={line.product.id}
                  className='text-base text-default'
                >
                  <span className='font-semibold tabular-nums'>
                    {formatNumber(line.quantity)} {line.product.unit}
                  </span>{' '}
                  {line.product.name}
                </Text>
              ))}
            </Box>
          )}
        </Section>
      )}

      {report.stockRequests && report.stockRequests.length > 0 && (
        <Section title='Kërkesat për stok'>
          <Box component='ul' className='flex flex-col gap-2'>
            {report.stockRequests.map((q) => (
              <Box
                component='li'
                key={q.id}
                className='flex flex-wrap items-center justify-between gap-x-3 gap-y-1'
              >
                <Box className='min-w-0'>
                  <Text className='text-base text-default'>
                    <span className='font-semibold tabular-nums'>
                      {formatQuantity(q.quantity, q.product.unit)}
                    </span>{' '}
                    {q.product.name}
                  </Text>
                  {q.rejectReason && (
                    <Text className='text-sm text-danger-fg'>
                      {q.rejectReason}
                    </Text>
                  )}
                </Box>
                <StatusPill
                  look={STOCK_REQUEST_STATUS_LOOKS[q.status]}
                  size='sm'
                />
              </Box>
            ))}
          </Box>
        </Section>
      )}

      {report.planTomorrow && (
        <Section title='Plani për nesër'>
          <Paragraph>{report.planTomorrow}</Paragraph>
        </Section>
      )}

      {report.voice && (
        <Section title='Mesazhi me zë'>
          <Box className='flex items-center gap-2'>
            <IconMicrophone
              size={20}
              aria-hidden
              className='shrink-0 text-secondary'
            />
            <audio
              controls
              preload='metadata'
              src={apiFileUrl(report.voice.url)}
              aria-label={
                report.voice.durationSec
                  ? `Mesazhi me zë, ${formatDuration(report.voice.durationSec)}`
                  : 'Mesazhi me zë'
              }
              className='w-full'
            >
              <track kind='captions' />
            </audio>
          </Box>
        </Section>
      )}

      {report.files.length > 0 && (
        <Section title='Skedarët'>
          <Box component='ul' className='flex flex-col gap-2'>
            {report.files.map((file) => (
              <li key={file.id}>
                <Anchor
                  href={apiFileUrl(file.url)}
                  target='_blank'
                  rel='noreferrer'
                  className='inline-flex items-center gap-2 text-base'
                >
                  <IconFile size={18} aria-hidden />
                  {file.name}
                </Anchor>
              </li>
            ))}
          </Box>
        </Section>
      )}

      <DetailRows title='Dërgimi' rows={facts} />

      {report.history.length > 0 && (
        <Section title='Historiku i ndryshimeve'>
          <FieldReportHistory history={report.history} />
        </Section>
      )}

      {report.status === FieldReportStatus.APPROVED && (
        <ReopenReportButton report={report} onDone={onReviewed} />
      )}

      {report.status === FieldReportStatus.SUBMITTED && (
        <Box className='sticky bottom-0 z-10 -mx-4 border-t border-line bg-surface px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3'>
          <ReviewActions report={report} onDone={onReviewed} />
        </Box>
      )}
    </Box>
  );
};

export default ReportDetail;
