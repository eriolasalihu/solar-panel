import { Box, SegmentedControl, Tabs, Text } from '@mantine/core';
import {
  IconAlertTriangle,
  IconChevronRight,
  IconClipboardX,
  IconClockExclamation,
  IconInbox,
  IconMapPin,
} from '@tabler/icons-react';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Callout,
  DpPagination,
  DpTable,
  EmptyState,
  ItemCell,
  LoadState,
  MasterDetail,
  SelectList,
  StatCard,
  StatusPill,
  TagPill,
} from '@/components/common';
import {
  FIELD_MISSING_REPORT_LOOK,
  FIELD_PHASE_SHORT,
  FIELD_TEXT,
  fieldPct,
  type Tone,
} from '@/config';
import { useOpenParam, usePagination } from '@/hooks';
import type {
  FieldOverview,
  FieldProjectSummary,
  FieldReport,
  TableHeader,
} from '@/interfaces';
import { engineerFieldProjectPath } from '@/routes/paths';
import { fieldZoneText, pluralize, timeAgo } from '@/utils';
import FieldProgressBar from './FieldProgressBar';
import FieldReportPills from './FieldReportPills';
import FieldReportThumb from './FieldReportThumb';
import FieldReviewDetail from './FieldReviewDetail';
import {
  fieldProjectPhaseLine,
  reportAuthor,
  reportStatusWord,
} from './hubText';

type HubTab = 'review' | 'projects';
type ProjectFilter = 'all' | 'missing' | 'late';

type FieldHubWideProps = {
  /** Reports waiting for review. */
  reports: FieldReport[];
  reportsLoading: boolean;
  reportsError: boolean;
  overview: FieldOverview | undefined;
  overviewLoading: boolean;
  overviewError: boolean;
  /** Projects whose report is missing today (only after the deadline). */
  missingIds: Set<number>;
  /** Opens the whole report in the drawer. */
  onOpenFull: (report: FieldReport) => void;
};

const zoneLine = (r: FieldReport) => {
  const zone = fieldZoneText(r.zone);
  return `${FIELD_PHASE_SHORT[r.phase]}${zone ? ` · ${zone}` : ''}`;
};

const reportHeaders: TableHeader<FieldReport>[] = [
  {
    key: 'report',
    label: 'Raporti',
    render: (r) => (
      <ItemCell
        media={<FieldReportThumb report={r} />}
        title={r.project.title}
        subtitle={zoneLine(r)}
      />
    ),
  },
  {
    key: 'from',
    label: 'Nga',
    render: (r) => (
      <Text className='text-sm text-default'>{reportAuthor(r)}</Text>
    ),
  },
  {
    key: 'when',
    label: 'Kur',
    className: 'w-[140px]',
    render: (r) => (
      <Text className='whitespace-nowrap text-sm text-secondary'>
        {timeAgo(r.createdAt)}
      </Text>
    ),
  },
  {
    key: 'state',
    label: 'Gjendja',
    render: (r) => <FieldReportPills report={r} />,
  },
  {
    key: 'open',
    label: '',
    className: 'w-10 text-right',
    render: () => (
      <IconChevronRight size={18} aria-hidden className='text-tertiary' />
    ),
  },
];

