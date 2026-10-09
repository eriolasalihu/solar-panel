import { Anchor, Box, SegmentedControl, Text } from '@mantine/core';
import { IconCircleCheck, IconClockHour4, IconTool } from '@tabler/icons-react';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAllProjectIssues } from '@/api/queries';
import {
  Card,
  DpTable,
  EmptyState,
  IconTile,
  ItemCell,
  LoadState,
  PersonAvatar,
  SearchInput,
  StatCard,
  StatusPill,
} from '@/components/common';
import {
  ISSUE_STATUS_LOOKS,
  ISSUE_STATUS_OPTIONS,
  PROJECT_LOAD_ERRORS,
} from '@/config';
import {
  IssueStatus,
  type IProjectIssueWithProject,
  type TableHeader,
} from '@/interfaces';
import { projectPath } from '@/routes/paths';
import { formatDate, pluralize, timeAgo } from '@/utils';

/** Whole days a problem has been open (or was open until solved). */
const daysOpen = (issue: IProjectIssueWithProject) =>
  differenceInCalendarDays(
    issue.resolvedAt ? parseISO(issue.resolvedAt) : new Date(),
    parseISO(issue.createdAt),
  );

/** Open a week or more = red; less = orange. */
const ageLook = (days: number) => ({
  label: days === 0 ? 'Sot' : pluralize(days, 'ditë', 'ditë'),
  tone: days >= 7 ? ('danger' as const) : ('warning' as const),
  icon: IconClockHour4,
});

const HEADERS: TableHeader<IProjectIssueWithProject>[] = [
  {
    key: 'title',
    label: 'Problemi',
    render: (issue) => {
      const look = ISSUE_STATUS_LOOKS[issue.status];
      return (
        <ItemCell
          media={<IconTile icon={look.icon} tone={look.tone} size='sm' />}
          title={issue.title}
          subtitle={
            issue.status === IssueStatus.RESOLVED && issue.resolution ? (
              <span className='text-success-fg'>{issue.resolution}</span>
            ) : (
              (issue.detail ?? undefined)
            )
          }
        />
      );
    },
  },
  {
    key: 'project',
    label: 'Projekti',
    render: (issue) => (
      <Anchor
        component={Link}
        to={projectPath(issue.project.id)}
        className='text-sm text-primary-fg'
      >
        {issue.project.title}
      </Anchor>
    ),
  },
  {
    key: 'by',
    label: 'Shënuar nga',
    className: 'hidden lg:table-cell',
    render: (issue) => (
      <Box className='flex items-center gap-2'>
        <PersonAvatar person={issue.createdBy} size={24} />
        <Box className='min-w-0'>
          <Text className='truncate text-sm text-default'>
            {issue.createdBy?.fullName ?? '—'}
          </Text>
          <Text className='text-xs text-secondary'>
            {timeAgo(issue.createdAt)}
          </Text>
        </Box>
      </Box>
    ),
  },
  {
    key: 'age',
    label: 'Hapur prej',
    className: 'whitespace-nowrap',
    render: (issue) =>
      issue.status === IssueStatus.OPEN ? (
        <StatusPill look={ageLook(daysOpen(issue))} size='sm' />
      ) : (
        <StatusPill
          size='sm'
          look={{
            ...ISSUE_STATUS_LOOKS[IssueStatus.RESOLVED],
            label: `U zgjidh ${issue.resolvedAt ? formatDate(issue.resolvedAt, 'dd.MM') : ''}`,
          }}
        />
      ),
  },
];

/** Phones: one line per problem. */
const mobileRow = (issue: IProjectIssueWithProject) => (
  <Box className='min-w-0'>
    <Text className='truncate text-sm font-semibold text-default'>
      {issue.title}
    </Text>
    <Text className='truncate text-xs text-secondary'>
      {issue.project.title} ·{' '}
      {issue.status === IssueStatus.OPEN
        ? `hapur ${ageLook(daysOpen(issue)).label}`
        : 'u zgjidh'}
    </Text>
  </Box>
);

