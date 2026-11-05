import { Box, Text } from '@mantine/core';
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconFlag,
  IconGauge,
  IconHourglassHigh,
  type Icon,
} from '@tabler/icons-react';
import { Card, CountUp } from '@/components/common';
import { cx } from '@/components/common/cx';
import {
  fieldLateSentence,
  fieldPct,
  fieldProgressText,
  fieldRateText,
  TONE_TEXT_CLASSES,
  type Tone,
} from '@/config';
import { FieldPhaseStatus, type FieldPhaseDetail } from '@/interfaces';
import { formatDate, formatDayLabel, formatNumber, pluralize } from '@/utils';

const day = (date: string | null) => (date ? formatDate(date, 'd MMM') : '—');

/** "2026-10-05" from a day or a full timestamp ("2026-10-05T08:00:00Z"). */
const dayOf = (date: string) => date.slice(0, 10);
/** A calendar day as UTC midnight: no time zone can move it. */
const time = (date: string) => {
  const [y, m, d] = dayOf(date).split('-').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
};
const todayKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

/**
 * A number in a soft tile: a round icon, a small label, the value and a
 * one-line explanation. `tone` colours the icon and the value (red for a
 * late finish).
 */
const Metric = ({
  icon: MetricIcon,
  label,
  value,
  hint,
  tone,
}: {
  icon: Icon;
  label: string;
  value: string;
  hint?: string;
  tone?: Tone;
}) => (
  <Box className='flex min-w-0 items-center gap-3 rounded-2xl bg-surface-muted/70 p-3 ring-1 ring-line/50'>
    <span
      className={cx(
        'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface shadow-card ring-1 ring-line/60',
        tone ? TONE_TEXT_CLASSES[tone] : 'text-secondary',
      )}
    >
      <MetricIcon size={18} aria-hidden />
    </span>
    <Box className='min-w-0'>
      <Text className='text-[11px] font-medium uppercase tracking-wide text-tertiary'>
        {label}
      </Text>
      <Text
        className={cx(
          'truncate text-base font-semibold tabular-nums',
          tone ? TONE_TEXT_CLASSES[tone] : 'text-default',
        )}
      >
        {value}
      </Text>
      {hint && <Text className='truncate text-xs text-tertiary'>{hint}</Text>}
    </Box>
  </Box>
);

/**
 * The phase's time line, from the earliest to the latest of its start,
 * the planned end, today and the forecast: a grey stretch up to the plan,
 * a light red one from the plan to a later forecast, a tick for the plan,
 * a line for today and a dot for the forecast (red when after the plan).
 * The words sit in a legend under it, so close marks never overlap.
 */
const TimeTrack = ({ phase }: { phase: FieldPhaseDetail }) => {
  const start = phase.startedAt ?? phase.plannedStart;
  const plan = phase.plannedEnd;
  const forecast = phase.forecastEnd;
  if (!start || !plan) return null;
  const today = todayKey();
  const points = [start, plan, today, ...(forecast ? [forecast] : [])].map(
    time,
  );
  const from = Math.min(...points);
  const to = Math.max(...points);
  const span = Math.max(to - from, 1);
  const pos = (date: string) => ((time(date) - from) / span) * 100;
  const late = Boolean(forecast && dayOf(forecast) > dayOf(plan));
  const firstDay = new Date(from).toISOString().slice(0, 10);
  const lastDay = new Date(to).toISOString().slice(0, 10);

  return (
    <Box>
      <Box
        aria-hidden
        className='relative mx-1.5 h-1.5 rounded-full bg-surface/80'
      >
        <Box
          className='absolute inset-y-0 left-0 rounded-full bg-line-strong/60'
          style={{ width: `${pos(plan)}%` }}
        />
        {late && forecast && (
          <Box
            className='absolute inset-y-0 rounded-r-full bg-danger-solid/30'
            style={{
              left: `${pos(plan)}%`,
              width: `${pos(forecast) - pos(plan)}%`,
            }}
          />
        )}
        <Mark at={pos(plan)} className='h-4 w-1 rounded-full bg-secondary' />
        <Mark at={pos(today)} className='h-5 w-0.5 rounded-full bg-navy-fg' />
        {forecast && (
          <Mark
            at={pos(forecast)}
            className={cx(
              'h-3.5 w-3.5 rounded-full ring-2 ring-surface',
              late ? 'bg-danger-solid' : 'bg-success-solid',
            )}
          />
        )}
      </Box>
      <Box className='mt-1.5 flex justify-between text-[11px] tabular-nums text-tertiary'>
        <span>{day(firstDay)}</span>
        <span>{day(lastDay)}</span>
      </Box>
      <Box className='mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-secondary'>
        <span className='inline-flex items-center gap-1.5'>
          <span aria-hidden className='h-3 w-1 rounded-full bg-secondary' />
          Plani {day(plan)}
        </span>
        <span className='inline-flex items-center gap-1.5'>
          <span aria-hidden className='h-3.5 w-0.5 rounded-full bg-navy-fg' />
          Sot {day(today)}
        </span>
        {forecast && (
          <span
            className={cx(
              'inline-flex items-center gap-1.5 font-medium',
              late ? 'text-danger-fg' : 'text-success-fg',
            )}
          >
            <span
              aria-hidden
              className={cx(
                'h-2.5 w-2.5 rounded-full',
                late ? 'bg-danger-solid' : 'bg-success-solid',
              )}
            />
            Parashikimi {day(forecast)}
          </span>
        )}
      </Box>
    </Box>
  );
};

