import { Box } from '@mantine/core';
import { Panel } from '@/components/common';
import { REPORT_PREVIEW } from '@/config';
import type { ICompanyReport } from '@/interfaces';
import FunnelBars from './FunnelBars';
import PlanList from './PlanList';
import ReportKpis from './ReportKpis';
import ReportProjectsTable from './ReportProjectsTable';
import ReportSummary from './ReportSummary';
import ReportTabLink from './ReportTabLink';
import WaitList from './WaitList';

/**
 * "Përmbledhja": the week in two sentences, the six numbers, then a short
 * piece of each tab with a link to the rest.
 */
const ReportOverviewTab = ({ report }: { report: ICompanyReport }) => (
  <Box className='flex flex-col gap-4'>
    <ReportSummary
      summary={report.overview.summary}
      action={report.overview.action}
    />
    <ReportKpis kpis={report.overview.kpis} />

    <Box className='grid gap-4 lg:grid-cols-2'>
      <Panel
        title='Rruga e klientit'
        compact
        action={<ReportTabLink tab='sales' />}
      >
        <FunnelBars sales={report.sales} />
      </Panel>
      <Panel
        title='Çka po na ndal'
        compact
        action={<ReportTabLink tab='blockers' />}
      >
        <WaitList
          waits={report.blockers.waits.slice(0, REPORT_PREVIEW.waits)}
        />
      </Panel>
    </Box>

    <Box className='grid gap-4 xl:grid-cols-3'>
      <Panel
        title='Projektet në punë'
        compact
        className='min-w-0 xl:col-span-2'
        action={<ReportTabLink tab='projects' />}
      >
        <ReportProjectsTable
          projects={report.projects.list.slice(0, REPORT_PREVIEW.projects)}
        />
      </Panel>
      <Panel title='Plani për javën tjetër' compact className='min-w-0'>
        <PlanList items={report.nextWeek} />
      </Panel>
    </Box>
  </Box>
);

export default ReportOverviewTab;
