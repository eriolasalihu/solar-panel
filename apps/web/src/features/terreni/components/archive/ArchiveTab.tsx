import { ActionIcon, Button, Select } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import {
  IconAlertTriangle,
  IconArrowRight,
  IconChevronLeft,
  IconChevronRight,
  IconFileTypePdf,
} from '@tabler/icons-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { cx, LoadState, SearchInput } from '@/components/common';
import { formatDay, formatTime } from '@/features/terreni/format';
import {
  useArchiveDay,
  useArchiveMonth,
  useArchiveSearch,
  useDownloadArchiveDayPdf,
  useTerreniMe,
} from '@/features/terreni/queries';
import type {
  ArchiveDay,
  ArchiveRow,
  ReportStatusLabel,
} from '@/features/terreni/shared';
import { terreniArchiveReportPath, terreniProjectPath } from '../../routes';
import { STATUS_LABEL } from '../report-sheet';
import { Chip, TCard } from '../ui';
import {
  addDaysIso,
  counterCards,
  longDay,
  missingText,
  monthGrid,
  monthOf,
  monthTitle,
  rowAside,
  shiftMonth,
} from './archiveText';

const LOAD_ERROR = 'Arkivi nuk u ngarkua. Provoni përsëri.';
const WEEKDAYS = ['Hë', 'Ma', 'Më', 'En', 'Pr', 'Sh', 'Di'];

/** A search is a report number or at least 2 letters. */
const searchable = (q: string) =>
  /^(?:nr\.?\s*)?\d{1,7}$/i.test(q.trim()) || q.trim().length >= 2;

// ---------- One report row ----------

const ArchiveRowItem = ({
  row,
  deadline,
  withDay = false,
}: {
  row: ArchiveRow;
  deadline: string;
  /** Search results come from any day: show it. */
  withDay?: boolean;
}) => {
  const status = STATUS_LABEL[row.statusLabel];
  const summary = [
    ...(row.isNoWork ? ['Ditë pa punë'] : row.lineLabels),
    row.photos ? `${row.photos} foto` : null,
  ].filter(Boolean);
  return (
    <li className='border-t border-line first:border-t-0'>
      <Link
        to={terreniArchiveReportPath(row.id, row.reportDate)}
        className='grid grid-cols-[64px_minmax(0,1fr)] gap-x-4 gap-y-2 px-5 py-3.5 transition-colors hover:bg-surface-hover md:grid-cols-[64px_minmax(0,1fr)_minmax(0,0.9fr)]'
      >
        <span className='min-w-0'>
          <b className='block text-[15px] tabular-nums text-default'>
            {formatTime(row.submittedAt)}
          </b>
          <span className='block text-xs tabular-nums text-secondary'>
            {row.reportNo !== null ? `nr. ${row.reportNo}` : '—'}
          </span>
          {withDay && (
            <span className='block text-xs tabular-nums text-secondary'>
              {formatDay(row.reportDate)}
            </span>
          )}
        </span>
        <span className='min-w-0'>
          {withDay && (
            <b className='mb-1 block truncate text-sm text-default'>
              {row.projectTitle}
            </b>
          )}
          <Chip tone='primary'>
            {row.phase.nr} {row.phase.shortTitle}
          </Chip>
          <span className='mt-1.5 block text-[13px] tabular-nums text-secondary'>
            {summary.join(' · ')}
          </span>
          {(row.hasProblem || row.problemLevel !== 'none') && (
            <span className='mt-1.5 block'>
              <Chip
                tone={row.problemLevel === 'blocking' ? 'danger' : 'warning'}
                icon={IconAlertTriangle}
              >
                {row.problemLevel === 'blocking'
                  ? 'Problem që ndalon punën'
                  : 'Problem'}
              </Chip>
            </span>
          )}
        </span>
        <span className='col-start-2 min-w-0 md:col-start-3'>
          <Chip tone={status.tone}>{status.label}</Chip>
          <span className='mt-1.5 block text-xs text-secondary'>
            {rowAside(row, deadline)}
          </span>
        </span>
      </Link>
    </li>
  );
};

// ---------- The month calendar ----------

