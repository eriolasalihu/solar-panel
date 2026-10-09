import { Box } from '@mantine/core';
import { Panel, StatusPill } from '@/components/common';
import { reportLook } from '@/config';
import type { ICompanyReport } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import { pluralize } from '@/utils';
import ReportList, { ReportListItem } from './ReportList';
import WaitList from './WaitList';

const days = (n: number) => pluralize(n, 'ditë', 'ditë');

/** "Çka po na ndal": what we wait for, idle projects, late tasks, overloaded people. */
const ReportBlockersTab = ({ report }: { report: ICompanyReport }) => {
  const { blockers } = report;

  return (
    <Box className='grid gap-4 lg:grid-cols-2'>
      <Panel
        title='Çka po presim'
        description='Nga të tjerët: leje, materiale, pagesa.'
        compact
      >
        <WaitList waits={blockers.waits} />
      </Panel>

      <Panel
        title='Projekte të ndalura'
        description='Pa lëvizur në fazën tjetër për 21 ditë a më shumë.'
        compact
      >
        <ReportList
          empty={
            blockers.idleProjects.length
              ? null
              : 'Çdo projekt ka lëvizur në 3 javët e fundit.'
          }
        >
          {blockers.idleProjects.map((p) => (
            <ReportListItem
              key={p.projectId}
              title={p.title}
              meta={p.stageLabel}
              to={projectPath(p.projectId)}
              trailing={
                <StatusPill look={reportLook(days(p.days), 'warn')} size='sm' />
              }
            />
          ))}
        </ReportList>
      </Panel>

      <Panel title='Detyra me vonesë' compact>
        <ReportList
          empty={
            blockers.overdueTasks.length
              ? null
              : 'Asnjë detyrë me vonesë. Mirë!'
          }
        >
          {blockers.overdueTasks.map((t, i) => (
            <ReportListItem
              key={`${t.title}-${i}`}
              title={t.title}
              meta={t.who ?? 'Pa përgjegjës'}
              trailing={
                <StatusPill
                  look={reportLook(`${days(t.days)} vonesë`, 'bad')}
                  size='sm'
                />
              }
            />
          ))}
        </ReportList>
      </Panel>

      <Panel title='Kush ka shumë punë' compact>
        <ReportList
          empty={
            blockers.overloaded.length
              ? null
              : 'Askush nuk është i mbingarkuar.'
          }
        >
          {blockers.overloaded.map((p) => (
            <ReportListItem key={p.name} title={p.name} meta={p.reason} />
          ))}
        </ReportList>
      </Panel>
    </Box>
  );
};

export default ReportBlockersTab;
