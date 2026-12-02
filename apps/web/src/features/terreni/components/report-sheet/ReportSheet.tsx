import {
  IconAlertTriangle,
  IconCamera,
  IconCheck,
  IconCircleCheck,
  IconExclamationMark,
  IconX,
} from '@tabler/icons-react';
import { Button } from '@mantine/core';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cx } from '@/components/common';
import {
  dayOfInstant,
  formatDay,
  formatDayTime,
  formatPct,
  formatQty,
  formatTime,
  formatWaited,
  formatWorkDay,
  isoWeek,
} from '@/features/terreni/format';
import {
  stepTag,
  unitDisplay,
  type AutoCheck,
  type LineCorrectionInput,
  type ReportSheet as ReportSheetData,
  type ReportSheetStep,
  type SheetFlowStep,
  type SheetUnitCell,
  type SheetUnitGrid,
  type UnitKind,
} from '@/features/terreni/shared';
import { terreniReviewPath } from '../../routes';
import { photoSrc } from '../ReportRow';
import { Banner, Chip, Eyebrow } from '../ui';
import CorrectionEditor from './CorrectionEditor';
import { pendingOf, reportsText, type Corrections } from './corrections';
import {
  CHECK_TITLE,
  checksHeading,
  crewLabel,
  decidedLabel,
  NO_WORK_REASON,
  PROBLEM_LABEL,
  sortChecks,
  STATUS_LABEL,
} from './sheetText';

/**
 * Raporti nga terreni v2 — one report as a sheet (SPEC §6.2, canvas p. 1
 * and 3): the status line and the four cards, the automatic checks, the
 * work per sub-phase (before → this report → corrected away), where on
 * the site it was done, the photos with their sub-phase and unit, the
 * note, and the report's way from the field to the decision.
 *
 * Presentational: the review drawer adds its footer, the archive and the
 * PDF will reuse it as it is.
 */

// ---------- small helpers ----------

/** 3 -> "3", 12.5 -> "12,5", 0.25 -> "0,25" */
const qty = (n: number) =>
  formatQty(n, Number.isInteger(n) ? 0 : Number.isInteger(n * 10) ? 1 : 2);

const unitText = (kind: UnitKind | null, label: string) =>
  kind ? unitDisplay(kind, label) : label;

/** "15:42" on the work day itself, "25 nën, 08:10" on another day. */
const flowTime = (instant: string, reportDate: string) => {
  const at = formatDayTime(instant);
  return at.startsWith(`${formatDay(reportDate)},`) ? formatTime(instant) : at;
};

