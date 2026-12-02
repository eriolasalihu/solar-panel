import { Button, Skeleton } from '@mantine/core';
import { IconCheck, IconPlus } from '@tabler/icons-react';
import { useState } from 'react';
import { cx } from '@/components/common';
import { useMyReports } from '@/features/terreni/queries';
import type { ReporterContext, ReportView } from '@/features/terreni/shared';
import { Chip, TCard } from '../ui';
import {
  decisionText,
  HOME_TEXT,
  reportHeading,
  returnNote,
  statusChip,
  trackerSteps,
  workSummary,
} from './homeText';

const yesterdayOf = (today: string) => {
  const [y, m, d] = today.split('-').map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) - 1))
    .toISOString()
    .slice(0, 10);
};

const ListTitle = ({ children }: { children: React.ReactNode }) => (
  <h2 className='px-1 text-[11px] font-bold uppercase tracking-wide text-secondary'>
    {children}
  </h2>
);

/** "Raporti nr. 28 u dërgua" with the three-step tracker. */
const SentCard = ({
  report,
  today,
  yesterday,
}: {
  report: ReportView;
  today: string;
  yesterday: string;
}) => {
  const steps = trackerSteps(report);
  return (
    <TCard as='section' aria-label='Raporti i dërguar'>
      <div className='flex gap-3'>
        <span className='flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-success-soft text-success-fg'>
          <IconCheck size={20} aria-hidden />
        </span>
        <div className='min-w-0'>
          <h2 className='text-lg font-extrabold leading-tight text-default'>
            Raporti{report.reportNo ? ` nr. ${report.reportNo}` : ''} u dërgua
          </h2>
          <p className='mt-0.5 text-sm text-secondary'>
            {reportHeading(report, today, yesterday).replace(
              /^nr\. \d+ · /,
              '',
            )}{' '}
            · {report.phase.nr} {report.phase.shortTitle}
          </p>
          <p className='text-sm text-secondary'>{workSummary(report)}</p>
        </div>
      </div>
      <ol
        className='mt-4 grid grid-cols-3 gap-1.5'
        aria-label='Rrjedha e raportit'
      >
        {steps.map((s) => (
          <li key={s.label} className='min-w-0'>
            <span
              className={cx(
                'block h-1.5 rounded-full',
                s.state === 'done'
                  ? 'bg-navy'
                  : s.state === 'current'
                    ? 'bg-primary-soft ring-1 ring-inset ring-primary/40'
                    : 'bg-surface-muted',
              )}
              aria-hidden
            />
            <span
              className={cx(
                'mt-1 block truncate text-center text-xs font-semibold',
                s.state === 'todo' ? 'text-tertiary' : 'text-default',
              )}
            >
              {s.label}
              <span className='sr-only'>
                {s.state === 'done'
                  ? ' (u bë)'
                  : s.state === 'current'
                    ? ' (tani)'
                    : ' (ende jo)'}
              </span>
            </span>
          </li>
        ))}
      </ol>
      <p className='mt-3 text-sm text-secondary'>{HOME_TEXT.afterSend}</p>
    </TCard>
  );
};

const CorrectCard = ({
  report,
  today,
  yesterday,
  onCorrect,
}: {
  report: ReportView;
  today: string;
  yesterday: string;
  onCorrect: () => void;
}) => (
  <TCard as='article' aria-label={`Raporti ${report.reportNo ?? ''} i kthyer`}>
    <div className='flex items-center justify-between gap-2'>
      <b className='text-base text-default'>
        {reportHeading(report, today, yesterday)}
      </b>
      <Chip tone='warning'>Kthyer</Chip>
    </div>
    <div className='mt-2'>
      <Chip tone='primary'>
        {report.phase.nr} {report.phase.shortTitle}
      </Chip>
    </div>
    <p className='mt-3 rounded-xl bg-warning-soft px-3 py-2.5 text-sm text-warning-fg'>
      <b>Shënimi i inxhinierit:</b> {returnNote(report)}
    </p>
    <Button
      fullWidth
      size='md'
      variant='outline'
      radius='xl'
      className='mt-3'
      onClick={onCorrect}
    >
      {HOME_TEXT.correct}
    </Button>
  </TCard>
);

