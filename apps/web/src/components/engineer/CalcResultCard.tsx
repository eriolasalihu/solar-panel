import { Box, Text } from '@mantine/core';
import { Card, DetailRows, StatusPill } from '@/components/common';
import { CALC_STOCK_LOOKS } from '@/config';
import type { ISolarCalcResult } from '@/interfaces';
import { calcSummaryRows, formatEuro, formatNumber } from '@/utils';

type CalcResultCardProps = {
  result: ISolarCalcResult;
  roofAreaM2: number;
};

/** Step 2's card (PDF p.3): the system, the yearly figures, the price. */
const CalcResultCard = ({ result, roofAreaM2 }: CalcResultCardProps) => {
  const short = result.stock.filter((s) => s.short);
  const stockLook = result.stockOk
    ? CALC_STOCK_LOOKS.ok
    : {
        ...CALC_STOCK_LOOKS.short,
        label: `${CALC_STOCK_LOOKS.short.label}: ${short.map((s) => s.name).join(', ')}`,
      };
  return (
    <Card padding='none' className='overflow-hidden'>
      <Box className='bg-navy p-5 text-on-navy'>
        <Text
          aria-live='polite'
          className='text-5xl font-bold leading-none tabular-nums text-accent'
        >
          {formatNumber(result.realKwp, 2)} kWp
        </Text>
        <Text className='mt-3 text-lg font-semibold'>
          {result.panelCount} panele
          {result.panel?.watts != null && ` × ${result.panel.watts} W`}
        </Text>
        <Text className='text-lg'>
          {result.inverter
            ? `Inverter ${formatNumber(result.inverter.kw, 1)} kW`
            : 'Pa inverter'}
        </Text>
      </Box>
      <Box className='flex flex-col gap-4 bg-surface p-4'>
        <DetailRows
          title='Çka jep sistemi'
          rows={calcSummaryRows(result, roofAreaM2)}
        />
        <Box className='flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-muted p-4'>
          <Box>
            <Text className='text-base text-secondary'>Çmimi i ofertës</Text>
            <Text className='text-3xl font-bold tabular-nums text-navy-fg'>
              {formatEuro(result.offerPrice)}
            </Text>
          </Box>
          <StatusPill look={stockLook} />
        </Box>
      </Box>
    </Card>
  );
};

export default CalcResultCard;
