import { Button, Skeleton, Text, Title } from '@mantine/core';
import {
  IconAlertTriangle,
  IconCamera,
  IconClipboardText,
  IconCloudUpload,
  IconLock,
  IconRefresh,
  IconTrash,
} from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { Callout } from '@/components/common';
import { cx } from '@/components/common/cx';
import { useAuthStore } from '@/stores';
import { firstName, formatLongDate, getApiErrorMessage } from '@/utils';
import { formatDay, formatPct, formatQty } from '../format/format';
import { QUEUE_TEXT, useOfflineQueue, type QueuedReport } from '../offline';
import { useReporterContext } from '../queries';
import { reporterReportPath } from '../routes';
import {
  REPORT_DEADLINE,
  REPORT_STATUS_LABELS,
} from '../shared/terreni-blueprint';
import type { ReporterPhaseCard, ReportView } from '../shared/terreni-types';
import { Bar, Chip, Eyebrow, SketchBox, TCard, TEmpty } from '../components/ui';
import { formatDayOrToday, formatTime } from '../format/format';

const QueuedRow = ({
  item,
  onRetry,
  onRemove,
}: {
  item: QueuedReport;
  onRetry: () => void;
  onRemove: () => void;
}) => {
  const needsFix = item.status === 'needs_fix';
  const uploaded = item.photos.filter((p) => p.uploaded).length;
  return (
    <li className='flex flex-col gap-2 border-t border-line px-4 py-3 first:border-t-0'>
      <div className='flex flex-wrap items-center gap-2'>
        <Chip tone='primary'>{item.phaseLabel}</Chip>
        <span className='text-sm text-secondary'>
          {formatDay(item.input.reportDate)} · {item.photos.length} foto
          {item.photos.length ? ` (${uploaded} të ngarkuara)` : ''}
        </span>
      </div>
      <div
        className={cx(
          'flex items-center gap-2 text-sm font-semibold',
          needsFix ? 'text-danger-fg' : 'text-warning-fg',
        )}
      >
        {needsFix ? (
          <IconAlertTriangle size={16} aria-hidden />
        ) : (
          <IconCloudUpload size={16} aria-hidden />
        )}
        {needsFix
          ? QUEUE_TEXT.needsFix
          : item.status === 'sending'
            ? QUEUE_TEXT.sending
            : QUEUE_TEXT.pending}
      </div>
      {item.error && <Text className='text-sm text-default'>{item.error}</Text>}
      <div className='flex gap-2'>
        <Button
          size='sm'
          variant='default'
          leftSection={<IconRefresh size={16} aria-hidden />}
          onClick={onRetry}
          disabled={item.status === 'sending'}
        >
          {QUEUE_TEXT.retry}
        </Button>
        <Button
          size='sm'
          variant='subtle'
          color='danger'
          leftSection={<IconTrash size={16} aria-hidden />}
          onClick={onRemove}
        >
          {QUEUE_TEXT.remove}
        </Button>
      </div>
    </li>
  );
};

const PhaseCard = ({
  card,
  onReport,
}: {
  card: ReporterPhaseCard;
  onReport: () => void;
}) => {
  const p = card.progress;
  const unit = card.unit && p.target !== null;
  const measure = unit
    ? `${formatQty(p.doneQty)} / ${formatQty(p.target ?? 0)} ${p.unitCode}`
    : card.steps.length
      ? `${p.stepsDone} / ${p.stepsApplicable} hapa`
      : null;
  return (
    <TCard
      as='article'
      padding={false}
      aria-label={`Faza ${card.phase.nr} ${card.phase.shortTitle}`}
    >
      <div className='flex gap-4 p-4'>
        <SketchBox
          id={card.phase.code}
          title={card.phase.title}
          className='h-[90px] w-[120px] shrink-0 rounded-xl'
        />
        <div className='min-w-0 flex-1'>
          <Eyebrow>Faza {card.phase.nr}</Eyebrow>
          <h2 className='mt-0.5 text-lg font-bold leading-tight text-default'>
            {card.phase.shortTitle}
          </h2>
          {measure && (
            <div className='mt-1.5 text-sm font-semibold tabular-nums text-primary-fg'>
              {measure} · {formatPct(p.pct)}
            </div>
          )}
          <Bar
            pct={p.pct}
            tone='primary'
            className='mt-2'
            label={`Progresi ${formatPct(p.pct)}`}
          />
        </div>
      </div>
      <div className='px-4 pb-4'>
        <Button
          size='lg'
          h={56}
          fullWidth
          leftSection={<IconCamera size={22} aria-hidden />}
          onClick={onReport}
          className='text-lg'
        >
          Raporto
        </Button>
      </div>
    </TCard>
  );
};