const MineRow = ({
  report,
  today,
  yesterday,
}: {
  report: ReportView;
  today: string;
  yesterday: string;
}) => {
  const chip = statusChip(report);
  return (
    <li className='border-t border-line py-3 first:border-t-0'>
      <div className='flex items-center justify-between gap-2'>
        <b className='text-[15px] text-default'>
          {reportHeading(report, today, yesterday)}
        </b>
        <Chip tone={chip.tone}>{chip.label}</Chip>
      </div>
      <div className='mt-0.5 text-sm text-default'>
        {report.phase.nr} {report.phase.shortTitle}
      </div>
      <div className='text-sm text-secondary'>
        {[workSummary(report), decisionText(report)]
          .filter(Boolean)
          .join(' · ')}
      </div>
    </li>
  );
};

/**
 * The reporter's home under Raporti v2 (canvas p. 7): what he sent today
 * and where it is, "Raport i ri" / "Sot nuk u punua", the reports to
 * correct, his own reports.
 */
const ReporterHomeV2 = ({
  data,
  onNew,
  onNoWork,
  onCorrect,
}: {
  data: ReporterContext;
  /** Null when no phase takes reports (gate closed, nothing in work). */
  onNew: (() => void) | null;
  onNoWork: (() => void) | null;
  onCorrect: (report: ReportView) => void;
}) => {
  const [all, setAll] = useState(false);
  const mine = useMyReports(100, all);
  const today = data.today;
  const yesterday = yesterdayOf(today);
  const sentToday = data.recentReports.find((r) => r.reportDate === today);
  const toCorrect = data.toCorrect ?? [];
  const list = all && mine.data ? mine.data : data.recentReports;

  return (
    <div className='flex flex-col gap-4'>
      {sentToday && (
        <SentCard report={sentToday} today={today} yesterday={yesterday} />
      )}

      <div className='flex flex-col gap-2.5'>
        <Button
          size='lg'
          h={56}
          radius='xl'
          color='navy'
          fullWidth
          leftSection={<IconPlus size={20} aria-hidden />}
          disabled={!onNew}
          onClick={() => onNew?.()}
          className='text-lg'
        >
          {HOME_TEXT.newReport}
        </Button>
        <Button
          size='lg'
          h={50}
          radius='xl'
          variant='default'
          fullWidth
          disabled={!onNoWork}
          onClick={() => onNoWork?.()}
        >
          {HOME_TEXT.noWork}
        </Button>
      </div>

      {toCorrect.length > 0 && (
        <section
          aria-label={HOME_TEXT.toCorrect}
          className='flex flex-col gap-2'
        >
          <ListTitle>
            {HOME_TEXT.toCorrect} · {toCorrect.length}
          </ListTitle>
          {toCorrect.map((r) => (
            <CorrectCard
              key={r.id}
              report={r}
              today={today}
              yesterday={yesterday}
              onCorrect={() => onCorrect(r)}
            />
          ))}
        </section>
      )}

      <section aria-label={HOME_TEXT.mine} className='flex flex-col gap-2'>
        <ListTitle>{HOME_TEXT.mine}</ListTitle>
        <TCard>
          {list.length === 0 ? (
            <p className='text-sm text-secondary'>
              Ende nuk ke dërguar raporte.
            </p>
          ) : (
            <ul>
              {list.map((r) => (
                <MineRow
                  key={r.id}
                  report={r}
                  today={today}
                  yesterday={yesterday}
                />
              ))}
            </ul>
          )}
          {all && mine.isLoading && (
            <Skeleton height={48} radius={12} className='mt-2' />
          )}
          {(data.recentReports.length >= 5 || all) && (
            <button
              type='button'
              onClick={() => setAll((v) => !v)}
              className='mt-2 w-full border-t border-line pt-3 text-center text-sm font-bold text-navy-fg hover:underline'
            >
              {all ? HOME_TEXT.fewer : HOME_TEXT.all}
            </button>
          )}
        </TCard>
      </section>
    </div>
  );
};

export default ReporterHomeV2;