const projectHeaders = (
  missingIds: Set<number>,
): TableHeader<FieldProjectSummary>[] => [
  {
    key: 'title',
    label: 'Projekti',
    render: (p) => (
      <ItemCell
        title={p.title}
        subtitle={[p.location, p.contractor?.name].filter(Boolean).join(' · ')}
      />
    ),
  },
  {
    key: 'progress',
    label: 'Progresi',
    className: 'w-[180px]',
    render: (p) => {
      const pct = fieldPct(p.fieldPct);
      return (
        <Box className='flex items-center gap-2'>
          <Box className='min-w-0 flex-1'>
            <FieldProgressBar
              pct={pct}
              late={p.late}
              label={`Puna në terren: ${pct}%${p.late ? ', vonohet' : ''}`}
            />
          </Box>
          <Text
            className={`w-10 shrink-0 text-right text-sm font-semibold tabular-nums ${
              p.late ? 'text-danger-fg' : 'text-navy-fg'
            }`}
          >
            {pct}%
          </Text>
        </Box>
      );
    },
  },
  {
    key: 'phase',
    label: 'Faza',
    render: (p) => (
      <Text className='text-sm tabular-nums text-default'>
        {fieldProjectPhaseLine(p)}
      </Text>
    ),
  },
  {
    key: 'state',
    label: 'Gjendja',
    render: (p) => {
      const missing = missingIds.has(p.projectId);
      if (!p.late && !missing && p.openProblems === 0) {
        return <Text className='text-sm text-tertiary'>—</Text>;
      }
      return (
        <Box className='flex flex-wrap gap-1'>
          {p.late && (
            <TagPill
              label={p.lateDays ? `Vonohet ${p.lateDays} ditë` : 'Vonohet'}
              tone='danger'
              icon={IconClockExclamation}
            />
          )}
          {p.openProblems > 0 && (
            <TagPill
              label={pluralize(p.openProblems, 'problem', 'probleme')}
              tone='warning'
              icon={IconAlertTriangle}
            />
          )}
          {missing && (
            <StatusPill
              look={{ ...FIELD_MISSING_REPORT_LOOK, label: 'pa raport' }}
              size='sm'
            />
          )}
        </Box>
      );
    },
  },
  {
    key: 'last',
    label: 'Raporti i fundit',
    className: 'w-[150px]',
    render: (p) => (
      <Text className='whitespace-nowrap text-sm text-secondary'>
        {p.lastReportAt ? timeAgo(p.lastReportAt) : 'Ende pa raporte'}
      </Text>
    ),
  },
  {
    key: 'open',
    label: '',
    className: 'w-10 text-right',
    render: () => (
      <IconChevronRight size={18} aria-hidden className='text-tertiary' />
    ),
  },
];

/**
 * "Terreni" on a computer (lg and up): the three counts as admin tiles,
 * then two tabs. "Për shqyrtim" is an inbox: a table of the waiting
 * reports; a click opens one beside a narrow list (its id in `?report=`),
 * answered at the bottom; after "Prano" / "Kthe me shënim" the next one
 * opens by itself. "Projektet në terren" is a table of the projects; a
 * click opens the project's field view. Phones keep the cards.
 */