const Section = ({
  title,
  aside,
  children,
  className,
}: {
  title: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) => (
  <section className={cx('border-t border-line pt-4', className)}>
    <div className='mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1'>
      <Eyebrow>{title}</Eyebrow>
      {aside && <div className='text-xs text-tertiary'>{aside}</div>}
    </div>
    {children}
  </section>
);

// ---------- 1. Koka ----------

const StatCard = ({
  label,
  value,
  sub,
  valueClass,
}: {
  label: string;
  value: ReactNode;
  sub: ReactNode;
  valueClass?: string;
}) => (
  <div className='min-w-0 rounded-xl bg-surface-muted px-3 py-2.5'>
    <div className='text-[10.5px] font-semibold uppercase tracking-[0.08em] text-tertiary'>
      {label}
    </div>
    <div
      className={cx(
        'mt-1 truncate text-[15px] font-bold tabular-nums text-default',
        valueClass,
      )}
    >
      {value}
    </div>
    <div className='truncate text-xs text-secondary'>{sub}</div>
  </div>
);

const StatusLine = ({ sheet, now }: { sheet: ReportSheetData; now: Date }) => {
  const { report } = sheet;
  const status = STATUS_LABEL[sheet.statusLabel];
  return (
    <div className='flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-secondary'>
      <Chip tone={status.tone}>{status.label}</Chip>
      <span>
        {[
          report.status === 'SENT'
            ? `pret ${formatWaited(report.submittedAt, now)}`
            : report.reviewedAt
              ? `${report.reviewedBy ? `${report.reviewedBy.fullName} · ` : ''}${formatDayTime(report.reviewedAt)}`
              : null,
          `dërgoi ${report.reporter.fullName} (${report.reporter.roleLabel})`,
        ]
          .filter(Boolean)
          .join(' · ')}
      </span>
    </div>
  );
};

const HeaderCards = ({ sheet }: { sheet: ReportSheetData }) => {
  const { report, phaseProgress: progress } = sheet;
  const year = report.reportDate.slice(0, 4);
  return (
    <div className='grid grid-cols-2 gap-2 sm:grid-cols-4'>
      <StatCard
        label='Dita e punës'
        value={formatWorkDay(report.reportDate)}
        sub={`${year} · java ${isoWeek(report.reportDate)}`}
      />
      <StatCard
        label='Dërguar'
        value={`${sheet.submittedTime} · ${sheet.onTime ? 'në kohë' : 'me vonesë'}`}
        valueClass={sheet.onTime ? undefined : 'text-warning-fg'}
        sub={`afati ditor ${sheet.deadline}`}
      />
      <StatCard
        label='Ekipi'
        value={sheet.crewCount !== null ? crewLabel(sheet.crewCount) : '—'}
        sub={sheet.crewCount !== null ? 'në punë atë ditë' : 'pa shënuar'}
      />
      <StatCard
        label='Progresi i fazës'
        value={
          progress
            ? sheet.isNoWork
              ? formatPct(progress.pctAfter)
              : `${formatPct(progress.pctBefore)} → ${formatPct(progress.pctAfter)}`
            : '—'
        }
        sub={
          progress
            ? sheet.isNoWork
              ? 'pa ndryshim · ditë pa punë'
              : progress.target !== null
                ? `${qty(progress.doneAfter)} nga ${qty(progress.target)}${progress.unitLabel ? ` ${progress.unitLabel}` : ''}`
                : 'pa objektiv sasie'
            : report.status === 'REJECTED'
              ? 'nuk hyri në fazë'
              : 'pa të dhëna'
        }
      />
    </div>
  );
};

// ---------- 2. Kontrolli automatik ----------

const CHECK_ICON = {
  ok: { icon: IconCheck, box: 'bg-success-soft text-success-fg' },
  warn: { icon: IconExclamationMark, box: 'bg-warning-soft text-warning-fg' },
  block: { icon: IconX, box: 'bg-danger-soft text-danger-fg' },
} as const;

const HEAD_TONE = {
  good: 'bg-success-soft text-success-fg',
  warn: 'bg-warning-soft text-warning-fg',
  bad: 'bg-danger-soft text-danger-fg',
} as const;

const CheckItem = ({ check }: { check: AutoCheck }) => {
  const { icon: Icon, box } = CHECK_ICON[check.level];
  return (
    <li className='flex items-start gap-2.5 bg-surface px-4 py-3'>
      <span
        className={cx(
          'mt-px flex size-5 shrink-0 items-center justify-center rounded-full',
          box,
        )}
      >
        <Icon size={13} stroke={2.5} aria-hidden />
      </span>
      <span className='min-w-0'>
        <span className='block text-sm font-semibold text-default'>
          {CHECK_TITLE[check.code]}
        </span>
        <span className='block text-[13px] leading-snug text-secondary'>
          {check.message}
        </span>
      </span>
    </li>
  );
};

const ChecksPanel = ({ sheet }: { sheet: ReportSheetData }) => {
  if (!sheet.checks) {
    return (
      <div className='rounded-xl border border-dashed border-line-strong px-4 py-3 text-sm text-secondary'>
        Ky raport është dërguar para kontrolleve automatike.
      </div>
    );
  }
  const checks = sortChecks(sheet.checks);
  const head = checksHeading(checks, sheet.report.status !== 'SENT');
  return (
    <div className='overflow-hidden rounded-xl ring-1 ring-line'>
      <div
        className={cx(
          'flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2.5',
          HEAD_TONE[head.tone],
        )}
      >
        <span className='flex items-center gap-2 text-sm font-bold'>
          {head.tone === 'good' ? (
            <IconCircleCheck size={17} aria-hidden />
          ) : (
            <IconAlertTriangle size={17} aria-hidden />
          )}
          {head.title}
        </span>
        <span className='text-xs font-semibold'>{head.summary}</span>
      </div>
      <ul className='grid gap-px border-t border-line bg-line sm:grid-cols-3'>
        {checks.map((check) => (
          <CheckItem key={check.code} check={check} />
        ))}
      </ul>
    </div>
  );
};

// ---------- 3. Puna e raportuar ----------

/** before (grey) → this report (navy) → corrected away (amber), of the target. */
const StepBar = ({ step }: { step: ReportSheetStep }) => {
  if (step.target === null || step.target <= 0 || step.before === null) {
    return null;
  }
  const target = step.target;
  const before = Math.min(step.before, target);
  const after = Math.min(Math.max(step.after ?? before, before), target);
  const away =
    step.accepted !== null ? Math.max(0, step.reported - step.accepted) : 0;
  const pct = (n: number) => `${(Math.max(0, n) / target) * 100}%`;
  const awayWidth = Math.min(away, target - after);
  return (
    <div className='mt-2.5 flex items-center gap-3'>
      <span
        className='flex h-[7px] flex-1 overflow-hidden rounded-full bg-line'
        aria-hidden
      >
        <span className='bg-navy-fg/35' style={{ width: pct(before) }} />
        <span className='bg-navy-fg' style={{ width: pct(after - before) }} />
        {awayWidth > 0 && (
          <span
            className='bg-warning-solid'
            style={{ width: pct(awayWidth) }}
          />
        )}
      </span>
      <span className='shrink-0 text-xs tabular-nums text-secondary'>
        <b className='text-default'>
          {qty(step.before)} → {qty(step.after ?? step.before)}
        </b>{' '}
        nga {qty(target)}
      </span>
    </div>
  );
};

/** The review drawer's hold on a waiting report's corrections. */
export interface SheetCorrecting {
  corrections: Corrections;
  /** Replaces the corrections of these lines (empty list: removes them). */
  onChange: (lineIds: number[], next: LineCorrectionInput[]) => void;
}

const StepRow = ({
  step,
  decided,
  isToday,
  correcting,
}: {
  step: ReportSheetStep;
  decided: boolean;
  /** The work day is today ("nuk u raportua sot"). */
  isToday: boolean;
  /** Set when the reader may correct this waiting report. */
  correcting?: SheetCorrecting;
}) => {
  const [editing, setEditing] = useState(false);
  const [kept, setKept] = useState(false);
  const title = (
    <span className='min-w-0 text-[15px] font-bold leading-snug text-default'>
      {step.nr && <span className='text-primary-fg'>{step.nr} </span>}
      {step.title}
    </span>
  );
  if (!step.inReport) {
    return (
      <li className='flex items-baseline justify-between gap-3 py-3.5'>
        <span className='min-w-0 text-[15px] font-semibold text-secondary'>
          {step.nr && `${step.nr} `}
          {step.title}
        </span>
        <span className='shrink-0 text-xs text-tertiary'>
          {isToday ? 'nuk u raportua sot' : 'nuk u raportua atë ditë'}
        </span>
      </li>
    );
  }
  if (step.kind === 'check') {
    return (
      <li className='flex items-center justify-between gap-3 py-3.5'>
        {title}
        {step.checkDone ? (
          <Chip tone='success' icon={IconCheck}>
            u shënua kryer
          </Chip>
        ) : (
          <span className='text-xs text-tertiary'>pa shënuar</span>
        )}
      </li>
    );
  }
  const repeated = new Set(step.repeatedUnits);
  const editable = Boolean(correcting) && !decided && step.lines.length > 0;
  const lineIds = step.lines.map((l) => l.id);
  const pending = editable ? pendingOf(step, correcting!.corrections) : null;
  const corrected = step.accepted !== null || pending !== null;
  const accepted = pending ? pending.accepted : step.accepted;
  const reason = pending ? pending.reason : step.correctionReason;
  const shown = corrected ? (accepted as number) : step.reported;
  const keptUnits = pending ? new Set(pending.units) : null;
  const repeatedNames = [...repeated]
    .map((u) => unitText(step.unitKind, u))
    .join(', ');
  return (
    <li className='py-3.5'>
      <div className='flex items-start justify-between gap-3'>
        <div className='min-w-0'>
          {title}
          {step.units.length > 0 && (
            <div className='mt-1.5 flex flex-wrap gap-1.5'>
              {step.units.map((u) =>
                keptUnits && !keptUnits.has(u) ? (
                  <span
                    key={u}
                    className='rounded-md bg-surface-muted px-2 py-0.5 text-xs font-semibold text-tertiary line-through'
                  >
                    {unitText(step.unitKind, u)}
                  </span>
                ) : repeated.has(u) ? (
                  <span
                    key={u}
                    className='rounded-md bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning-fg'
                  >
                    {unitText(step.unitKind, u)} · i përsëritur
                  </span>
                ) : (
                  <span
                    key={u}
                    className='rounded-md bg-surface-muted px-2 py-0.5 text-xs font-semibold text-default'
                  >
                    {unitText(step.unitKind, u)}
                  </span>
                ),
              )}
            </div>
          )}
        </div>
        <div className='shrink-0 text-right'>
          <div className='text-2xl font-extrabold leading-none tabular-nums text-default'>
            +{qty(shown)}
          </div>
          {corrected ? (
            <div className='mt-1 text-xs font-semibold text-warning-fg'>
              raportuar {qty(step.reported)}
            </div>
          ) : (
            step.unitWord && (
              <div className='mt-1 text-xs text-secondary'>{step.unitWord}</div>
            )
          )}
        </div>
      </div>
      <StepBar
        step={
          pending && step.before !== null
            ? { ...step, after: step.before + pending.accepted }
            : step
        }
      />
      {corrected && !editing && (
        <Banner tone='warn' icon={null} className='mt-3'>
          <b>
            Korrigjim{pending ? ' (pa ruajtur ende)' : ''}: raportuar{' '}
            {qty(step.reported)}, pranuar {qty(accepted as number)}.
          </b>{' '}
          {reason}
          {pending && (
            <span className='mt-2 flex flex-wrap gap-2'>
              <Button
                size='compact-xs'
                variant='default'
                onClick={() => setEditing(true)}
              >
                Ndrysho
              </Button>
              <Button
                size='compact-xs'
                variant='subtle'
                onClick={() => correcting!.onChange(lineIds, [])}
              >
                Hiq korrigjimin
              </Button>
            </span>
          )}
        </Banner>
      )}
      {!corrected && !decided && repeated.size > 0 && !editing && (
        <Banner tone='warn' icon={null} className='mt-3'>
          <span className='flex flex-wrap items-center gap-x-3 gap-y-2'>
            <span className='min-w-0 flex-1 basis-60'>
              <b>
                {repeatedNames}{' '}
                {repeated.size === 1 ? 'është pranuar' : 'janë pranuar'} më parë
                {step.repeatedIn.length
                  ? ` ${reportsText(step.repeatedIn)}`
                  : ''}
                .
              </b>{' '}
              {!(editable && step.proposal && !kept) &&
                (kept
                  ? `Mbajtur ${qty(step.reported)} siç u raportua.`
                  : 'Shiko kontrollin «Vendi» para miratimit.')}
            </span>
            {editable && step.proposal && !kept && (
              <span className='flex shrink-0 gap-2'>
                <Button
                  size='compact-sm'
                  onClick={() =>
                    correcting!.onChange(lineIds, step.proposal!.corrections)
                  }
                >
                  Prano {qty(step.proposal.accepted)}
                </Button>
                <Button
                  size='compact-sm'
                  variant='default'
                  onClick={() => setKept(true)}
                >
                  Mbaj {qty(step.reported)}
                </Button>
              </span>
            )}
          </span>
        </Banner>
      )}
      {editable && editing && (
        <CorrectionEditor
          step={step}
          corrections={correcting!.corrections}
          onCancel={() => setEditing(false)}
          onSave={(next) => {
            correcting!.onChange(lineIds, next);
            setEditing(false);
          }}
        />
      )}
      {editable && !editing && !pending && (
        <button
          type='button'
          className='mt-2 text-xs font-semibold text-primary-fg hover:underline'
          onClick={() => setEditing(true)}
        >
          Korrigjo sasinë
        </button>
      )}
    </li>
  );
};

// ---------- 4. Ku u punua ----------

const CELL: Record<SheetUnitCell['state'], string> = {
  full: 'bg-navy-fg/35 text-default',
  partial: 'bg-primary-soft text-primary-fg',
  this: 'bg-navy-fg text-canvas',
  none: 'bg-surface-muted text-tertiary',
};

const CELL_TITLE: Record<SheetUnitCell['state'], string> = {
  full: 'kryer më parë',
  partial: 'pjesërisht më parë',
  this: 'ky raport',
  none: 'pa filluar',
};

const LegendDot = ({
  className,
  label,
}: {
  className: string;
  label: string;
}) => (
  <span className='inline-flex items-center gap-1.5'>
    <span className={cx('size-2.5 rounded-[3px]', className)} aria-hidden />
    {label}
  </span>
);

/** Roof strings repeat S01… on every inverter: one row per inverter. */
const gridRows = (grid: SheetUnitGrid) => {
  if (grid.kind !== 'string') return [{ label: null, cells: grid.cells }];
  const rows: { label: string | null; cells: SheetUnitCell[] }[] = [];
  for (const cell of grid.cells) {
    const label = /^(INV\d+)-/.exec(cell.label)?.[1] ?? null;
    const last = rows[rows.length - 1];
    if (last && last.label === label) {
      last.cells.push(cell);
    } else {
      rows.push({ label, cells: [cell] });
    }
  }
  return rows;
};

const UnitCells = ({
  grid,
  cells,
  label,
}: {
  grid: SheetUnitGrid;
  cells: SheetUnitCell[];
  label?: string;
}) => (
  <ul className='flex flex-wrap gap-1.5' aria-label={label}>
    {cells.map((cell) => (
      <li
        key={cell.label}
        title={`${unitDisplay(grid.kind, cell.label)} · ${
          cell.flagged ? 'për t’u parë' : CELL_TITLE[cell.state]
        }`}
        className={cx(
          'flex h-8 min-w-10 items-center justify-center rounded-lg px-1.5 text-xs font-bold tabular-nums',
          CELL[cell.state],
          cell.flagged &&
            'ring-2 ring-warning-solid ring-offset-1 ring-offset-surface',
        )}
      >
        <span className='sr-only'>
          {unitDisplay(grid.kind, cell.label)},{' '}
          {cell.flagged ? 'për t’u parë' : CELL_TITLE[cell.state]}
        </span>
        <span aria-hidden>{cell.short}</span>
      </li>
    ))}
  </ul>
);

const UnitGrid = ({
  grid,
  tags,
}: {
  grid: SheetUnitGrid;
  /** "AC", "DC" of the counted sub-phases (canvas p. 1: "AC + DC më parë"). */
  tags: string[];
}) => {
  const twoParts = tags.length >= 2;
  const fullLabel = twoParts ? `${tags.join(' + ')} më parë` : 'kryer më parë';
  const partialLabel = twoParts
    ? `vetëm ${tags.join(' ose ')}`
    : 'pjesërisht më parë';
  const states = new Set(grid.cells.map((c) => c.state));
  const flagged = grid.cells.some((c) => c.flagged);
  const rows = gridRows(grid);
  return (
    <Section title={`Ku u punua · ${grid.cells.length} ${grid.noun}`}>
      {rows.length === 1 ? (
        <UnitCells grid={grid} cells={grid.cells} />
      ) : (
        <div className='flex flex-col gap-1.5'>
          {rows.map((row, i) => (
            <div key={row.label ?? i} className='flex items-start gap-2'>
              <span className='w-10 shrink-0 pt-2 text-[11px] font-semibold text-tertiary'>
                {row.label ?? '—'}
              </span>
              <UnitCells
                grid={grid}
                cells={row.cells}
                label={row.label ?? undefined}
              />
            </div>
          ))}
        </div>
      )}
      <div className='mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-secondary'>
        {states.has('full') && (
          <LegendDot className={CELL.full} label={fullLabel} />
        )}
        {states.has('partial') && (
          <LegendDot className={CELL.partial} label={partialLabel} />
        )}
        {states.has('this') && (
          <LegendDot className={CELL.this} label='ky raport' />
        )}
        {flagged && (
          <LegendDot
            className='bg-navy-fg ring-2 ring-warning-solid'
            label='për t’u parë'
          />
        )}
        <LegendDot
          className='bg-surface-muted ring-1 ring-line-strong'
          label='pa filluar'
        />
      </div>
      {grid.unplacedBefore > 0 && (
        <p className='mt-2 text-xs text-tertiary'>
          Edhe {qty(grid.unplacedBefore)} {grid.noun} të kryera më parë nga
          raporte pa vend të shënuar.
        </p>
      )}
    </Section>
  );
};

// ---------- 5. Fotot ----------

const Photos = ({ sheet }: { sheet: ReportSheetData }) => {
  const { report } = sheet;
  const stepNr = new Map(
    sheet.steps.filter((s) => s.code).map((s) => [s.code, s.nr]),
  );
  const unitKindOf = new Map(
    sheet.steps.filter((s) => s.code).map((s) => [s.code, s.unitKind]),
  );
  const photos = report.photos;
  return (
    <Section
      title={`Fotot · ${report.photosUploaded}`}
      aside={
        <>
          kërkohen të paktën {report.photosRequired}
          {report.photosUploaded < report.photosExpected &&
            ` · ${report.photosExpected - report.photosUploaded} ende pa arritur`}
        </>
      }
    >
      {photos.length === 0 ? (
        <div className='flex items-center gap-2 rounded-xl border border-dashed border-line-strong px-3 py-3 text-sm text-secondary'>
          <IconCamera size={16} aria-hidden /> Pa foto.
        </div>
      ) : (
        <ul className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
          {photos.map((photo, i) => {
            const nr = photo.stepCode ? stepNr.get(photo.stepCode) : null;
            const kind = photo.stepCode
              ? (unitKindOf.get(photo.stepCode) ?? null)
              : null;
            const when = photo.takenAt ?? null;
            return (
              <li key={photo.id} className='min-w-0'>
                {photo.uploaded && photo.url ? (
                  <a
                    href={photoSrc(photo.url)}
                    target='_blank'
                    rel='noreferrer'
                    className='block overflow-hidden rounded-xl bg-surface-muted ring-1 ring-line focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
                  >
                    <img
                      src={photoSrc(photo.url)}
                      alt={`Foto ${i + 1}${nr ? `, ${nr}` : ''}${photo.unitLabel ? ` ${photo.unitLabel}` : ''}`}
                      loading='lazy'
                      className='aspect-[4/3] w-full object-cover'
                    />
                  </a>
                ) : (
                  <div className='flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line-strong text-xs text-tertiary'>
                    <IconCamera size={18} aria-hidden />
                    ende pa arritur
                  </div>
                )}
                <div className='mt-1.5 truncate text-xs text-secondary'>
                  {nr || photo.unitLabel ? (
                    <>
                      {nr && <b className='text-default'>{nr}</b>}
                      {nr && photo.unitLabel && ' · '}
                      {photo.unitLabel && unitText(kind, photo.unitLabel)}
                    </>
                  ) : (
                    (photo.caption ?? `foto ${i + 1}`)
                  )}
                </div>
                {when && (
                  <div className='text-xs text-tertiary'>
                    {formatDayTime(when)}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
};

// ---------- 6. Shënimi nga terreni ----------

const Note = ({ sheet }: { sheet: ReportSheetData }) => {
  const { report } = sheet;
  const level = sheet.problemLevel;
  return (
    <Section
      title='Shënimi nga terreni'
      aside={
        level !== 'none' ? (
          <Chip tone={PROBLEM_LABEL[level].tone}>
            {PROBLEM_LABEL[level].label}
          </Chip>
        ) : undefined
      }
    >
      {report.note ? (
        <p className='whitespace-pre-line text-[15px] leading-relaxed text-default'>
          {report.note}
        </p>
      ) : (
        <p className='text-sm text-tertiary'>Pa shënim.</p>
      )}
      {level !== 'none' && report.problemText && (
        <Banner tone={level === 'blocking' ? 'bad' : 'warn'} className='mt-3'>
          <b>{level === 'blocking' ? 'Ndalon punën:' : 'Vërejtje:'}</b>{' '}
          {report.problemText}
        </Banner>
      )}
    </Section>
  );
};

// ---------- 7. Rrjedha e raportit ----------

const FlowStep = ({
  n,
  step,
  label,
  pending,
  reportDate,
  tone,
}: {
  n: number;
  step: SheetFlowStep;
  label: string;
  pending: string;
  reportDate: string;
  tone: 'navy' | 'success' | 'danger';
}) => {
  const done = step.at !== null;
  return (
    <li className='flex min-w-0 items-start gap-2.5'>
      <span
        className={cx(
          'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold',
          !done
            ? 'text-secondary ring-1 ring-line-strong'
            : tone === 'success'
              ? 'bg-success-solid text-canvas'
              : tone === 'danger'
                ? 'bg-danger-solid text-canvas'
                : 'bg-navy-fg text-canvas',
        )}
        aria-hidden
      >
        {n}
      </span>
      <span className='min-w-0'>
        <span className='block text-sm font-semibold text-default'>
          {label}
        </span>
        <span className='block text-xs text-secondary'>
          {done
            ? `${flowTime(step.at as string, reportDate)}${step.by ? ` · ${step.by}` : ''}`
            : pending}
        </span>
      </span>
    </li>
  );
};

const Flow = ({
  sheet,
  canReview,
}: {
  sheet: ReportSheetData;
  canReview: boolean;
}) => {
  const { report } = sheet;
  const [sent, opened, decided] = sheet.flow;
  const waiting = report.status === 'SENT';
  return (
    <Section title='Rrjedha e raportit'>
      <ol className='grid gap-3 sm:grid-cols-3'>
        {sent && (
          <FlowStep
            n={1}
            step={sent}
            label='Dërguar nga terreni'
            pending=''
            reportDate={report.reportDate}
            tone='navy'
          />
        )}
        {opened && (
          <FlowStep
            n={2}
            step={opened}
            label='Hapur për shqyrtim'
            pending={waiting ? 'pa u hapur ende' : 'pa shënuar'}
            reportDate={report.reportDate}
            tone='navy'
          />
        )}
        {decided && (
          <FlowStep
            n={3}
            step={decided}
            label={decidedLabel(report.status)}
            pending={canReview ? 'pret vendimin tënd' : 'pret vendimin'}
            reportDate={report.reportDate}
            tone={
              report.status === 'APPROVED'
                ? 'success'
                : report.status === 'REJECTED'
                  ? 'danger'
                  : 'navy'
            }
          />
        )}
      </ol>
    </Section>
  );
};

// ---------- the sheet ----------

export const ReportSheetHeading = ({ sheet }: { sheet: ReportSheetData }) => (
  <span className='block'>
    <span className='block text-xs font-semibold text-secondary'>
      {sheet.report.projectTitle} · raport nga terreni · nr. {sheet.reportNo}
    </span>
    <span className='mt-0.5 block text-lg font-extrabold text-default'>
      {sheet.report.phase.nr} {sheet.report.phase.shortTitle}
    </span>
  </span>
);

const ReportSheet = ({
  sheet,
  canReview = false,
  correcting,
  now = new Date(),
}: {
  sheet: ReportSheetData;
  /** The reader may decide (the flow says "pret vendimin tënd"). */
  canReview?: boolean;
  /** The review drawer's corrections; without it the sheet only shows. */
  correcting?: SheetCorrecting;
  /** For the waiting time; tests pass a fixed one. */
  now?: Date;
}) => {
  const { report } = sheet;
  const decided = report.status !== 'SENT';
  const reportedSteps = sheet.steps.filter((s) => s.inReport).length;
  return (
    <div className='flex flex-col gap-4'>
      <StatusLine sheet={sheet} now={now} />

      {sheet.supersededBy && (
        <Banner tone='info'>
          Ky raport u zëvendësua nga{' '}
          <Link
            to={terreniReviewPath(sheet.supersededBy.id)}
            className='font-semibold underline'
          >
            raporti nr. {sheet.supersededBy.reportNo}
          </Link>
          .
        </Banner>
      )}
      {sheet.supersedes && (
        <Banner tone='info'>
          Ky raport korrigjon{' '}
          <Link
            to={terreniReviewPath(sheet.supersedes.id)}
            className='font-semibold underline'
          >
            raportin nr. {sheet.supersedes.reportNo}
          </Link>
          , që u kthye për korrigjim.
        </Banner>
      )}

      <HeaderCards sheet={sheet} />

      {sheet.isNoWork ? (
        <Banner tone='info'>
          <b>Ditë pa punë.</b>{' '}
          {sheet.noWorkReason ? NO_WORK_REASON[sheet.noWorkReason] : ''}
        </Banner>
      ) : (
        <>
          <ChecksPanel sheet={sheet} />

          <Section
            title='Puna e raportuar'
            aside='gri = më parë · blu = ky raport'
          >
            {reportedSteps === 0 && sheet.steps.length === 0 ? (
              <p className='text-sm text-secondary'>Pa sasi.</p>
            ) : (
              <ul className='divide-y divide-line'>
                {sheet.steps.map((step) => (
                  <StepRow
                    key={step.code ?? 'phase'}
                    step={step}
                    decided={decided}
                    correcting={correcting}
                    isToday={
                      dayOfInstant(now.toISOString()) === report.reportDate
                    }
                  />
                ))}
              </ul>
            )}
          </Section>

          {sheet.grid && (
            <UnitGrid
              grid={sheet.grid}
              tags={[
                ...new Set(
                  sheet.steps
                    .filter((s) => s.unitKind)
                    .map((s) => stepTag(s.title))
                    .filter((t): t is string => Boolean(t)),
                ),
              ]}
            />
          )}

          <Photos sheet={sheet} />
        </>
      )}

      <Note sheet={sheet} />

      <Flow sheet={sheet} canReview={canReview} />
    </div>
  );
};

export default ReportSheet;
