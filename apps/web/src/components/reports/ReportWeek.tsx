import { Box } from '@mantine/core';
import {
  IconAlertTriangle,
  IconArrowsRightLeft,
  IconClipboardText,
  IconHourglassHigh,
} from '@tabler/icons-react';
import { Panel, SectionLabel, StatCard, StatusPill } from '@/components/common';
import { reportLook } from '@/config';
import type { ICompanyReport } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import { pluralize } from '@/utils';
import PlanList from './PlanList';
import ReportList, { ReportListItem } from './ReportList';
import ReportStock from './ReportStock';
import ReportSummary from './ReportSummary';
import WaitList from './WaitList';

const days = (n: number) => pluralize(n, 'ditë', 'ditë');

/**
 * The week on one page, only what the week changed and what to act on
 * (the projects, money and stock have their own pages): the two sentences
 * and the one step; four numbers of the week; what moved and what stops
 * us; the field reports and open problems; the stock facts that matter;
 * and next week's plan.
 */
const ReportWeek = ({ report }: { report: ICompanyReport }) => {
  const { projects, blockers, stock } = report;
  const { field } = projects;
  const longWaits = blockers.waits.filter((w) => w.tone === 'bad').length;

  return (
    <Box className='flex flex-col gap-4'>
      <ReportSummary
        summary={report.overview.summary}
        action={report.overview.action}
      />

      <Box className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        <StatCard
          layout='tile'
          icon={IconArrowsRightLeft}
          label='Lëvizje në projekte'
          value={projects.moved.length}
          note='Faza të reja, projekte të nisura a të mbyllura'
          tone='neutral'
        />
        <StatCard
          layout='tile'
          icon={IconClipboardText}
          label='Raporte nga terreni'
          value={field.submitted}
          note={`${field.approved} të pranuara · ${field.returned} të kthyera`}
          tone={field.returned > 0 ? 'warning' : 'neutral'}
          highlight={field.returned > 0}
        />
        <StatCard
          layout='tile'
          icon={IconAlertTriangle}
          label='Probleme të hapura'
          value={projects.openIssues.length}
          note='Në projekte, pa u zgjidhur'
          tone={projects.openIssues.length > 0 ? 'warning' : 'neutral'}
          highlight={projects.openIssues.length > 0}
        />
        <StatCard
          layout='tile'
          icon={IconHourglassHigh}
          label='Pritje të gjata'
          value={longWaits}
          note={`nga ${pluralize(blockers.waits.length, 'pritje', 'pritje')} gjithsej`}
          tone={longWaits > 0 ? 'danger' : 'neutral'}
          highlight={longWaits > 0}
        />
      </Box>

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

        <Panel
          title='Çka po na ndal'
          description='Çka presim nga të tjerët, projektet që s’lëvizin, detyrat me vonesë.'
          compact
        >
          <Box className='flex flex-col gap-4'>
            <WaitList waits={blockers.waits} />
            {blockers.idleProjects.length > 0 && (
              <Box>
                <SectionLabel>Projekte pa lëvizje (21+ ditë)</SectionLabel>
                <ReportList empty={null}>
                  {blockers.idleProjects.map((p) => (
                    <ReportListItem
                      key={p.projectId}
                      title={p.title}
                      meta={p.stageLabel}
                      to={projectPath(p.projectId)}
                      trailing={
                        <StatusPill
                          look={reportLook(days(p.days), 'warn')}
                          size='sm'
                        />
                      }
                    />
                  ))}
                </ReportList>
              </Box>
            )}
            {blockers.overdueTasks.length > 0 && (
              <Box>
                <SectionLabel>Detyra me vonesë</SectionLabel>
                <ReportList empty={null}>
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
              </Box>
            )}
            {blockers.overloaded.length > 0 && (
              <Box>
                <SectionLabel>Kush ka shumë punë</SectionLabel>
                <ReportList empty={null}>
                  {blockers.overloaded.map((p) => (
                    <ReportListItem
                      key={p.name}
                      title={p.name}
                      meta={p.reason}
                    />
                  ))}
                </ReportList>
              </Box>
            )}
          </Box>
        </Panel>
      </Box>

      <Box className='grid gap-4 lg:grid-cols-2'>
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
                    look={reportLook(days(issue.days), 'warn')}
                    size='sm'
                  />
                }
              />
            ))}
          </ReportList>
        </Panel>

        <ReportStock stock={stock} />
      </Box>

      <Panel title='Plani për javën tjetër' compact className='min-w-0'>
        <PlanList items={report.nextWeek} />
      </Panel>
    </Box>
  );
};

export default ReportWeek;
