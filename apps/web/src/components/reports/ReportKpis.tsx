import { Box } from '@mantine/core';
import { StatCard } from '@/components/common';
import { REPORT_KPI_FALLBACK, REPORT_KPIS, REPORT_TONE } from '@/config';
import type { IReportKpi } from '@/interfaces';

/** The six headline numbers, each opening the tab that explains it. */
const ReportKpis = ({ kpis }: { kpis: IReportKpi[] }) => (
  <Box className='grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6'>
    {kpis.map((kpi) => {
      const { icon, tab } = REPORT_KPIS[kpi.key] ?? REPORT_KPI_FALLBACK;
      const tone = REPORT_TONE[kpi.tone];
      return (
        <StatCard
          key={kpi.key}
          layout='tile'
          icon={icon}
          label={kpi.label}
          value={kpi.value}
          note={kpi.note}
          tone={tone}
          // Only the ones to act on colour their number.
          highlight={kpi.tone === 'warn' || kpi.tone === 'bad'}
          to={`?tab=${tab}`}
        />
      );
    })}
  </Box>
);

export default ReportKpis;
