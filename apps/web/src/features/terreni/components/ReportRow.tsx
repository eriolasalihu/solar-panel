import { IconAlertTriangle, IconCamera } from '@tabler/icons-react';
import { cx } from '@/components/common';
import { apiFileUrl } from '@/utils';
import {
  formatDayOrToday,
  formatPhotos,
  formatTime,
} from '@/features/terreni/format';
import {
  REPORT_STATUS_LABELS,
  type ReportStatusCode,
  type ReportView,
} from '@/features/terreni/shared';
import { Chip, type ChipTone } from '@/features/terreni/components';

/** A photo link as the browser can open it (the mock hands out data: URLs). */
export const photoSrc = (url: string) =>
  /^(data:|blob:|https?:)/.test(url) ? url : apiFileUrl(url);

const STATUS_TONE: Record<ReportStatusCode, ChipTone> = {
  SENT: 'soft',
  APPROVED: 'success',
  REJECTED: 'danger',
};

export const ReportStatusChip = ({ status }: { status: ReportStatusCode }) => (
  <Chip tone={STATUS_TONE[status]}>{REPORT_STATUS_LABELS[status]}</Chip>
);

/**
 * One report in a list: when, the phase, who, the quantities as small
 * boxes, the note, the photo count. A click opens it (the review panel).
 */
const ReportRow = ({
  report,
  today,
  onOpen,
  withStatus = true,
}: {
  report: ReportView;
  today: string;
  onOpen?: (report: ReportView) => void;
  withStatus?: boolean;
}) => {
  const body = (
    <>
      <div className='min-w-0 sm:w-[84px] sm:shrink-0'>
        <b className='block text-sm font-bold text-default'>
          {formatDayOrToday(today, report.reportDate)}
        </b>
        <span className='text-xs text-secondary'>
          {formatTime(report.submittedAt)}
        </span>
      </div>
      <div className='min-w-0 flex-1'>
        <div className='flex flex-wrap items-center gap-2'>
          <Chip tone='primary'>
            {report.phase.nr} {report.phase.shortTitle}
          </Chip>
          <span className='text-[12.5px] text-secondary'>
            {report.reporter.roleLabel}
          </span>
          {report.hasProblem && (
            <Chip tone='warning' icon={IconAlertTriangle}>
              problem
            </Chip>
          )}
          {withStatus && report.status !== 'SENT' && (
            <ReportStatusChip status={report.status} />
          )}
        </div>
        {report.lines.length > 0 && (
          <div className='mt-1.5 flex flex-wrap gap-1.5'>
            {report.lines.map((line) => (
              <span
                key={line.id}
                className='rounded-lg bg-surface-muted px-2 py-0.5 text-xs font-semibold tabular-nums text-default'
              >
                {line.label}
              </span>
            ))}
          </div>
        )}
        {report.note && (
          <div className='mt-1.5 text-[12.5px] text-secondary'>
            {report.note}
          </div>
        )}
      </div>
      <span className='inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs text-secondary'>
        <IconCamera size={14} aria-hidden />
        {formatPhotos(report.photosUploaded)}
      </span>
    </>
  );
  const className =
    'flex w-full flex-col gap-2 border-t border-line px-5 py-3.5 text-left sm:flex-row sm:items-start sm:gap-3.5';
  return onOpen ? (
    <button
      type='button'
      onClick={() => onOpen(report)}
      aria-label={`Hap raportin e ${formatDayOrToday(today, report.reportDate)} · ${report.phase.nr}`}
      className={cx(
        className,
        'transition-colors hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
      )}
    >
      {body}
    </button>
  ) : (
    <div className={className}>{body}</div>
  );
};

export default ReportRow;
