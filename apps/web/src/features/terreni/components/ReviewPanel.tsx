import { ActionIcon, Button, Drawer, Skeleton, Textarea } from '@mantine/core';
import {
  IconAlertTriangle,
  IconArrowBackUp,
  IconCamera,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconFileTypePdf,
  IconLock,
  IconX,
} from '@tabler/icons-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ReportPhotos } from '@/components/common';
import { useIsMobile } from '@/hooks';
import { formatDayYear, formatTime } from '@/features/terreni/format';
import {
  useDownloadReportPdf,
  useOpenReport,
  useReportSheet,
  useReviewReport,
  useTerreniMe,
} from '@/features/terreni/queries';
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
  TCard,
} from '@/features/terreni/components';
import {
  ReportSheet,
  ReportSheetHeading,
  type Corrections,
  type SheetCorrecting,
} from './report-sheet';

/**
 * The reviewer's unsent work on a report (note, corrections, override
 * reason), kept for the session so it survives the panel being rebuilt —
 * the window crossing the split-view width, a tablet turned. Cleared once
 * the decision is made.
 */
interface Draft {
  rejecting: boolean;
  note: string;
  overrideReason: string;
  corrections: Corrections;
}
const EMPTY_DRAFT: Draft = {
  rejecting: false,
  note: '',
  overrideReason: '',
  corrections: {},
};
const drafts = new Map<string, Draft>();
const draftFor = (reportId: string | null) =>
  (reportId && drafts.get(reportId)) || EMPTY_DRAFT;

/** "2 nga 5": where the open report stands in the queue. */
export interface ReviewPager {
  index: number;
  total: number;
  prev: (() => void) | null;
  next: (() => void) | null;
  /** A decision opens the next report (the footer says so). */
  hasNext: boolean;
}

const ReviewPagerControls = ({ pager }: { pager: ReviewPager }) => (
  <span className='flex shrink-0 items-center gap-0.5 rounded-xl bg-surface-muted px-1 py-1'>
    <ActionIcon
      variant='subtle'
      color='gray'
      aria-label='Raporti i mëparshëm'
      disabled={!pager.prev}
      onClick={() => pager.prev?.()}
    >
      <IconChevronLeft size={16} aria-hidden />
    </ActionIcon>
    <span className='px-1 text-[13px] font-semibold tabular-nums text-default'>
      {pager.index} nga {pager.total}
    </span>
    <ActionIcon
      variant='subtle'
      color='gray'
      aria-label='Raporti tjetër'
      disabled={!pager.next}
      onClick={() => pager.next?.()}
    >
      <IconChevronRight size={16} aria-hidden />
    </ActionIcon>
  </span>
);

/**
 * One report in full, in a panel from the right (the whole screen on a
 * phone): who, when, the lines, the note, the problem, the photos, the
 * cap / order warnings as they stand now; "Mirato" and "Refuzo" (with a
 * note) for reviewers. The queue updates at once; the server confirms.
 *
 * With Raporti v2 on (me.raportiV2) the body is the report sheet
 * (SPEC §6.2): numbered, with before / after, the checks, where it was
 * done and the report's way; the footer says "Kthe për korrigjim". The
 * first reviewer who opens a waiting report is written on it.
 */
