import { Box, SegmentedControl, Text } from '@mantine/core';
import { useId, useState } from 'react';
import { AreaChart } from '@/components/charts';
import { Card, SectionHeader } from '@/components/common';
import type { MonthPoint } from '@/utils';

type GrowthSeries = {
  key: string;
  label: string;
  /** Singular and plural noun, e.g. ['partner', 'partnerë']. */
  unit: [string, string];
  color: string;
  months: MonthPoint[];
};

// One series at a time (picked with the toggle), so the chart never needs a
// legend or a second axis.
const GrowthCard = ({ series }: { series: GrowthSeries[] }) => {
  const headingId = useId();
  const [key, setKey] = useState(series[0]?.key ?? '');
  const current = series.find((s) => s.key === key) ?? series[0];
  const last = current?.months.at(-1);
  if (!current || !last) return null;

  return (
    <Card component='section' aria-labelledby={headingId} className='h-full'>
      <SectionHeader
        id={headingId}
        title='Rritja e rrjetit'
        order={3}
        size='sm'
        action={
          <SegmentedControl
            size='xs'
            radius='xl'
            value={key}
            onChange={setKey}
            aria-label='Seria e grafikut'
            data={series.map((s) => ({ value: s.key, label: s.label }))}
          />
        }
      />
      <Box className='mt-4 flex items-end gap-3'>
        <Text className='text-3xl font-semibold text-default'>
          {last.total}
        </Text>
        <Text className='pb-1 text-sm text-secondary'>
          {last.total === 1 ? current.unit[0] : current.unit[1]} gjithsej ·{' '}
          {last.added > 0 ? (
            <span className='font-medium text-success-fg'>
              +{last.added} këtë muaj
            </span>
          ) : (
            'asnjë i ri këtë muaj'
          )}
        </Text>
      </Box>
      <Box className='mt-3'>
        <AreaChart
          data={current.months.map((m) => ({
            label: m.label,
            tooltipTitle: m.fullLabel,
            value: m.total,
          }))}
          color={current.color}
          unit={current.unit}
        />
      </Box>
    </Card>
  );
};

export default GrowthCard;
