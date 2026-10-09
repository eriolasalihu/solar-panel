import { Box, Progress, Text } from '@mantine/core';
import { IconBriefcase } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { DpTable, IconTile, ItemCell, StatusPill } from '@/components/common';
import { REPORT_TONE, reportLook } from '@/config';
import type { IReportProject, TableHeader } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import { formatEuro, formatKw } from '@/utils';

/** The stage in words over a bar of how far along the 9 stages it is. */
const StageCell = ({ project }: { project: IReportProject }) => (
  <Box className='min-w-[8rem]'>
    <Text className='text-sm text-default'>{project.stageLabel}</Text>
    <Box className='mt-1 flex items-center gap-2'>
      <Progress
        value={project.progress}
        size='sm'
        radius='xl'
        className='w-20'
        color={project.status.tone === 'bad' ? 'danger' : 'brand'}
        aria-hidden
      />
      <Text className='text-xs tabular-nums text-secondary'>
        {Math.round(project.progress)}%
      </Text>
    </Box>
  </Box>
);

const valueText = (p: IReportProject) =>
  [
    p.valueEur !== null && formatEuro(p.valueEur),
    p.capacityKw !== null && formatKw(p.capacityKw),
  ]
    .filter(Boolean)
    .join(' · ') || '—';

const headers = (full: boolean): TableHeader<IReportProject>[] => [
  {
    key: 'title',
    label: 'Projekti',
    render: (p) => (
      <ItemCell
        media={
          <IconTile
            icon={IconBriefcase}
            tone={REPORT_TONE[p.status.tone]}
            size='md'
          />
        }
        title={p.title}
        subtitle={p.manager ?? 'Pa menaxher'}
      />
    ),
  },
  {
    key: 'stageLabel',
    label: 'Faza',
    render: (p) => <StageCell project={p} />,
  },
  {
    key: 'nextStep',
    label: 'Hapi tjetër',
    className: full ? undefined : 'hidden lg:table-cell',
    render: (p) => p.nextStep ?? '—',
  },
  ...(full
    ? [
        {
          key: 'valueEur',
          label: 'Vlera',
          className: 'whitespace-nowrap',
          render: valueText,
        },
      ]
    : []),
  {
    key: 'status',
    label: 'Gjendja',
    render: (p) => (
      <StatusPill look={reportLook(p.status.label, p.status.tone)} size='sm' />
    ),
  },
];

/**
 * Projects in work as a table: the overview shows the first few without
 * the value column, the "Projektet" tab all of them. A row opens the project.
 */
const ReportProjectsTable = ({
  projects,
  full = false,
}: {
  projects: IReportProject[];
  /** Adds the value column and keeps every column on tablets. */
  full?: boolean;
}) => {
  const navigate = useNavigate();
  return (
    <DpTable
      headers={headers(full)}
      data={projects}
      getRowKey={(p) => p.id}
      emptyText='Asnjë projekt në punë.'
      minWidth={full ? 760 : 560}
      onRowClick={(p) => void navigate(projectPath(p.id))}
      rowLabel={(p) => `Hap ${p.title}`}
      mobileRow={(p) => (
        <Box className='flex items-center justify-between gap-3'>
          <Box className='min-w-0'>
            <Text className='truncate text-sm font-semibold text-default'>
              {p.title}
            </Text>
            <Text className='text-xs text-secondary'>
              {p.stageLabel} · {Math.round(p.progress)}%
            </Text>
          </Box>
          <StatusPill
            look={reportLook(p.status.label, p.status.tone)}
            size='sm'
          />
        </Box>
      )}
    />
  );
};

export default ReportProjectsTable;
