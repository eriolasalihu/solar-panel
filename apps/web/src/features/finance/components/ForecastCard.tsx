import { Box, Text, Tooltip } from '@mantine/core';
import { IconChartBar } from '@tabler/icons-react';
import {
  Card,
  EmptyState,
  SectionHeader,
  StatusPill,
} from '@/components/common';
import { TONE_DOT_CLASSES } from '@/config';
import type { Forecast, ForecastResult } from '../api/bank';
import {
  FORECAST_RESULT,
  formatCents,
  formatFinanceDate,
  lookOf,
} from '../format';
import { useForecast } from '../queries/bank';

const BAR: Record<ForecastResult, string> = {
  mjafton: TONE_DOT_CLASSES.success,
  ngushte: TONE_DOT_CLASSES.warning,
  me_overdraft: TONE_DOT_CLASSES.warning,
  nuk_mjafton: TONE_DOT_CLASSES.danger,
};

/** Parashikimi i parave · 13 javë (6.7, 8.1). */
const ForecastCard = () => {
  const { data, isLoading, isError } = useForecast();
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Parashikimi i parave · 13 javë'
        description='Gjendja në fund të çdo jave: banka sot + këstet e pritura − kredia, rrogat, tatimet, tarifat dhe pagesat e planifikuara.'
        order={3}
        size='sm'
        className='mb-3'
      />
      {isLoading ? null : isError || !data ? (
        <Text className='text-sub text-secondary'>
          Parashikimi nuk u ngarkua.
        </Text>
      ) : !data.bankKnown ? (
        <EmptyState compact icon={IconChartBar} title='Ende pa bankë'>
          Pas importit të parë të bankës nga Pro-Data.
        </EmptyState>
      ) : (
        <ForecastBody f={data} />
      )}
    </Card>
  );
};

const ForecastBody = ({ f }: { f: Forecast }) => {
  // Zero sits where the range puts it: all positive → at the bottom, all
  // negative → at the top, mixed → in between.
  const H = 140;
  const pos = Math.max(0, ...f.weeks.map((w) => w.balanceCents));
  const neg = Math.max(0, ...f.weeks.map((w) => -w.balanceCents));
  const scale = H / Math.max(1, pos + neg);
  const zero = pos * scale;
  return (
    <>
      <Box className='mb-4 flex flex-wrap items-center gap-x-6 gap-y-2'>
        <Box>
          <Text className='text-caption text-secondary'>Pika më e ulët</Text>
          <Text className='text-lead font-bold tabular-nums text-default'>
            {formatCents(f.lowest.balanceCents)}
          </Text>
          <Text className='text-caption text-secondary'>
            më {formatFinanceDate(f.lowest.on, false)}
          </Text>
        </Box>
        <StatusPill look={lookOf(FORECAST_RESULT, f.lowest.result)} size='md' />
        <Box className='text-caption text-secondary'>
          <Text className='text-caption'>
            Sot në bankë: {formatCents(f.startBalanceCents)}
          </Text>
          <Text className='text-caption'>
            Pritet të hyjë: {formatCents(f.expectedInCents)} · planifikuar të
            dalë: {formatCents(f.plannedOutCents)}
          </Text>
          <Text className='text-caption'>
            Kufiri i sigurisë: {formatCents(f.safetyCents)}
            {f.overdraftFreeCents
              ? ` · overdraft i lirë ${formatCents(f.overdraftFreeCents)}`
              : ''}
          </Text>
        </Box>
      </Box>

      <Box
        className='flex items-stretch gap-1 overflow-hidden'
        style={{ height: H }}
        role='img'
        aria-label={`Parashikimi për 13 javë; pika më e ulët ${formatCents(f.lowest.balanceCents)}`}
      >
        {f.weeks.map((w) => {
          const h = Math.max(Math.abs(w.balanceCents) * scale, 2);
          const below = w.balanceCents < 0;
          return (
            <Tooltip
              key={w.week}
              label={`Java ${w.week} · ${formatFinanceDate(w.on, false)}: ${formatCents(w.balanceCents)}`}
              withArrow
            >
              <Box className='relative flex-1'>
                <Box
                  className={`absolute left-0 right-0 rounded-sm ${BAR[w.result]}`}
                  style={
                    below
                      ? { top: zero, height: h }
                      : { top: zero - h, height: h }
                  }
                />
                <Box
                  className='absolute left-0 right-0 border-t border-line'
                  style={{ top: zero }}
                  aria-hidden
                />
              </Box>
            </Tooltip>
          );
        })}
      </Box>
      <Box className='mt-1 flex gap-1'>
        {f.weeks.map((w) => (
          <Text
            key={w.week}
            className='flex-1 text-center text-[10px] text-tertiary'
          >
            {w.week}
          </Text>
        ))}
      </Box>

      <Box className='mt-4 grid gap-2 border-t border-line pt-3 sm:grid-cols-2'>
        <Text className='text-sub text-secondary'>
          Borxhi ndaj furnitorëve (pa afat, nuk zbritet):{' '}
          <strong className='text-default'>
            {formatCents(f.supplierDebt.debtCents)}
          </strong>
          . Nëse paguhej i gjithi, pika më e ulët do të ishte{' '}
          <strong className='text-default'>
            {formatCents(f.supplierDebt.lowestIfAllPaidCents)}
          </strong>
          .
        </Text>
        <Text className='text-sub text-secondary'>
          Këste pa datë të pritur (jashtë parashikimit):{' '}
          <strong className='text-default'>
            {formatCents(f.noExpectedDateCents)}
          </strong>
          . Rrogat {formatCents(f.inputs.salariesCents)}/muaj
          {f.inputs.salariesFrom === 'bank' ? ' (nga banka)' : ''}, tatimet{' '}
          {formatCents(f.inputs.taxesCents)}/muaj
          {f.inputs.taxesFrom === 'bank' ? ' (nga banka)' : ''}.
        </Text>
      </Box>
    </>
  );
};

export default ForecastCard;
