import { Box } from '@mantine/core';
import {
  IconArrowBackUp,
  IconBolt,
  IconBriefcase,
  IconCash,
  IconCircleCheck,
  IconSend,
} from '@tabler/icons-react';
import { Panel, StatCard, StatusPill } from '@/components/common';
import { reportLook } from '@/config';
import type { ICompanyReport } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import { formatEuro, formatKw, pluralize } from '@/utils';
import ReportList, { ReportListItem } from './ReportList';
import ReportProjectsTable from './ReportProjectsTable';

/** "Projektet": what is in work, what moved, the field reports and open problems. */
const ReportProjectsTab = ({ report }: { report: ICompanyReport }) => {
  const { projects } = report;
  const { field } = projects;

  return (
    <Box className='flex flex-col gap-4'>
      <Box className='grid gap-3 sm:grid-cols-3'>
        <StatCard
          layout='tile'
          icon={IconBriefcase}
          label='Projekte në punë'
          value={projects.active}
          tone='primary'
        />
        <StatCard
          layout='tile'
          icon={IconCash}
          label='Vlera e tyre'
          value={formatEuro(projects.valueEur)}
          tone='success'
        />
        <StatCard
          layout='tile'
          icon={IconBolt}
          label='Fuqia e tyre'
          value={formatKw(projects.capacityKw)}
          tone='info'
        />
      </Box>

      <Panel title='Projektet në punë' compact className='min-w-0'>
        <ReportProjectsTable projects={projects.list} full />
      </Panel>

      <Box className='grid gap-4 lg:grid-cols-2'>
        <Panel title='Çka lëvizi këtë javë' compact>
          <ReportList
            empty={
              projects.moved.length
                ? null
                : 'Asnjë projekt nuk lëvizi këtë javë.'
            }
          >
            {projects.moved.map((m, i) => (
              <ReportListItem
                key={`${m.projectId}-${i}`}
                title={m.text}
                to={projectPath(m.projectId)}
              />
            ))}
          </ReportList>
        </Panel>

        <Panel title='Problemet e hapura' compact>
          <ReportList
            empty={
              projects.openIssues.length
                ? null
                : 'Asnjë problem i hapur në projekte.'
            }
          >
            {projects.openIssues.map((issue, i) => (
              <ReportListItem
                key={`${issue.projectId}-${i}`}
                title={issue.title}
                meta={issue.project}
                to={projectPath(issue.projectId)}
                trailing={
                  <StatusPill
                    look={reportLook(
                      pluralize(issue.days, 'ditë', 'ditë'),
                      'warn',
                    )}
                    size='sm'
                  />
                }
              />
            ))}
          </ReportList>
        </Panel>
      </Box>

      <Panel
        title='Raportet nga terreni'
        description='Raportet ditore të ekipeve këtë javë.'
        compact
      >
        <Box className='grid gap-3 sm:grid-cols-3'>
          <StatCard
            layout='tile'
            icon={IconSend}
            label='Të dërguara'
            value={field.submitted}
            tone='info'
          />
          <StatCard
            layout='tile'
            icon={IconCircleCheck}
            label='Të pranuara'
            value={field.approved}
            tone='success'
          />
          <StatCard
            layout='tile'
            icon={IconArrowBackUp}
            label='Të kthyera për ndreqje'
            value={field.returned}
            tone={field.returned > 0 ? 'warning' : 'neutral'}
            highlight={field.returned > 0}
          />
        </Box>
      </Panel>
    </Box>
  );
};

export default ReportProjectsTab;