const ReviewPanel = ({
  report,
  loading,
  capabilities,
  onClose,
  inline = false,
  pager,
  onDecided,
}: {
  report: ReportView | null | undefined;
  loading: boolean;
  capabilities: TerreniCapabilities;
  onClose: () => void;
  /** Raporti v2 split view: the report beside the queue, not in a drawer. */
  inline?: boolean;
  /** "2 nga 5" with the reports before and after in the queue. */
  pager?: ReviewPager;
  /** After a decision (default: close). The queue opens the next report. */
  onDecided?: () => void;
}) => {
  const isMobile = useIsMobile();
  const review = useReviewReport();
  const me = useTerreniMe();
  const v2 = Boolean(me.data?.raportiV2);
  const sheetQuery = useReportSheet(report?.id ?? null, v2);
  const pdf = useDownloadReportPdf();
  const sheet =
    v2 && sheetQuery.data?.report.id === report?.id
      ? sheetQuery.data
      : undefined;
  const openReport = useOpenReport();
  const { mutate: markOpened } = openReport;
  const openedFor = useRef<string | null>(null);
  const reportId = report?.id ?? null;
  const [draft, setDraft] = useState<Draft>(() => draftFor(reportId));
  const update = (patch: (d: Draft) => Partial<Draft>) =>
    setDraft((d) => {
      const next = { ...d, ...patch(d) };
      if (reportId) drafts.set(reportId, next);
      return next;
    });
  const { rejecting, note, overrideReason, corrections } = draft;
  const setRejecting = (v: boolean) => update(() => ({ rejecting: v }));
  const setNote = (v: string) => update(() => ({ note: v }));
  const setOverrideReason = (v: string) =>
    update(() => ({ overrideReason: v }));
  const setCorrections = (fn: (c: Corrections) => Corrections) =>
    update((d) => ({ corrections: fn(d.corrections) }));
  const corrected = Object.keys(corrections).length > 0;
  const opened = report !== null;
  const overridable = report?.warnings.filter((w) => w.overridable) ?? [];

  // Another report: its own unsent work (empty for a new one).
  useEffect(() => {
    setDraft(draftFor(reportId));
    openedFor.current = null;
  }, [reportId]);

  // Each time a reviewer opens a waiting report: the first one is written
  // on it ("Hapur për shqyrtim") and the checks are judged again against
  // the phase as it stands now (SPEC §5.1).
  useEffect(() => {
    if (!sheet || !capabilities.review) return;
    if (sheet.report.status !== 'SENT') return;
    if (openedFor.current === sheet.report.id) return;
    openedFor.current = sheet.report.id;
    markOpened(sheet.report.id);
  }, [sheet, capabilities.review, markOpened]);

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
        note: decision === 'REJECTED' || v2 ? note.trim() || null : null,
        ...(overrides?.length ? { overrides } : {}),
        ...(v2 && decision === 'APPROVED' && corrected
          ? { corrections: Object.values(corrections) }
          : {}),
      },
      {
        onSuccess: () => {
          drafts.delete(report.id);
          setDraft(EMPTY_DRAFT);
          (onDecided ?? onClose)();
        },
      },
    );
  };

  const correcting: SheetCorrecting = {
    corrections,
    onChange: (lineIds, next) =>
      setCorrections((current) => {
        const out = { ...current };
        for (const id of lineIds) delete out[id];
        for (const c of next) out[c.lineId] = c;
        return out;
      }),
  };
  const deciding =
    capabilities.review &&
    sheet?.report.status === 'SENT' &&
    !sheet.supersededBy;

  const v2Body = report ? (
    sheetQuery.isError ? (
      <Banner tone='bad'>
        Fleta e raportit nuk u ngarkua. Provo përsëri pak më vonë.
      </Banner>
    ) : !sheet ? (
      <div
        className='flex flex-col gap-3'
        aria-busy='true'
        aria-label='Duke u ngarkuar'
      >
        <Skeleton height={28} width='60%' />
        <Skeleton height={64} />
        <Skeleton height={120} />
        <Skeleton height={160} />
      </div>
    ) : (
      <div className='flex flex-col gap-4'>
        <ReportSheet
          sheet={sheet}
          canReview={capabilities.review}
          correcting={deciding ? correcting : undefined}
        />
        {deciding ? (
          <>
            {report.warnings.length > 0 && (
              <Banner tone='warn'>
                <b>Rregullat e fazës (si qëndron tani):</b>
                <ul className='mt-1 list-disc pl-4'>
                  {report.warnings.map((w) => (
                    <li key={`${w.code}-${w.stepCode ?? ''}`}>{w.message}</li>
                  ))}
                </ul>
                {overridable.length > 0 &&
                  (capabilities.manage ? (
                    <Textarea
                      className='mt-2'
                      label='Arsyeja për ta miratuar gjithsesi (ruhet në auditim)'
                      autosize
                      minRows={2}
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.currentTarget.value)}
                    />
                  ) : (
                    <p className='mt-2'>
                      Vetëm inxhinieri ose administratori mund ta lejojë një
                      rregull që bllokon miratimin. Ktheje për korrigjim ose
                      lëre për inxhinierin.
                    </p>
                  ))}
              </Banner>
            )}
            <div className='-mx-4 flex flex-col gap-3 border-t border-line bg-surface px-4 pb-4 pt-4 sm:sticky sm:bottom-0'>
              <Textarea
                label='Shënim për raportuesin'
                description='Kur e kthen për korrigjim, shkruaj çka duhet ndrequr.'
                autosize
                minRows={2}
                maxRows={6}
                value={note}
                onChange={(e) => setNote(e.currentTarget.value)}
              />
              <div className='flex flex-wrap items-center justify-between gap-3'>
                <span className='text-xs text-secondary'>
                  {sheet.isNoWork
                    ? 'Pas miratimit dita ruhet në Arkiv si ditë pa punë.'
                    : corrected
                      ? `Pas miratimit hyjnë në fazën ${report.phase.nr} vetëm sasitë e pranuara; raportuesi sheh korrigjimin dhe arsyen.`
                      : `Pas miratimit sasitë hyjnë në fazën ${report.phase.nr}, raporti mbyllet dhe ruhet në Arkiv.`}
                  {pager?.hasNext ? ' Hapet vetë raporti tjetër në radhë.' : ''}
                </span>
                <div className='flex w-full flex-wrap-reverse gap-2 sm:w-auto sm:flex-nowrap sm:justify-end'>
                  <Button
                    variant='default'
                    className='flex-1 sm:flex-none'
                    disabled={!note.trim() || review.isPending}
                    title={
                      note.trim()
                        ? undefined
                        : 'Shkruaj shënimin për raportuesin'
                    }
                    leftSection={<IconArrowBackUp size={16} aria-hidden />}
                    onClick={() => decide('REJECTED')}
                  >
                    Kthe për korrigjim
                  </Button>
                  <Button
                    className={
                      corrected
                        ? 'basis-full sm:basis-auto sm:flex-none'
                        : 'flex-1 sm:flex-none'
                    }
                    loading={review.isPending}
                    leftSection={<IconCheck size={16} aria-hidden />}
                    onClick={() => decide('APPROVED')}
                  >
                    {corrected ? 'Mirato me korrigjim' : 'Mirato'}
                  </Button>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className='flex flex-col gap-3 border-t border-line pt-4'>
            {sheet.report.reviewNote && (
              <Banner
                tone={sheet.report.status === 'REJECTED' ? 'bad' : 'info'}
                icon={null}
              >
                <b>Shënimi i inxhinierit:</b> {sheet.report.reviewNote}
                {sheet.report.reviewedBy
                  ? ` — ${sheet.report.reviewedBy.fullName}`
                  : ''}
              </Banner>
            )}
            <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2'>
              <Link
                to={terreniProjectPath(report.projectId, {
                  faza: report.phase.code,
                })}
                className='text-sm font-semibold text-primary-fg hover:underline'
              >
                Hap fazën në projekt →
              </Link>
              <span className='flex items-center gap-1.5 text-xs text-tertiary'>
                {sheet.report.status === 'SENT' ? (
                  'Pret vendimin e inxhinierit.'
                ) : (
                  <>
                    <IconLock size={14} aria-hidden />
                    Raport i mbyllur. Ndryshimet bëhen vetëm me raport të ri.
                  </>
                )}
              </span>
            </div>
          </div>
        )}
      </div>
    )
  ) : null;

  const pagerControls = (
    <span className='flex shrink-0 items-center gap-2'>
      {sheet && me.data?.capabilities.review && (
        <Button
          variant='default'
          size='xs'
          leftSection={<IconFileTypePdf size={14} aria-hidden />}
          loading={pdf.isPending}
          onClick={() => pdf.mutate(sheet.report.id)}
          aria-label={`Shkarko raportin nr. ${sheet.reportNo} si PDF`}
        >
          PDF
        </Button>
      )}
      {pager && <ReviewPagerControls pager={pager} />}
    </span>
  );

  if (inline) {
    return (
      <TCard as='section' aria-label='Raporti i hapur' className='px-5 py-5'>
        {!report ? (
          <p className='py-10 text-center text-sm text-secondary'>
            {loading ? 'Duke u ngarkuar…' : 'Zgjidh një raport nga radha.'}
          </p>
        ) : (
          <>
            <div className='mb-4 flex items-start justify-between gap-3'>
              {sheet ? (
                <ReportSheetHeading sheet={sheet} />
              ) : (
                <Skeleton height={40} width='60%' />
              )}
              {pagerControls}
            </div>
            {v2Body}
          </>
        )}
      </TCard>
    );
  }

  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      position='right'
      size={isMobile ? '100%' : v2 ? 760 : 560}
      title={
        sheet ? (
          <span className='flex items-start justify-between gap-3'>
            <ReportSheetHeading sheet={sheet} />
            {pagerControls}
          </span>
        ) : report ? (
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
      {v2 && report && !loading ? (
        v2Body
      ) : loading || !report ? (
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