const FieldHubWide = ({
  reports,
  reportsLoading,
  reportsError,
  overview,
  overviewLoading,
  overviewError,
  missingIds,
  onOpenFull,
}: FieldHubWideProps) => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<HubTab>('review');
  const [filter, setFilter] = useState<ProjectFilter>('all');
  const [openId, setOpen] = useOpenParam('report');

  const projects = overview?.projects ?? [];
  const missing = overview?.missingReportsToday ?? [];
  const pastDeadline = overview?.deadlinePassed ?? true;
  const lateCount = projects.filter((p) => p.late).length;
  const pendingCount = overview?.pendingReviewCount ?? reports.length;

  // The open report stays on screen after it is answered and leaves the
  // list (the refetch can land first), until the next one opens; its
  // place in the list says which one is next.
  const lastOpen = useRef<{ report: FieldReport; index: number } | null>(null);
  const index = reports.findIndex((r) => r.id === openId);
  const found = reports[index];
  if (found) lastOpen.current = { report: found, index };
  const held =
    lastOpen.current?.report.id === openId ? lastOpen.current.report : null;
  const open = found ?? held;

  const openNext = () => {
    const rest = reports.filter((r) => r.id !== openId);
    const at = Math.min(lastOpen.current?.index ?? 0, rest.length - 1);
    setOpen(rest[at]?.id ?? null);
  };

  const reportPage = usePagination(reports);
  const shownProjects = projects.filter((p) => {
    if (filter === 'late') return p.late;
    if (filter === 'missing') return missingIds.has(p.projectId);
    return true;
  });
  const projectPage = usePagination(shownProjects);

  const showProjects = (f: ProjectFilter) => {
    setFilter(f);
    setTab('projects');
  };

  const stat = (
    value: number,
    label: string,
    icon: typeof IconInbox,
    tone: Extract<Tone, 'warning' | 'danger'>,
    onClick: () => void,
  ) => (
    <StatCard
      layout='tile'
      label={label}
      value={value}
      icon={icon}
      tone={value > 0 ? tone : 'neutral'}
      highlight={value > 0}
      onClick={onClick}
    />
  );

  const noReports = (
    <EmptyState compact icon={IconInbox}>
      Asnjë raport nuk pret shqyrtim ✓
    </EmptyState>
  );

  const review = (
    <LoadState
      loading={reportsLoading}
      error={reportsError ? FIELD_TEXT.loadError : null}
      empty={reports.length === 0 && !open ? noReports : null}
      rows={3}
    >
      <MasterDetail
        detail={
          open && (
            <FieldReviewDetail
              key={open.id}
              report={open}
              onClose={() => setOpen(null)}
              onReviewed={openNext}
              onOpenFull={onOpenFull}
            />
          )
        }
        listTitle={`Për shqyrtim (${reports.length})`}
        list={
          <SelectList
            items={reports}
            getKey={(r) => r.id}
            selectedKey={openId}
            onSelect={setOpen}
            empty={noReports}
            row={(r) => ({
              media: <FieldReportThumb report={r} />,
              title: r.project.title,
              subtitle: `${zoneLine(r)} · ${timeAgo(r.createdAt)}`,
              status: reportStatusWord(r),
            })}
          />
        }
      >
        <DpTable
          headers={reportHeaders}
          data={reportPage.pageItems}
          getRowKey={(r) => r.id}
          minWidth={820}
          onRowClick={(r) => setOpen(r.id)}
          rowLabel={(r) =>
            `Hap raportin: ${r.project.title}, ${FIELD_PHASE_SHORT[r.phase]}`
          }
        />
        <DpPagination pagination={reportPage} />
      </MasterDetail>
    </LoadState>
  );

  const filters: { value: ProjectFilter; label: string }[] = [
    { value: 'all', label: `Të gjitha ${projects.length}` },
    { value: 'missing', label: `Pa raport ${missingIds.size}` },
    { value: 'late', label: `Vonohen ${lateCount}` },
  ];

  const fieldProjects = (
    <Box className='flex flex-col'>
      {missing.length > 0 && (
        <Callout
          tone={pastDeadline ? 'danger' : 'info'}
          title={
            pastDeadline
              ? FIELD_TEXT.missingToday
              : `Ende pa raport sot (afati ${overview?.reportDeadline ?? '17:00'})`
          }
          className='mb-3'
        >
          <Text className='text-sm'>
            {missing.map((m) => m.title).join(' · ')}
          </Text>
        </Callout>
      )}
      <SegmentedControl
        size='sm'
        radius='xl'
        className='self-start'
        aria-label='Filtro projektet'
        data={filters}
        value={filter}
        onChange={(v) => setFilter(v as ProjectFilter)}
      />
      <LoadState
        loading={overviewLoading}
        error={overviewError ? FIELD_TEXT.loadError : null}
        empty={
          shownProjects.length === 0 && (
            <EmptyState compact icon={IconMapPin} className='mt-4'>
              {projects.length === 0
                ? 'Asnjë projekt në terren.'
                : 'Asnjë projekt me këtë filtër.'}
            </EmptyState>
          )
        }
        rows={3}
      >
        <DpTable
          headers={projectHeaders(missingIds)}
          data={projectPage.pageItems}
          getRowKey={(p) => p.projectId}
          minWidth={900}
          onRowClick={(p) =>
            void navigate(engineerFieldProjectPath(p.projectId))
          }
          rowLabel={(p) => `Hap ${p.title}`}
        />
        <DpPagination pagination={projectPage} />
      </LoadState>
    </Box>
  );

  return (
    <Box className='flex flex-col gap-5'>
      {/* Grey at 0, coloured only when something waits: the colour is news. */}
      <Box className='grid grid-cols-3 gap-3'>
        {stat(pendingCount, 'Për shqyrtim', IconInbox, 'warning', () =>
          setTab('review'),
        )}
        {stat(missingIds.size, 'Pa raport sot', IconClipboardX, 'danger', () =>
          showProjects('missing'),
        )}
        {stat(lateCount, 'Vonohen', IconClockExclamation, 'danger', () =>
          showProjects('late'),
        )}
      </Box>

      <Tabs
        value={tab}
        onChange={(v) => v && setTab(v as HubTab)}
        keepMounted={false}
        classNames={{
          tab: 'min-h-[40px] text-sm font-medium text-secondary data-[active=true]:text-primary-fg',
          panel: 'pt-4 [&>*]:mt-0',
        }}
      >
        <Tabs.List>
          <Tabs.Tab
            value='review'
            leftSection={<IconInbox size={16} aria-hidden />}
          >
            Për shqyrtim ({reports.length})
          </Tabs.Tab>
          <Tabs.Tab
            value='projects'
            leftSection={<IconMapPin size={16} aria-hidden />}
          >
            Projektet në terren ({projects.length})
          </Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value='review'>{review}</Tabs.Panel>
        <Tabs.Panel value='projects'>{fieldProjects}</Tabs.Panel>
      </Tabs>
    </Box>
  );
};

export default FieldHubWide;