const RecentRow = ({
  report,
  today,
}: {
  report: ReportView;
  today: string;
}) => (
  <li className='flex flex-col gap-1 border-t border-line px-4 py-3 first:border-t-0'>
    <div className='flex flex-wrap items-center gap-2'>
      <b className='text-sm text-default'>
        {formatDayOrToday(today, report.reportDate)}
      </b>
      <span className='text-xs text-secondary'>
        {formatTime(report.submittedAt)}
      </span>
      <Chip tone='primary'>
        {report.phase.nr} {report.phase.shortTitle}
      </Chip>
      <Chip
        tone={
          report.status === 'APPROVED'
            ? 'success'
            : report.status === 'REJECTED'
              ? 'danger'
              : 'soft'
        }
      >
        {REPORT_STATUS_LABELS[report.status]}
      </Chip>
    </div>
    {report.lines.length > 0 && (
      <div className='flex flex-wrap gap-1.5'>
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
    {report.status === 'REJECTED' && report.reviewNote && (
      <Text className='text-sm text-danger-fg'>
        Inxhinieri: {report.reviewNote}
      </Text>
    )}
  </li>
);

/**
 * /raportuesi — the reporter's home: his project and today, the phases
 * in progress as big cards with "Raporto", what waits to be sent (with
 * retry), his last reports with their status.
 */
const ReporterHomePage = () => {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const context = useReporterContext();
  const queue = useOfflineQueue();
  const data = context.data;

  return (
    <div className='flex flex-col gap-4'>
      <div>
        <Title order={1} className='text-3xl font-bold text-navy-fg'>
          Mirëdita{user ? `, ${firstName(user.fullName)}` : ''}
        </Title>
        <Text className='text-lg text-secondary first-letter:uppercase'>
          {formatLongDate(new Date())} · raporti deri në ora {REPORT_DEADLINE}
        </Text>
      </div>

      {queue.items.length > 0 && (
        <TCard as='section' padding={false} aria-label='Në pritje për dërgim'>
          <div className='flex items-center justify-between gap-2 px-4 pt-3.5'>
            <h2 className='text-base font-bold text-default'>
              {QUEUE_TEXT.pending} ({queue.items.length})
            </h2>
            {queue.pending > 0 && (
              <Button
                size='xs'
                variant='default'
                onClick={() => void queue.syncNow()}
              >
                Dërgo tani
              </Button>
            )}
          </div>
          <ul className='mt-2'>
            {queue.items.map((item) => (
              <QueuedRow
                key={item.id}
                item={item}
                onRetry={() => queue.retry(item.id)}
                onRemove={() => queue.remove(item.id)}
              />
            ))}
          </ul>
        </TCard>
      )}

      {context.isLoading ? (
        <div
          className='flex flex-col gap-4'
          aria-busy='true'
          aria-label='Duke u ngarkuar'
        >
          <Skeleton height={40} width={220} radius={999} />
          <Skeleton height={170} radius={18} />
          <Skeleton height={170} radius={18} />
        </div>
      ) : context.isError ? (
        <Callout tone='danger' role='alert'>
          {getApiErrorMessage(context.error)}
        </Callout>
      ) : data ? (
        <>
          <div className='flex flex-wrap items-center gap-2'>
            {data.hasReportToday ? (
              <Chip tone='success'>Raporti i sotëm u dërgua</Chip>
            ) : data.gateOpen ? (
              <Chip tone='warning'>
                Ende pa raport sot (afati {REPORT_DEADLINE})
              </Chip>
            ) : null}
          </div>

          {!data.gateOpen ? (
            <Callout
              tone='info'
              icon={IconLock}
              title='Porta e terrenit e mbyllur'
            >
              Puna në terren fillon pas porosisë (6) dhe piketimit (7).
              Inxhinieri e hap portën nga zyra.
            </Callout>
          ) : data.phasesInProgress.length === 0 ? (
            <TEmpty icon={IconClipboardText}>
              Asnjë fazë në punë sot. Inxhinieri i hap fazat nga zyra; kur të
              hapen, dalin këtu me butonin “Raporto”.
            </TEmpty>
          ) : (
            <section aria-label='Fazat në punë' className='flex flex-col gap-3'>
              <Eyebrow>Fazat në punë · {data.project?.title}</Eyebrow>
              {data.phasesInProgress.map((card) => (
                <PhaseCard
                  key={card.phase.code}
                  card={card}
                  onReport={() =>
                    void navigate(reporterReportPath(card.phase.code))
                  }
                />
              ))}
            </section>
          )}

          <TCard as='section' padding={false} aria-label='Raportet e fundit'>
            <h2 className='px-4 pt-3.5 text-base font-bold text-default'>
              Raportet e fundit
            </h2>
            {data.recentReports.length ? (
              <ul className='mt-2'>
                {data.recentReports.map((report) => (
                  <RecentRow
                    key={report.id}
                    report={report}
                    today={data.today}
                  />
                ))}
              </ul>
            ) : (
              <Text className='px-4 pb-4 pt-1 text-sm text-secondary'>
                Ende nuk ke dërguar raporte.
              </Text>
            )}
          </TCard>
        </>
      ) : null}
    </div>
  );
};

export default ReporterHomePage;