const MonthCalendar = ({
  month,
  date,
  today,
  onMonth,
  onDate,
}: {
  month: string;
  date: string;
  today: string;
  onMonth: (month: string) => void;
  onDate: (date: string) => void;
}) => {
  const data = useArchiveMonth(month);
  const days = new Map((data.data?.days ?? []).map((d) => [d.date, d]));
  return (
    <TCard as='section' aria-label='Kalendari i raporteve'>
      <div className='flex items-center justify-between gap-2'>
        <h2 className='text-[15.5px] font-bold text-default'>
          {monthTitle(month)}
        </h2>
        <span className='flex gap-1.5'>
          <ActionIcon
            variant='default'
            radius='xl'
            size='lg'
            aria-label='Muaji i kaluar'
            onClick={() => onMonth(shiftMonth(month, -1))}
          >
            <IconChevronLeft size={16} aria-hidden />
          </ActionIcon>
          <ActionIcon
            variant='default'
            radius='xl'
            size='lg'
            aria-label='Muaji tjetër'
            onClick={() => onMonth(shiftMonth(month, 1))}
          >
            <IconChevronRight size={16} aria-hidden />
          </ActionIcon>
        </span>
      </div>
      <table className='mt-3 w-full table-fixed border-separate border-spacing-1 text-center'>
        <thead>
          <tr>
            {WEEKDAYS.map((w) => (
              <th
                key={w}
                scope='col'
                className='text-[11px] font-semibold text-secondary'
              >
                {w}
              </th>
            ))}
          </tr>
        </thead>
        <tbody aria-busy={data.isLoading || undefined}>
          {monthGrid(month).map((week, i) => (
            <tr key={i}>
              {week.map((d, j) => {
                if (!d) return <td key={j} />;
                const info = days.get(d);
                const count = info?.reports ?? 0;
                const selected = d === date;
                const isToday = d === today;
                const future = Boolean(today) && d > today;
                return (
                  <td key={j} className='p-0'>
                    <button
                      type='button'
                      disabled={future}
                      onClick={() => onDate(d)}
                      aria-pressed={selected}
                      aria-label={`${formatDay(d)}: ${count} ${count === 1 ? 'raport' : 'raporte'}${info?.flagged ? ', me problem ose të kthyer' : ''}`}
                      className={cx(
                        'relative flex h-10 w-full flex-col items-center justify-center rounded-[10px] text-[13px] font-bold tabular-nums leading-none transition-colors',
                        selected
                          ? 'bg-navy-fg text-canvas'
                          : count
                            ? 'bg-primary-soft text-default hover:brightness-95'
                            : 'text-secondary hover:bg-surface-hover',
                        isToday &&
                          !selected &&
                          'ring-2 ring-inset ring-navy-fg',
                        future &&
                          'cursor-default opacity-50 hover:bg-transparent',
                      )}
                    >
                      {Number(d.slice(8))}
                      {count > 0 && (
                        <span
                          className={cx(
                            'mt-0.5 text-[10px] font-semibold',
                            selected ? 'text-canvas/80' : 'text-secondary',
                          )}
                        >
                          {count}
                        </span>
                      )}
                      {info?.flagged && (
                        <span
                          aria-hidden
                          className='absolute right-1 top-1 h-[7px] w-[7px] rounded-full bg-warning-solid ring-1 ring-surface'
                        />
                      )}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className='mt-3 flex flex-col gap-1.5 text-xs text-secondary'>
        <li className='flex items-center gap-2'>
          <span aria-hidden className='h-3 w-3 rounded-[4px] bg-primary-soft' />
          numri poshtë datës = raporte atë ditë
        </li>
        <li className='flex items-center gap-2'>
          <span
            aria-hidden
            className='h-[9px] w-[9px] rounded-full bg-warning-solid'
          />
          ka raport të kthyer ose problem
        </li>
        <li className='flex items-center gap-2'>
          <span
            aria-hidden
            className='h-3 w-3 rounded-[4px] ring-2 ring-inset ring-navy-fg'
          />
          sot
        </li>
      </ul>
    </TCard>
  );
};

// ---------- "Rregulli i raportit" ----------

const RuleCard = ({ deadline }: { deadline: string }) => (
  <TCard as='section' aria-label='Rregulli i raportit'>
    <h2 className='text-[15.5px] font-bold text-default'>
      Rregulli i raportit
    </h2>
    <ol className='mt-3 flex flex-col gap-3 text-[13px] text-default'>
      {[
        <>
          <b>Raportuesi dërgon</b> nga terreni deri në {deadline}: sasia, vendi,
          fotot.
        </>,
        <>
          <b>Inxhinieri shqyrton:</b> miraton, miraton me korrigjim ose e kthen.
        </>,
        <>
          <b>Raporti mbyllet</b> dhe ruhet këtu me numër të përhershëm.
        </>,
      ].map((step, i) => (
        <li key={i} className='flex items-start gap-3'>
          <span
            aria-hidden
            className='flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xs font-bold text-default'
          >
            {i + 1}
          </span>
          <span className='pt-0.5'>{step}</span>
        </li>
      ))}
    </ol>
    <p className='mt-4 border-t border-line pt-3 text-xs text-secondary'>
      Raporti i mbyllur nuk ndryshohet më. Edhe raportet e kthyera ruhen;
      korrigjimi vjen si raport i ri që e zëvendëson të vjetrin.
    </p>
  </TCard>
);

// ---------- The day ----------

type StatusFilter = 'te-gjitha' | ReportStatusLabel;

const DayBody = ({
  day,
  project,
  phase,
  status,
  onlyProblems,
}: {
  day: ArchiveDay;
  project: string | null;
  phase: string | null;
  status: StatusFilter;
  onlyProblems: boolean;
}) => {
  const keep = (r: ArchiveRow) =>
    (!project || String(r.projectId) === project) &&
    (!phase || r.phase.nr.split('.')[0] === phase) &&
    (status === 'te-gjitha' || r.statusLabel === status) &&
    (!onlyProblems ||
      r.hasProblem ||
      r.problemLevel !== 'none' ||
      r.statusLabel === 'kthyer');
  const filtering =
    Boolean(project || phase) || status !== 'te-gjitha' || onlyProblems;
  const groups = day.projects
    .map((g) => ({ ...g, reports: g.reports.filter(keep) }))
    .filter((g) => g.reports.length > 0);
  const missing = day.missing.filter(
    (m) => !project || String(m.projectId) === project,
  );
  const showMissing = missing.length > 0 && !(filtering && !project);
  return (
    <TCard padding={false} as='section' aria-label='Raportet e ditës'>
      {groups.length === 0 && (
        <p className='px-5 py-6 text-sm text-secondary'>
          {filtering
            ? 'Asnjë raport nën këtë filtër.'
            : day.date === day.today
              ? 'Ende asnjë raport pune sot.'
              : 'Asnjë raport pune këtë ditë.'}
        </p>
      )}
      {groups.map((g) => (
        <div key={g.id} className='border-b border-line last:border-b-0'>
          <div className='flex flex-wrap items-center justify-between gap-2 bg-surface-muted/60 px-5 py-3'>
            <span className='flex min-w-0 flex-wrap items-center gap-2'>
              <b className='min-w-0 text-[15px] text-default'>
                {g.title}
                {g.capacityLabel ? `, ${g.capacityLabel}` : ''}
              </b>
              <Chip tone='default'>{g.mountTypeLabel}</Chip>
            </span>
            <Link
              to={terreniProjectPath(g.id, { tab: 'raportet' })}
              className='inline-flex items-center gap-1 text-[13px] font-bold text-navy-fg hover:underline'
            >
              Hap projektin <IconArrowRight size={14} aria-hidden />
            </Link>
          </div>
          <ul>
            {g.reports.map((r) => (
              <ArchiveRowItem key={r.id} row={r} deadline={day.deadline} />
            ))}
          </ul>
        </div>
      ))}
      {showMissing && (
        <div className='border-t border-line px-5 py-4'>
          <h3 className='text-xs font-bold uppercase tracking-wide text-secondary'>
            Pa raport pune këtë ditë · {missing.length}
          </h3>
          <ul className='mt-2 flex flex-col gap-2'>
            {missing.map((m) => (
              <li
                key={`${m.projectId}-${m.kind}`}
                className='flex items-center justify-between gap-3 rounded-[12px] bg-surface-muted px-4 py-3'
              >
                <span className='min-w-0'>
                  <b className='block text-sm text-default'>{m.title}</b>
                  <span className='block text-xs text-secondary'>
                    {missingText(m, day.deadline, day.date, day.today)}
                  </span>
                </span>
                {m.kind === 'pa_pune' && m.report ? (
                  <Link
                    to={terreniArchiveReportPath(m.report.id, day.date)}
                    className='shrink-0'
                  >
                    <Chip tone='default'>Ditë pa punë</Chip>
                  </Link>
                ) : (
                  <Chip tone={m.beforeDeadline ? 'soft' : 'danger'}>
                    {m.beforeDeadline ? 'Pritet' : 'Pa raport'}
                  </Chip>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </TCard>
  );
};

/**
 * "Arkivi i raporteve" (SPEC §6.3, canvas p. 4): every report by its work
 * day — the day's counters, its reports grouped by project, the projects
 * without a work report; the month's calendar beside it; a search by
 * number or by words of the note across every day.
 */
const ArchiveTab = ({
  date,
  today,
  onDate,
}: {
  /** The open day ("2026-11-23"). */
  date: string;
  today: string;
  onDate: (date: string) => void;
}) => {
  const [month, setMonth] = useState(monthOf(date));
  const [shownFor, setShownFor] = useState(date);
  if (shownFor !== date) {
    // A new day from outside (‹ ›, Sot, the URL): the calendar follows it.
    setShownFor(date);
    setMonth(monthOf(date));
  }
  const [q, setQ] = useState('');
  const [debounced] = useDebouncedValue(q.trim(), 300);
  const searching = searchable(debounced);
  const [project, setProject] = useState<string | null>(null);
  const [phase, setPhase] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusFilter>('te-gjitha');
  const [onlyProblems, setOnlyProblems] = useState(false);
  const day = useArchiveDay(date);
  const search = useArchiveSearch(debounced, searching);
  const dayPdf = useDownloadArchiveDayPdf();
  // SPEC §7: logistics reads the archive but does not export it.
  const canExport = Boolean(useTerreniMe().data?.capabilities.review);
  const data = day.data?.date === date ? day.data : undefined;
  const rows = data?.projects.flatMap((p) => p.reports) ?? [];
  const deadline = data?.deadline ?? day.data?.deadline ?? '17:00';

  const projectOptions = [
    ...new Map(
      [
        ...(data?.projects ?? []).map((p) => [String(p.id), p.title] as const),
        ...(data?.missing ?? []).map(
          (m) => [String(m.projectId), m.title] as const,
        ),
      ].map(([v, l]) => [v, l]),
    ).entries(),
  ].map(([value, label]) => ({ value, label }));
  const phaseOptions = [
    ...new Map(
      rows.map((r) => {
        const nr = r.phase.nr.split('.')[0]!;
        return [nr, `Faza ${nr}`] as const;
      }),
    ).entries(),
  ]
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([value, label]) => ({ value, label }));

  return (
    <div className='grid items-start gap-[18px] xl:grid-cols-[minmax(0,1fr)_320px]'>
      <div className='flex min-w-0 flex-col gap-[18px]'>
        <TCard as='section' aria-label='Dita e punës'>
          <div className='flex flex-wrap items-center gap-2.5'>
            <ActionIcon
              variant='default'
              radius='xl'
              size='lg'
              aria-label='Dita e kaluar'
              onClick={() => onDate(addDaysIso(date, -1))}
            >
              <IconChevronLeft size={16} aria-hidden />
            </ActionIcon>
            <div className='min-w-0'>
              <div className='text-[11px] font-bold uppercase tracking-wide text-secondary'>
                Dita e punës
              </div>
              <h2 className='text-lg font-extrabold text-default sm:text-xl'>
                {longDay(date)}
              </h2>
            </div>
            <ActionIcon
              variant='default'
              radius='xl'
              size='lg'
              aria-label='Dita tjetër'
              disabled={Boolean(today) && date >= today}
              onClick={() => onDate(addDaysIso(date, 1))}
            >
              <IconChevronRight size={16} aria-hidden />
            </ActionIcon>
            <Button
              variant='default'
              radius='xl'
              size='xs'
              disabled={date === today}
              onClick={() => onDate(today)}
            >
              Sot
            </Button>
            {canExport && (
              <Button
                variant='default'
                radius='xl'
                size='xs'
                className='ml-auto'
                leftSection={<IconFileTypePdf size={14} aria-hidden />}
                loading={dayPdf.isPending}
                disabled={!data}
                onClick={() => dayPdf.mutate(date)}
              >
                <span className='max-sm:hidden'>Shkarko ditën (PDF)</span>
                <span className='sm:hidden' aria-hidden>
                  PDF
                </span>
              </Button>
            )}
          </div>

          <div className='mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4'>
            {counterCards(
              data?.counters ?? {
                reports: 0,
                projects: 0,
                approved: 0,
                returned: 0,
                waiting: 0,
                missing: 0,
              },
            ).map((c) => (
              <div
                key={c.label}
                className='rounded-[14px] bg-surface-muted px-3.5 py-3'
              >
                <b className='block text-xl tabular-nums text-default'>
                  {data ? c.value : '—'}
                </b>
                <span className='block text-xs text-secondary'>{c.label}</span>
              </div>
            ))}
          </div>

          <div className='mt-4 flex flex-wrap items-center gap-2'>
            <SearchInput
              value={q}
              onChange={setQ}
              label='Kërko në arkiv'
              placeholder='Nr. i raportit ose fjalë nga shënimi'
              className='w-full md:min-w-[200px] md:flex-1'
            />
            {!searching && (
              <>
                <Select
                  aria-label='Projekti'
                  placeholder='Të gjitha projektet'
                  data={projectOptions}
                  value={project}
                  onChange={setProject}
                  clearable
                  radius='xl'
                  size='sm'
                  className='w-full sm:w-[178px]'
                  comboboxProps={{ withinPortal: true }}
                />
                <Select
                  aria-label='Faza'
                  placeholder='Të gjitha fazat'
                  data={phaseOptions}
                  value={phase}
                  onChange={setPhase}
                  clearable
                  radius='xl'
                  size='sm'
                  className='w-[calc(50%-4px)] sm:w-[150px]'
                />
                <Select
                  aria-label='Statusi'
                  data={[
                    { value: 'te-gjitha', label: 'Çdo status' },
                    ...(Object.keys(STATUS_LABEL) as ReportStatusLabel[]).map(
                      (s) => ({ value: s, label: STATUS_LABEL[s].label }),
                    ),
                  ]}
                  value={status}
                  onChange={(v) =>
                    setStatus((v as StatusFilter) ?? 'te-gjitha')
                  }
                  allowDeselect={false}
                  radius='xl'
                  size='sm'
                  className='w-[calc(50%-4px)] sm:w-[128px]'
                />
                <Button
                  variant={onlyProblems ? 'filled' : 'default'}
                  radius='xl'
                  size='sm'
                  aria-pressed={onlyProblems}
                  onClick={() => setOnlyProblems((v) => !v)}
                >
                  Vetëm me problem
                </Button>
              </>
            )}
          </div>
        </TCard>

        {searching ? (
          <LoadState
            loading={search.isLoading}
            error={search.isError ? LOAD_ERROR : null}
            rows={3}
            empty={null}
          >
            <TCard
              padding={false}
              as='section'
              aria-label='Rezultatet e kërkimit'
            >
              <div className='flex items-center justify-between gap-3 px-5 py-3'>
                <b className='text-sm text-default'>
                  {search.data
                    ? `${search.data.rows.length}${search.data.truncated ? '+' : ''} ${search.data.rows.length === 1 ? 'raport' : 'raporte'} për «${search.data.q}»`
                    : 'Duke kërkuar…'}
                </b>
                <Button variant='subtle' size='xs' onClick={() => setQ('')}>
                  Kthehu te dita
                </Button>
              </div>
              {search.data && search.data.rows.length === 0 ? (
                <p className='border-t border-line px-5 py-6 text-sm text-secondary'>
                  Asnjë raport me këtë numër ose këto fjalë.
                </p>
              ) : (
                <ul className='border-t border-line'>
                  {(search.data?.rows ?? []).map((r) => (
                    <ArchiveRowItem
                      key={r.id}
                      row={r}
                      deadline={deadline}
                      withDay
                    />
                  ))}
                </ul>
              )}
              {search.data?.truncated && (
                <p className='border-t border-line px-5 py-3 text-xs text-secondary'>
                  Shfaqen 50 të parët. Shkruaj më shumë fjalë për ta ngushtuar.
                </p>
              )}
            </TCard>
          </LoadState>
        ) : (
          <LoadState
            loading={!data && day.isLoading}
            error={day.isError ? LOAD_ERROR : null}
            rows={4}
            empty={null}
          >
            {data && (
              <DayBody
                day={data}
                project={project}
                phase={phase}
                status={status}
                onlyProblems={onlyProblems}
              />
            )}
          </LoadState>
        )}
      </div>

      <div className='flex flex-col gap-[18px]'>
        <MonthCalendar
          month={month}
          date={date}
          today={today}
          onMonth={setMonth}
          onDate={onDate}
        />
        <RuleCard deadline={deadline} />
      </div>
    </div>
  );
};

export default ArchiveTab;
