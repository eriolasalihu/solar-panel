import { Box, Progress, Text } from '@mantine/core';
import { Callout, Card } from '@/components/common';
import {
  fieldLateSentence,
  fieldPct,
  fieldPhaseTone,
  fieldProgressText,
  fieldRateText,
  toneToMantine,
} from '@/config';
import { FieldPhaseStatus, type FieldPhaseDetail } from '@/interfaces';
import { formatDayLabel, formatDate, pluralize } from '@/utils';

const Fact = ({ label, value }: { label: string; value: string }) => (
  <Box className='min-w-0'>
    <Text className='text-[13px] text-secondary'>{label}</Text>
    <Text className='text-base font-semibold tabular-nums text-default'>
      {value}
    </Text>
  </Box>
);

const day = (date: string | null) => (date ? formatDate(date, 'd MMM') : '—');

/**
 * Where a phase stands: done of total, the percentage bar, the daily
 * rate (last 5 report-days), days left, the forecast against the plan,
 * and the warning when the rate makes it late.
 */
const PhaseProgressCard = ({ phase }: { phase: FieldPhaseDetail }) => {
  const pct = fieldPct(phase.pct);
  const tone = fieldPhaseTone(phase.status, phase.late);
  const counted = fieldProgressText(phase.done, phase.total, phase.unit);
  const ticks = phase.subphases.length + phase.checks.length;
  const ticked =
    phase.subphases.filter((s) => s.done).length +
    phase.checks.filter((c) => c.done).length;
  const lateDays = phase.lateDays ?? null;

  return (
    <Card className='flex flex-col gap-3'>
      <Box className='flex items-end justify-between gap-3'>
        <Box className='min-w-0'>
          <Text className='text-[13px] text-secondary'>Progresi</Text>
          <Text className='text-xl font-bold tabular-nums text-default'>
            {counted ?? `${ticked} nga ${ticks} hapa`}
          </Text>
        </Box>
        <Text className='text-3xl font-bold tabular-nums text-navy-fg'>
          {pct}%
        </Text>
      </Box>
      <Progress
        value={pct}
        size='lg'
        radius='xl'
        color={toneToMantine(tone)}
        aria-label={`Progresi i fazës ${pct}%`}
      />
      {phase.status === FieldPhaseStatus.DONE ? (
        <Text className='text-base text-success-fg'>
          E kryer{phase.doneAt ? ` ${formatDayLabel(phase.doneAt)}` : ''}.
        </Text>
      ) : (
        <Box className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
          <Fact
            label='Ritmi ditor'
            value={fieldRateText(phase.dailyRate, phase.unit) ?? '—'}
          />
          <Fact
            label='Ditë të mbetura'
            value={
              phase.daysLeft === null
                ? '—'
                : pluralize(phase.daysLeft, 'ditë', 'ditë')
            }
          />
          <Fact label='Parashikimi' value={day(phase.forecastEnd)} />
          <Fact label='Sipas planit' value={day(phase.plannedEnd)} />
        </Box>
      )}
      {phase.late && phase.status !== FieldPhaseStatus.DONE && (
        <Callout tone='danger' role='status'>
          {phase.warning ??
            (lateDays
              ? fieldLateSentence(phase.phase, lateDays)
              : 'Faza ka kaluar afatin e planit.')}
        </Callout>
      )}
    </Card>
  );
};

export default PhaseProgressCard;
