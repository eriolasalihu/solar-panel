import { Box } from '@mantine/core';
import { ColumnChart, type ColumnSeries } from '@/components/charts';
import { Card, SectionHeader } from '@/components/common';
import { FINANCE_SERIES_COLORS } from '@/config';
import type { IFinanceSummary } from '@/interfaces';
import { formatDate, formatEur } from '@/utils';

const SERIES: ColumnSeries[] = [
  { name: 'Faturuar', color: FINANCE_SERIES_COLORS.invoiced },
  { name: 'Arkëtuar', color: FINANCE_SERIES_COLORS.paid },
];

const compact = new Intl.NumberFormat('sq-AL', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

// Invoiced vs collected per month, the last 12 months.
const FinanceChart = ({ byMonth }: { byMonth: IFinanceSummary['byMonth'] }) => (
  <Card>
    <SectionHeader
      title='Faturuar dhe arkëtuar sipas muajve'
      order={3}
      size='sm'
      className='mb-3'
      action={
        <Box className='flex gap-4 text-xs text-secondary'>
          {SERIES.map((s) => (
            <span key={s.name} className='flex items-center gap-1.5'>
              <span
                aria-hidden
                className='inline-block h-2.5 w-2.5 rounded-sm'
                style={{ background: s.color }}
              />
              {s.name}
            </span>
          ))}
        </Box>
      }
    />
    <ColumnChart
      series={SERIES}
      formatValue={formatEur}
      formatTick={(v) => compact.format(v)}
      data={byMonth.map((m) => {
        const date = new Date(`${m.month}-01T00:00:00`);
        return {
          label: formatDate(date, 'LLL'),
          tooltipTitle: formatDate(date, 'LLLL yyyy'),
          values: [m.invoicedEur, m.paidEur],
        };
      })}
    />
  </Card>
);

export default FinanceChart;
