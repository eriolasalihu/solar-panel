import {
  Anchor,
  Avatar,
  Box,
  Button,
  SegmentedControl,
  Text,
} from '@mantine/core';
import {
  IconCheck,
  IconCircleCheck,
  IconClockHour4,
  IconInfoCircle,
  IconTool,
} from '@tabler/icons-react';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAllProjectIssues, useProjects } from '@/api/queries';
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
  TagPill,
} from '@/components/common';
import { cx } from '@/components/common/cx';
import {
  ISSUE_STATUS_LOOKS,
  ISSUE_STATUS_OPTIONS,
  PROJECT_ACTIONS,
  PROJECT_LOAD_ERRORS,
  STAGE_BY_KEY,
} from '@/config';
import {
  IssueStatus,
  type IProjectIssueWithProject,
  type IProjectListItem,
  type TableHeader,
} from '@/interfaces';
import { projectPath } from '@/routes/paths';
import { formatDate, pluralize, timeAgo } from '@/utils';
import ResolveIssueModal from './ResolveIssueModal';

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

/** "U zgjidh 03.11": a solved problem's pill. */
const solvedLook = (issue: IProjectIssueWithProject) => ({
  ...ISSUE_STATUS_LOOKS[IssueStatus.RESOLVED],
  label: `U zgjidh ${issue.resolvedAt ? formatDate(issue.resolvedAt, 'dd.MM') : ''}`,
});

/** Came from a daily field report. */
const FieldTag = () => <TagPill label='Terreni' tone='success' />;

/**
 * Where the problem's project stands, under its name: "Faza 1 · Kërkesa &
 * vizita", then the days it is late, in red. Nothing until the projects
 * have loaded (or for a project the list doesn't hold).
 */
const StageWords = ({ project }: { project: IProjectListItem | undefined }) =>
  project ? (
    <Text className='text-caption text-secondary'>
      Faza {project.stageNumber} · {STAGE_BY_KEY[project.stage].label}
      {project.daysLate > 0 && (
        <>
          {' · '}
          <span className='whitespace-nowrap font-bold text-danger-fg'>
            {project.daysLate} ditë me vonesë
          </span>
        </>
      )}
    </Text>
  ) : null;

/** A small number beside a word of the open/solved switch. */
const CountBadge = ({ count, alarm }: { count: number; alarm: boolean }) => (
  <span
    className={cx(
      'flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums leading-none',
      alarm
        ? 'bg-danger-soft text-danger-fg'
        : 'bg-neutral-soft text-secondary',
    )}
  >
    {count}
  </span>
);

/**
 * A problem as a card (phones): how long it has been open, the problem
 * and its detail, its project with the stage, who noted it and when, and
 * "Zgjidhe" for an open one. The project's block opens the project.
 */
const IssueCard = ({
  issue,
  project,
  onResolve,
}: {
  issue: IProjectIssueWithProject;
  project: IProjectListItem | undefined;
  onResolve: () => void;
}) => {
  const open = issue.status === IssueStatus.OPEN;
  const age = ageLook(daysOpen(issue));
  return (
    <Card
      component='li'
      padding='none'
      className='flex flex-col gap-3 !rounded-card-sm p-4'
    >
      <Box className='flex flex-wrap items-center gap-1.5'>
        <StatusPill
          size='sm'
          look={
            open
              ? {
                  ...age,
                  label:
                    age.label === 'Sot' ? 'Hapur sot' : `Hapur ${age.label}`,
                }
              : solvedLook(issue)
          }
        />
        {issue.fieldReportId && <FieldTag />}
      </Box>
      <Box className='min-w-0'>
        <Text className='text-[15px] font-bold leading-snug text-default'>
          {issue.title}
        </Text>
        {!open && issue.resolution ? (
          <Text className='mt-1 text-sub text-success-fg'>
            {issue.resolution}
          </Text>
        ) : (
          issue.detail && (
            <Text className='mt-1 text-sub text-secondary'>{issue.detail}</Text>
          )
        )}
      </Box>
      <Link
        to={projectPath(issue.project.id)}
        aria-label={`Hap projektin ${issue.project.title}`}
        className='flex min-h-[52px] items-center gap-3 rounded-[14px] bg-surface-muted px-3 py-2.5 transition-colors hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
      >
        <Avatar
          name={issue.project.title}
          color='initials'
          variant='light'
          size={36}
          radius={11}
          aria-hidden
          classNames={{ placeholder: 'text-xs font-bold' }}
        />
        <Box className='min-w-0 flex-1'>
          <Text className='truncate text-sm font-bold text-primary-fg'>
            {issue.project.title}
          </Text>
          <StageWords project={project} />
        </Box>
      </Link>
      <Box className='flex items-center gap-2'>
        <PersonAvatar person={issue.createdBy} size={24} />
        <Text className='min-w-0 truncate text-caption text-secondary'>
          Shënuar nga {issue.createdBy?.fullName ?? '—'} ·{' '}
          {timeAgo(issue.createdAt)}
        </Text>
      </Box>
      {open && (
        <Button
          fullWidth
          leftSection={<IconCheck size={18} aria-hidden />}
          onClick={onResolve}
        >
          {PROJECT_ACTIONS.resolveIssue}
        </Button>
      )}
    </Card>
  );
};

