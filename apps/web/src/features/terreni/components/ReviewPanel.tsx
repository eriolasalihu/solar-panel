import { Button, Drawer, Skeleton, Textarea } from '@mantine/core';
import {
  IconAlertTriangle,
  IconCamera,
  IconCheck,
  IconX,
} from '@tabler/icons-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ReportPhotos } from '@/components/common';
import { useIsMobile } from '@/hooks';
import { formatDayYear, formatTime } from '@/features/terreni/format';
import { useReviewReport } from '@/features/terreni/queries';
import { terreniProjectPath } from '../routes';
import type {
  ReportView,
  TerreniCapabilities,
} from '@/features/terreni/shared';
import {
  Banner,
  Chip,
  Eyebrow,
  ReportStatusChip,
} from '@/features/terreni/components';

/**
 * One report in full, in a panel from the right (the whole screen on a
 * phone): who, when, the lines, the note, the problem, the photos, the
 * cap / order warnings as they stand now; "Mirato" and "Refuzo" (with a
 * note) for reviewers. The queue updates at once; the server confirms.
 */
const ReviewPanel = ({
  report,
  loading,
  capabilities,
  onClose,
}: {
  report: ReportView | null | undefined;
  loading: boolean;
  capabilities: TerreniCapabilities;
  onClose: () => void;
}) => {
  const isMobile = useIsMobile();
  const review = useReviewReport();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const opened = report !== null;
  const overridable = report?.warnings.filter((w) => w.overridable) ?? [];

  const decide = (decision: 'APPROVED' | 'REJECTED') => {
    if (!report) return;
    const overrides =
      decision === 'APPROVED' && overridable.length && overrideReason.trim()
        ? report.lines
            .filter((line) =>
              overridable.some((w) => w.stepCode === line.stepCode),
            )
            .map((line) => ({ lineId: line.id, reason: overrideReason.trim() }))
        : undefined;
    review.mutate(
      {
        reportId: report.id,
        decision,
        note: decision === 'REJECTED' ? note.trim() : null,
        ...(overrides?.length ? { overrides } : {}),
      },
      {
        onSuccess: () => {
          setRejecting(false);
          setNote('');
          setOverrideReason('');
          onClose();
        },
      },
    );
  };

  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      position='right'
      size={isMobile ? '100%' : 560}
      title={
        report ? (
          <span className='block'>
            <span className='block text-xs font-semibold text-secondary'>
              {report.projectTitle} · raport nga terreni
            </span>
            <span className='mt-0.5 block text-lg font-extrabold text-default'>
              {report.phase.nr} {report.phase.shortTitle}
            </span>
          </span>
        ) : (
          'Raporti'
        )
      }
      closeButtonProps={{ 'aria-label': 'Mbyll' }}
    >
      {loading || !report ? (
        <div
          className='flex flex-col gap-3'
          aria-busy='true'
          aria-label='Duke u ngarkuar'
        >
          <Skeleton height={28} width='60%' />
          <Skeleton height={80} />
          <Skeleton height={160} />
        </div>
      ) : (
        <div className='flex flex-col gap-4'>
          <div className='flex flex-wrap items-center gap-2 text-sm text-secondary'>
            <ReportStatusChip status={report.status} />
            <span>{report.reporter.roleLabel}</span>
            <span>·</span>
            <span>
              {formatDayYear(report.reportDate)},{' '}
              {formatTime(report.submittedAt)}
            </span>
            {report.hasProblem && (
              <Chip tone='warning' icon={IconAlertTriangle}>
                problem
              </Chip>
            )}
          </div>

          <div>
            <Eyebrow className='mb-1.5'>Sasitë e raportuara</Eyebrow>
            {report.lines.length ? (
              <div className='flex flex-wrap gap-1.5'>
                {report.lines.map((line) => (
                  <span
                    key={line.id}
                    className='rounded-lg bg-surface-muted px-2.5 py-1 text-sm font-semibold tabular-nums text-default'
                  >
                    {line.label}
                    {line.overrideReason && (
                      <span className='ml-1 text-xs font-normal text-warning-fg'>
                        (tejkalim: {line.overrideReason})
                      </span>
                    )}
                  </span>
                ))}
              </div>
            ) : (
              <div className='text-sm text-secondary'>Pa sasi.</div>
            )}
          </div>

          {report.note && (
            <div>
              <Eyebrow className='mb-1'>Shënimi</Eyebrow>
              <div className='text-sm text-default'>{report.note}</div>
            </div>
          )}
          {report.hasProblem && (
            <Banner tone='warn'>
              <b>Problem që ndalon punën:</b> {report.problemText ?? '—'}
            </Banner>
          )}

          <div>
            <Eyebrow className='mb-1.5'>
              Fotot{' '}
              <span className='font-medium normal-case tracking-normal text-tertiary'>
                · {report.photosUploaded} nga {report.photosExpected} të
                ngarkuara · duhen {report.photosRequired}
              </span>
            </Eyebrow>
            {report.photos.some((p) => p.uploaded && p.url) ? (
              <ReportPhotos
                compact
                photos={report.photos
                  .filter((p) => p.uploaded && p.url)
                  // ReportPhotos turns the API path into a link itself.
                  .map((p) => ({ id: p.id, url: p.url as string }))}
              />
            ) : (
              <div className='flex items-center gap-2 rounded-xl border border-dashed border-line-strong px-3 py-3 text-sm text-secondary'>
                <IconCamera size={16} aria-hidden /> Fotot nuk kanë arritur
                ende.
              </div>
            )}
          </div>

          {report.warnings.length > 0 && report.status === 'SENT' && (
            <Banner tone='warn'>
              <b>Paralajmërime (si qëndron faza tani):</b>
              <ul className='mt-1 list-disc pl-4'>
                {report.warnings.map((w) => (
                  <li key={`${w.code}-${w.stepCode ?? ''}`}>{w.message}</li>
                ))}
              </ul>
              {capabilities.review && overridable.length > 0 && (
                <Textarea
                  className='mt-2'
                  label='Arsyeja për ta miratuar gjithsesi (ruhet në auditim)'
                  autosize
                  minRows={2}
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.currentTarget.value)}
                />
              )}
            </Banner>
          )}

          {report.reviewNote && (
            <Banner tone={report.status === 'REJECTED' ? 'bad' : 'info'}>
              <b>Shënimi i inxhinierit:</b> {report.reviewNote}
              {report.reviewedBy ? ` — ${report.reviewedBy.fullName}` : ''}
            </Banner>
          )}

          <div className='text-sm'>
            <Link
              to={terreniProjectPath(report.projectId, {
                faza: report.phase.code,
              })}
              className='font-semibold text-primary-fg hover:underline'
            >
              Hap fazën në projekt →
            </Link>
          </div>

          {capabilities.review && report.status === 'SENT' && (
            <div className='flex flex-col gap-3 border-t border-line pt-4'>
              {rejecting && (
                <Textarea
                  label='Shënimi për raportuesin'
                  placeholder='Çfarë duhet korrigjuar?'
                  autosize
                  minRows={2}
                  value={note}
                  onChange={(e) => setNote(e.currentTarget.value)}
                  data-autofocus
                />
              )}
              <div className='flex flex-wrap justify-end gap-2'>
                {rejecting ? (
                  <>
                    <Button
                      variant='default'
                      onClick={() => setRejecting(false)}
                    >
                      Anulo
                    </Button>
                    <Button
                      color='danger'
                      disabled={!note.trim()}
                      loading={review.isPending}
                      leftSection={<IconX size={16} aria-hidden />}
                      onClick={() => decide('REJECTED')}
                    >
                      Refuzo me shënim
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      variant='default'
                      leftSection={<IconX size={16} aria-hidden />}
                      onClick={() => setRejecting(true)}
                    >
                      Refuzo
                    </Button>
                    <Button
                      loading={review.isPending}
                      leftSection={<IconCheck size={16} aria-hidden />}
                      onClick={() => decide('APPROVED')}
                    >
                      Mirato
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </Drawer>
  );
};

export default ReviewPanel;