const Mark = ({ at, className }: { at: number; className: string }) => (
  <span
    className={cx(
      'absolute top-1/2 block -translate-x-1/2 -translate-y-1/2',
      className,
    )}
    style={{ left: `${Math.min(100, Math.max(0, at))}%` }}
  />
);

/**
 * Where a phase stands: the done of total with the percentage and a
 * calm blue bar (red is kept for lateness), three numbers with what they
 * mean (pace, what is left, the finish) in soft tiles, then one tinted
 * panel with the "pas planit" / "në kohë" line and the time line from
 * start to plan and forecast.
 */
const PhaseProgressCard = ({
  phase,
  bare = false,
}: {
  phase: FieldPhaseDetail;
  /** Inside another card (the phase card): no card of its own. */
  bare?: boolean;
}) => {
  const pct = fieldPct(phase.pct);
  const counted = fieldProgressText(phase.done, phase.total, phase.unit);
  const ticks = phase.subphases.length + phase.checks.length;
  const ticked =
    phase.subphases.filter((s) => s.done).length +
    phase.checks.filter((c) => c.done).length;
  const isDone = phase.status === FieldPhaseStatus.DONE;
  const remaining =
    phase.total != null ? Math.max(0, phase.total - (phase.done ?? 0)) : null;
  const unit = phase.unit ? ` ${phase.unit}` : '';
  const Wrapper = bare ? Box : Card;

  const late = phase.late && !isDone;
  const sentence =
    phase.warning ??
    (phase.lateDays ? fieldLateSentence(phase.phase, phase.lateDays) : null);

  return (
    <Wrapper className='flex flex-col gap-4'>
      <Box>
        <Box className='flex items-end justify-between gap-3'>
          <Box className='min-w-0'>
            <Text className='text-xs text-secondary'>
              {counted
                ? 'Progresi · nga raportet e pranuara'
                : 'Progresi · nga nënfazat dhe kontrollet'}
            </Text>
            <Text className='text-xl font-bold tabular-nums text-default'>
              {counted ?? `${ticked} nga ${ticks} hapa`}
            </Text>
          </Box>
          <Text className='text-4xl font-bold leading-none tracking-tight tabular-nums text-navy-fg'>
            <CountUp value={pct} />
            <span className='ml-0.5 text-xl font-semibold text-tertiary'>
              %
            </span>
          </Text>
        </Box>
        <Box
          role='progressbar'
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Progresi i fazës ${pct}%`}
          className='mt-3 h-3 overflow-hidden rounded-full bg-surface-muted ring-1 ring-inset ring-line/50'
        >
          <Box
            className={cx(
              'grow-x h-full rounded-full bg-gradient-to-r transition-[width] duration-700',
              isDone
                ? 'from-success-solid/70 to-success-solid'
                : 'from-primary/60 to-primary',
            )}
            style={{ width: `${pct}%` }}
          />
        </Box>
      </Box>

      {isDone ? (
        <Text className='flex items-center gap-1.5 text-base font-medium text-success-fg'>
          <IconCircleCheck size={18} aria-hidden />E kryer
          {phase.doneAt ? ` ${formatDayLabel(phase.doneAt)}` : ''}.
        </Text>
      ) : (
        <>
          <Box className='grid gap-3 sm:grid-cols-3'>
            <Metric
              icon={IconGauge}
              label='Ritmi'
              value={fieldRateText(phase.dailyRate, phase.unit) ?? '—'}
              hint={
                phase.dailyRate
                  ? 'mesatarja e 5 ditëve me raport'
                  : 'ende pa raporte'
              }
            />
            <Metric
              icon={IconHourglassHigh}
              label='Mbeten'
              value={
                remaining != null
                  ? `${formatNumber(remaining)}${unit}`
                  : `${ticks - ticked} hapa`
              }
              hint={
                phase.daysLeft != null
                  ? `≈ ${pluralize(phase.daysLeft, 'ditë pune', 'ditë pune')}`
                  : undefined
              }
            />
            <Metric
              icon={IconFlag}
              label='Mbarimi'
              tone={late ? 'danger' : undefined}
              value={phase.forecastEnd ? `≈ ${day(phase.forecastEnd)}` : '—'}
              hint={
                phase.plannedEnd ? `plani: ${day(phase.plannedEnd)}` : 'pa plan'
              }
            />
          </Box>

          {(late || phase.plannedEnd) && (
            <Box
              className={cx(
                'flex flex-col gap-3 rounded-2xl p-3 ring-1',
                late
                  ? 'bg-danger-soft/60 ring-danger-solid/15'
                  : 'bg-success-soft/60 ring-success-solid/15',
              )}
            >
              <Box
                role='status'
                className={cx(
                  'flex items-start gap-2 text-sm font-medium',
                  late ? 'text-danger-fg' : 'text-success-fg',
                )}
              >
                {late ? (
                  <IconAlertTriangle
                    size={17}
                    aria-hidden
                    className='mt-0.5 shrink-0'
                  />
                ) : (
                  <IconCircleCheck
                    size={17}
                    aria-hidden
                    className='mt-0.5 shrink-0'
                  />
                )}
                <span>
                  {late
                    ? (sentence ?? 'Faza ka kaluar afatin e planit.')
                    : 'Sipas ritmit, faza mbaron brenda planit.'}
                </span>
              </Box>
              <TimeTrack phase={phase} />
            </Box>
          )}
        </>
      )}
    </Wrapper>
  );
};

export default PhaseProgressCard;