/**
 * "Problemet": the problems of every project. Three numbers on top (open,
 * the oldest open one, solved), a toolbar (search left, open/solved
 * right), then a table like the stock ones: the problem, its project and
 * where that stands, who noted it, for how long it has been open, and
 * "Zgjidhe". A row opens its project. Phones get one card per problem.
 */
const ProjectIssuesTab = () => {
  const navigate = useNavigate();
  const [status, setStatus] = useState<IssueStatus>(IssueStatus.OPEN);
  const [search, setSearch] = useState('');
  const [resolving, setResolving] = useState<IProjectIssueWithProject | null>(
    null,
  );
  const open = useAllProjectIssues(IssueStatus.OPEN);
  const solved = useAllProjectIssues(IssueStatus.RESOLVED);
  // The board's projects (already loaded by the page): a problem shows
  // its project's stage and how late it is.
  const projects = useProjects().data;
  const byId = useMemo(
    () => new Map((projects ?? []).map((p) => [p.id, p])),
    [projects],
  );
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
  const oldestIssue = openList.reduce<IProjectIssueWithProject | null>(
    (max, i) => (max === null || daysOpen(i) > daysOpen(max) ? i : max),
    null,
  );
  const oldest = oldestIssue ? daysOpen(oldestIssue) : 0;
  const openProjects = new Set(openList.map((i) => i.project.id)).size;
  const solvedCount = solved.data?.length ?? 0;

  const headers = useMemo<TableHeader<IProjectIssueWithProject>[]>(
    () => [
      {
        key: 'title',
        label: 'Problemi',
        render: (issue) => {
          const look = ISSUE_STATUS_LOOKS[issue.status];
          const solvedHow =
            issue.status === IssueStatus.RESOLVED && issue.resolution;
          return (
            <ItemCell
              media={
                <IconTile
                  icon={look.icon}
                  tone={look.tone}
                  className='!h-11 !w-11 !rounded-[14px]'
                />
              }
              title={issue.title}
              subtitle={
                solvedHow || issue.detail || issue.fieldReportId ? (
                  <span className='flex flex-wrap items-center gap-x-2 gap-y-1'>
                    {solvedHow ? (
                      <span className='text-success-fg'>
                        {issue.resolution}
                      </span>
                    ) : (
                      issue.detail
                    )}
                    {issue.fieldReportId && <FieldTag />}
                  </span>
                ) : undefined
              }
            />
          );
        },
      },
      {
        key: 'project',
        label: 'Projekti',
        render: (issue) => (
          <Box className='min-w-0 max-w-[260px]'>
            <Anchor
              component={Link}
              to={projectPath(issue.project.id)}
              className='text-body font-bold leading-snug text-primary-fg'
            >
              {issue.project.title}
            </Anchor>
            <StageWords project={byId.get(issue.project.id)} />
          </Box>
        ),
      },
      {
        key: 'by',
        label: 'Shënuar nga',
        className: 'hidden lg:table-cell',
        render: (issue) => (
          <Box className='flex items-center gap-2.5'>
            <PersonAvatar person={issue.createdBy} size={32} />
            <Box className='min-w-0'>
              <Text className='truncate text-sm font-bold text-default'>
                {issue.createdBy?.fullName ?? '—'}
              </Text>
              <Text className='text-caption text-secondary'>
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
            <StatusPill size='sm' look={solvedLook(issue)} />
          ),
      },
      {
        key: 'resolve',
        label: '',
        className: 'w-px whitespace-nowrap text-right',
        render: (issue) =>
          issue.status === IssueStatus.OPEN ? (
            <Button
              variant='default'
              size='sm'
              aria-label={`${PROJECT_ACTIONS.resolveIssue}: ${issue.title}`}
              onClick={() => setResolving(issue)}
            >
              {PROJECT_ACTIONS.resolveIssue}
            </Button>
          ) : null,
      },
    ],
    [byId],
  );

  return (
    <Box className='flex flex-col gap-4'>
      <Box className='grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-[18px]'>
        <StatCard
          layout='tile'
          icon={IconTool}
          label='Të hapura'
          value={open.isLoading ? '…' : openList.length}
          note={
            openProjects > 0
              ? `presin zgjidhje · në ${pluralize(openProjects, 'projekt', 'projekte')}`
              : 'presin zgjidhje'
          }
          tone={openList.length > 0 ? 'danger' : 'neutral'}
          highlight={openList.length > 0}
          onClick={() => setStatus(IssueStatus.OPEN)}
        />
        <StatCard
          layout='tile'
          icon={IconClockHour4}
          label='Më i vjetri'
          value={openList.length ? pluralize(oldest, 'ditë', 'ditë') : '—'}
          note={
            oldestIssue
              ? `${oldestIssue.project.title} · që kur u shënua`
              : 'që kur u shënua'
          }
          tone={oldest >= 7 ? 'danger' : oldestIssue ? 'warning' : 'neutral'}
          colorValue={oldest >= 7}
        />
        <StatCard
          layout='tile'
          icon={IconCircleCheck}
          label='Të zgjidhura'
          value={solved.isLoading ? '…' : solvedCount}
          note='gjithsej'
          tone='success'
          onClick={() => setStatus(IssueStatus.RESOLVED)}
          className='max-sm:hidden'
        />
      </Box>

      <Box className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder='Kërko: problemi, projekti, personi…'
          label='Kërko problemin'
          className='sm:w-96'
        />
        <SegmentedControl
          aria-label='Cilat probleme'
          data={ISSUE_STATUS_OPTIONS.map((o) => {
            const isOpen = o.value === IssueStatus.OPEN;
            const count = isOpen ? openList.length : solvedCount;
            return {
              value: o.value,
              label: (
                <span className='flex items-center justify-center gap-2'>
                  {o.label}
                  {(isOpen ? !open.isLoading : !solved.isLoading) && (
                    <CountBadge count={count} alarm={isOpen && count > 0} />
                  )}
                </span>
              ),
            };
          })}
          value={status}
          onChange={(value) => setStatus(value as IssueStatus)}
        />
      </Box>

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
        {/* Phones: one card per problem. */}
        {shown.length > 0 && (
          <Box component='ul' className='flex flex-col gap-3 md:hidden'>
            {shown.map((issue) => (
              <IssueCard
                key={issue.id}
                issue={issue}
                project={byId.get(issue.project.id)}
                onResolve={() => setResolving(issue)}
              />
            ))}
          </Box>
        )}
        {/* The table from a tablet up; with nothing found it also says so
            on a phone. It draws its own card: the box drops its margin. */}
        <Box
          className={cx('[&>*]:mt-0', shown.length > 0 && 'hidden md:block')}
        >
          <DpTable
            headers={headers}
            data={shown}
            getRowKey={(i) => i.id}
            emptyText='Asnjë problem nuk përputhet me kërkimin.'
            onRowClick={(i) => void navigate(projectPath(i.project.id))}
            rowLabel={(i) => `Hap projektin ${i.project.title}`}
          />
        </Box>
      </LoadState>

      <Box className='flex items-start gap-3 rounded-tile bg-surface px-[18px] py-3.5 shadow-card dark:ring-1 dark:ring-line'>
        <IconInfoCircle
          size={20}
          aria-hidden
          className='mt-px shrink-0 text-secondary'
        />
        <Text className='text-sub text-secondary'>
          {`Problemet shënohen te profili i projektit, me «${PROJECT_ACTIONS.addIssue}».`}
        </Text>
      </Box>

      <ResolveIssueModal issue={resolving} onClose={() => setResolving(null)} />
    </Box>
  );
};

export default ProjectIssuesTab;