/**
 * "Problemet": the problems of every project. Three numbers on top (open,
 * the oldest open one, solved), a toolbar (search left, open/solved
 * right), then a table like the stock ones: the problem, its project, who
 * noted it and for how long it has been open. A row opens its project.
 */
const ProjectIssuesTab = () => {
  const navigate = useNavigate();
  const [status, setStatus] = useState<IssueStatus>(IssueStatus.OPEN);
  const [search, setSearch] = useState('');
  const open = useAllProjectIssues(IssueStatus.OPEN);
  const solved = useAllProjectIssues(IssueStatus.RESOLVED);
  const current = status === IssueStatus.OPEN ? open : solved;
  const issues = useMemo(() => current.data ?? [], [current.data]);

  const term = search.trim().toLowerCase();
  const shown = term
    ? issues.filter((i) =>
        [i.title, i.detail, i.project.title, i.createdBy?.fullName]
          .filter(Boolean)
          .some((text) => text!.toLowerCase().includes(term)),
      )
    : issues;
  const openList = open.data ?? [];
  const oldest = openList.reduce((max, i) => Math.max(max, daysOpen(i)), 0);

  return (
    <Box className='flex flex-col gap-4'>
      <Box className='grid gap-3 sm:grid-cols-3'>
        <StatCard
          layout='tile'
          icon={IconTool}
          label='Të hapura'
          value={open.isLoading ? '…' : openList.length}
          note='presin zgjidhje'
          tone={openList.length > 0 ? 'danger' : 'neutral'}
          highlight={openList.length > 0}
          onClick={() => setStatus(IssueStatus.OPEN)}
        />
        <StatCard
          layout='tile'
          icon={IconClockHour4}
          label='Më i vjetri'
          value={openList.length ? pluralize(oldest, 'ditë', 'ditë') : '—'}
          note='që kur u shënua'
          tone={oldest >= 7 ? 'warning' : 'neutral'}
          highlight={oldest >= 7}
        />
        <StatCard
          layout='tile'
          icon={IconCircleCheck}
          label='Të zgjidhura'
          value={solved.isLoading ? '…' : (solved.data?.length ?? 0)}
          note='gjithsej'
          tone='success'
          onClick={() => setStatus(IssueStatus.RESOLVED)}
        />
      </Box>

      <Card
        padding='sm'
        className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder='Kërko: problemi, projekti, personi…'
          label='Kërko problemin'
          className='sm:w-80'
        />
        <SegmentedControl
          size='sm'
          aria-label='Cilat probleme'
          data={ISSUE_STATUS_OPTIONS.map((o) => ({
            value: o.value,
            label: `${o.label} ${o.value === IssueStatus.OPEN ? openList.length : (solved.data?.length ?? '')}`,
          }))}
          value={status}
          onChange={(value) => setStatus(value as IssueStatus)}
        />
      </Card>

      <LoadState
        loading={current.isLoading}
        error={current.isError ? PROJECT_LOAD_ERRORS.issues : null}
        empty={
          issues.length === 0 && (
            <EmptyState
              icon={status === IssueStatus.OPEN ? IconCircleCheck : IconTool}
              compact
            >
              {status === IssueStatus.OPEN
                ? 'Nuk ka asnjë problem të hapur. ✓'
                : 'Ende nuk është zgjidhur asnjë problem.'}
            </EmptyState>
          )
        }
      >
        <DpTable
          headers={HEADERS}
          data={shown}
          getRowKey={(i) => i.id}
          emptyText='Asnjë problem nuk përputhet me kërkimin.'
          mobileRow={mobileRow}
          onRowClick={(i) => void navigate(projectPath(i.project.id))}
          rowLabel={(i) => `Hap projektin ${i.project.title}`}
        />
      </LoadState>
    </Box>
  );
};

export default ProjectIssuesTab;
