import {
  Box,
  Button,
  Modal,
  Select,
  Skeleton,
  Tabs,
  Text,
} from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import {
  IconAlertTriangle,
  IconArchive,
  IconCheck,
  IconChevronRight,
  IconClipboardText,
  IconPlus,
  IconHelmet,
  IconLock,
  IconUsers,
} from '@tabler/icons-react';
import { useContext, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  BAR_TAB,
  BAR_TABS_LIST,
  Callout,
  cx,
  DpPageHeader,
  DpPagination,
  DpTable,
  FilterPills,
  LoadState,
  TopBarCenterSlot,
} from '@/components/common';
import { usePagination, useRoles } from '@/hooks';
import type { TableHeader } from '@/interfaces';
import { ROUTE_PATHS } from '@/routes/paths';
import {
  activePhasesText,
  ArchiveTab,
  Banner,
  Bar,
  Chip,
  groupOf,
  LiveChip,
  nextAfter,
  queueLine,
  ReviewPanel,
  ReviewQueueList,
  type QueueFilter,
  type ReviewPager,
  RoofNoticeModal,
  TCard,
  TCardHeader,
  TEmpty,
} from '@/features/terreni/components';
import {
  formatDayOrToday,
  formatLastReport,
  formatPct,
  formatPhotos,
  formatTime,
  formatWorkDay,
} from '@/features/terreni/format';
import { useOfflineQueue } from '@/features/terreni/offline';
import {
  useReviewQueue,
  useReviewReport,
  useTerreniEvents,
  useTerreniMe,
  useTerreniProject,
  useTerreniProjects,
  useTerreniReport,
} from '@/features/terreni/queries';
import {
  TERRENI_PATHS,
  terreniArchivePath,
  terreniProjectPath,
  terreniReportPath,
  terreniReviewPath,
  terreniReviewQueuePath,
} from '../routes';
import {
  KULM_LIST_BANNER,
  PHASES_NOT_STARTED,
  type ProjectRow,
  REPORT_DEADLINE,
  type ReviewQueueItem,
  ROOF_NOTICE,
} from '@/features/terreni/shared';
import TerreniClosed from './TerreniClosed';
import '../terreni.css';

/**
 * The row's mount type has its phases: ground always, roofs once the
 * server says so (TERRENI_KULM_V1). The others show a notice and stay shut.
 */
const hasPhases = (row: ProjectRow) =>
  row.phasesAvailable ?? row.mountType === 'TOKE';

type ListTab = 'terren' | 'shqyrtim' | 'arkivi';

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
type Filter = 'te-gjitha' | 'toke' | 'kulm' | 'pa-raport' | 'probleme';

const LOAD_ERROR = 'Të dhënat e terrenit nuk u ngarkuan. Provoni përsëri.';

// ---------- Table cells ----------

const ProgressCell = ({ row }: { row: ProjectRow }) =>
  row.progress ? (
    <div className='grid grid-cols-[90px_auto] items-center gap-2.5'>
      <Bar pct={row.progress.pct} />
      <b className='tabular-nums text-default'>{formatPct(row.progress.pct)}</b>
    </div>
  ) : (
    <div className='grid grid-cols-[90px_auto] items-center gap-2.5'>
      <Bar pct={0} />
      <b className='tabular-nums text-secondary'>—</b>
    </div>
  );

const PhaseCell = ({ row }: { row: ProjectRow }) =>
  row.progress ? (
    <span className='text-default'>
      {activePhasesText(
        row.progress.phasesInProgress.length
          ? row.progress.phasesInProgress
          : row.progress.nextPhase
            ? [row.progress.nextPhase]
            : [],
        row.mountType !== 'TOKE',
      )}
    </span>
  ) : hasPhases(row) ? (
    <span className='text-secondary'>{PHASES_NOT_STARTED}</span>
  ) : (
    <span className='inline-flex items-center gap-1.5 text-secondary'>
      <IconLock size={14} aria-hidden className='text-tertiary' />
      {row.notice ?? ROOF_NOTICE}
    </span>
  );

const StateCell = ({ row }: { row: ProjectRow }) =>
  row.openProblems > 0 ? (
    <Chip tone='warning' icon={IconAlertTriangle}>
      {row.openProblems} probleme
    </Chip>
  ) : row.progress && !row.progress.gateOpen ? (
    <Chip tone='soft'>Para terrenit</Chip>
  ) : (
    <span className='text-secondary'>—</span>
  );

const LastReportCell = ({ row, today }: { row: ProjectRow; today: string }) => {
  if (!row.progress) return <span className='text-secondary'>—</span>;
  if (row.lastReport) {
    const isToday = row.lastReport.reportDate === today;
    return (
      <span className={isToday ? 'text-default' : 'text-secondary'}>
        {formatLastReport(
          today,
          row.lastReport.reportDate,
          row.lastReport.submittedAt,
        )}
      </span>
    );
  }
  return (
    <span className='text-secondary'>
      {row.hasReportToday === null ? 'Ende në zyrë' : 'Ende pa raporte'}
    </span>
  );
};

// ---------- The review queue ----------

const ReviewRow = ({
  item,
  today,
  canReview,
}: {
  item: ReviewQueueItem;
  today: string;
  canReview: boolean;
}) => {
  const review = useReviewReport();
  const { report } = item;
  return (
    <div className='grid gap-3 border-t border-line px-5 py-3.5 first:border-t-0 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] lg:items-center'>
      <div className='min-w-0'>
        <b className='text-default'>{report.projectTitle}</b>{' '}
        <Chip tone='primary'>
          {report.phase.nr} {report.phase.shortTitle}
        </Chip>
        <div className='mt-1 text-xs text-secondary'>
          {item.reporterLabel} ·{' '}
          {formatDayOrToday(today, report.reportDate).toLowerCase()}{' '}
          {formatTime(report.submittedAt)} ·{' '}
          {formatPhotos(report.photosUploaded)}
        </div>
      </div>
      <div className='flex flex-wrap gap-1.5'>
        {item.lineLabels.map((label) => (
          <Chip key={label} tone='soft' className='tabular-nums'>
            {label}
          </Chip>
        ))}
        {report.hasProblem && (
          <Chip tone='warning' icon={IconAlertTriangle}>
            problem
          </Chip>
        )}
        {report.warnings.length > 0 && (
          <Chip tone='danger' icon={IconAlertTriangle}>
            {report.warnings.length === 1
              ? 'paralajmërim'
              : `${report.warnings.length} paralajmërime`}
          </Chip>
        )}
      </div>
      <div className='flex gap-2'>
        <Button
          size='xs'
          variant='default'
          component={Link}
          to={terreniReviewPath(report.id)}
        >
          Shqyrto
        </Button>
        {canReview && (
          <Button
            size='xs'
            leftSection={<IconCheck size={14} aria-hidden />}
            loading={review.isPending}
            onClick={() =>
              review.mutate({ reportId: report.id, decision: 'APPROVED' })
            }
          >
            Mirato
          </Button>
        )}
      </div>
    </div>
  );
};

// ---------- "Raport ditor" from the list: pick the project first ----------

const PickProjectModal = ({
  rows,
  opened,
  onClose,
}: {
  rows: ProjectRow[];
  opened: boolean;
  onClose: () => void;
}) => {
  const navigate = useNavigate();
  const ground = rows.filter((r) => r.progress?.gateOpen);
  const [projectId, setProjectId] = useState<string | null>(
    ground[0] ? String(ground[0].id) : null,
  );
  const detail = useTerreniProject(projectId ? Number(projectId) : null);
  const phase =
    detail.data?.progress?.phasesInProgress.find((code) =>
      code.startsWith('F'),
    ) ??
    detail.data?.phases.find(
      (p) =>
        p.section === 'terren' &&
        p.progress.applicable &&
        p.progress.status !== 'kryer',
    )?.code ??
    null;
  return (
    <Modal opened={opened} onClose={onClose} title='Raport ditor' size='sm'>
      {ground.length === 0 ? (
        <Text className='text-sm text-secondary'>
          Asnjë projekt nuk e ka portën e terrenit të hapur.
        </Text>
      ) : (
        <Select
          label='Projekti'
          value={projectId}
          onChange={setProjectId}
          allowDeselect={false}
          data={ground.map((r) => ({ value: String(r.id), label: r.title }))}
        />
      )}
      <div className='mt-4 flex justify-end gap-2'>
        <Button variant='default' onClick={onClose}>
          Anulo
        </Button>
        <Button
          disabled={!projectId || !phase}
          loading={Boolean(projectId) && detail.isLoading}
          onClick={() =>
            projectId &&
            phase &&
            void navigate(terreniReportPath(Number(projectId), phase))
          }
        >
          Vazhdo
        </Button>
      </div>
    </Modal>
  );
};

/**
 * "Terreni": the projects (every mount type) with their progress, and
 * the reports waiting for review. Live. A roof project opens the notice;
 * a ground one opens its blueprint view. '/terreni/shqyrtim/:reportId'
 * renders the same page with the report's panel open.
 */
const TerreniListPage = () => {
  const { reportId = null } = useParams<{ reportId: string }>();
  const { pathname } = useLocation();
  // '/terreni/raportet/:reportId' opens a report over the archive (v2).
  const fromArchive = pathname.startsWith('/terreni/raportet/');
  const reviewId = fromArchive ? null : reportId;
  const archiveId = fromArchive ? reportId : null;
  const navigate = useNavigate();
  const [search, setSearch] = useSearchParams();
  const { live } = useTerreniEvents();
  const me = useTerreniMe();
  const { isAdmin } = useRoles();
  const canReview = me.capabilities.review;
  const projects = useTerreniProjects(!me.closed);
  const queue = useReviewQueue(canReview);
  const offline = useOfflineQueue();
  const [filter, setFilter] = useState<Filter>('te-gjitha');
  const [roof, setRoof] = useState<ProjectRow | null>(null);
  const [picking, setPicking] = useState(false);
  const review = useTerreniReport(reviewId ?? archiveId);
  // Raporti v2 (SPEC §6.1): the queue in three headings; on a wide screen
  // the open report sits beside it, else it opens over it.
  const v2 = Boolean(me.data?.raportiV2);
  const wide = useMediaQuery('(min-width: 75em)') ?? false;
  const split = v2 && wide;
  // The dark top bar's middle (from a tablet up), where the tabs go.
  const barCenter = useContext(TopBarCenterSlot);
  const canArchive = v2 && Boolean(me.capabilities.archive);
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('te-gjitha');
  const queueItems = queue.data?.items ?? [];
  const ordered = queueItems.filter(
    (i) => queueFilter === 'te-gjitha' || groupOf(i) === queueFilter,
  );
  const at = reviewId ? ordered.findIndex((i) => i.report.id === reviewId) : -1;
  const openReview = (id: string) => void navigate(terreniReviewPath(id));
  const pager: ReviewPager | undefined =
    v2 && at >= 0
      ? {
          index: at + 1,
          total: ordered.length,
          prev: at > 0 ? () => openReview(ordered[at - 1]!.report.id) : null,
          next:
            at < ordered.length - 1
              ? () => openReview(ordered[at + 1]!.report.id)
              : null,
          hasNext: ordered.length > 1,
        }
      : undefined;
  const closeReview = () =>
    void navigate(canReview ? terreniReviewQueuePath() : TERRENI_PATHS.LIST);
  // After a decision the next report in the queue opens by itself.
  const afterDecision = () => {
    const next = reviewId && at >= 0 ? nextAfter(ordered, reviewId) : null;
    if (next) openReview(next.report.id);
    else closeReview();
  };
  const queued = queue.data?.items.find(
    (i) => i.report.id === reviewId,
  )?.report;

  const asked = search.get('tab');
  const tab: ListTab =
    (archiveId || asked === 'arkivi') && canArchive
      ? 'arkivi'
      : reviewId || asked === 'shqyrtim'
        ? 'shqyrtim'
        : 'terren';
  const setTab = (next: string | null) => {
    if (archiveId) {
      void navigate(
        next === 'arkivi'
          ? terreniArchivePath(search.get('dita'))
          : next === 'shqyrtim'
            ? terreniReviewQueuePath()
            : TERRENI_PATHS.LIST,
      );
      return;
    }
    setSearch(
      (prev) => {
        const copy = new URLSearchParams(prev);
        if (next === 'shqyrtim' || next === 'arkivi') copy.set('tab', next);
        else copy.delete('tab');
        if (next !== 'arkivi') copy.delete('dita');
        return copy;
      },
      { replace: true },
    );
  };

  const today = projects.data?.today ?? queue.data?.today ?? '';
  const dita = search.get('dita');
  const archiveDay = dita && ISO_DAY.test(dita) ? dita : today;
  const setArchiveDay = (day: string) =>
    setSearch(
      (prev) => {
        const copy = new URLSearchParams(prev);
        copy.set('tab', 'arkivi');
        if (day === today) copy.delete('dita');
        else copy.set('dita', day);
        return copy;
      },
      { replace: true },
    );
  const closeArchiveReport = () => void navigate(terreniArchivePath(dita));
  const rows = projects.data?.rows ?? [];
  const summary = projects.data?.summary;
  const missing = summary?.withoutReportToday ?? [];
  const counts = {
    'te-gjitha': rows.length,
    toke: rows.filter((r) => r.mountType === 'TOKE').length,
    kulm: rows.filter((r) => r.mountType !== 'TOKE').length,
    'pa-raport': rows.filter((r) => r.hasReportToday === false).length,
    probleme: rows.filter((r) => r.openProblems > 0).length,
  };
  const shown = rows.filter((r) => {
    if (filter === 'toke') return r.mountType === 'TOKE';
    if (filter === 'kulm') return r.mountType !== 'TOKE';
    if (filter === 'pa-raport') return r.hasReportToday === false;
    if (filter === 'probleme') return r.openProblems > 0;
    return true;
  });
  const pagination = usePagination(shown, 10, filter);
  const queueCount = queue.data?.items.length ?? summary?.reviewQueue ?? 0;

  const openRow = (row: ProjectRow) => {
    if (hasPhases(row)) void navigate(terreniProjectPath(row.id));
    else setRoof(row);
  };

  const headers: TableHeader<ProjectRow>[] = [
    {
      key: 'title',
      label: 'Projekti',
      render: (row) => (
        <div className='min-w-0'>
          <b className='block font-bold text-default'>
            {row.title}
            {row.capacityLabel ? `, ${row.capacityLabel}` : ''}
          </b>
          <span className='text-xs text-secondary'>
            {[
              row.location,
              row.mountType === 'TOKE' || row.progress ? row.client : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </div>
      ),
    },
    {
      key: 'mountType',
      label: 'Tipi',
      render: (row) => (
        <Chip tone={row.mountType === 'TOKE' ? 'primary' : 'soft'}>
          {row.mountTypeLabel}
        </Chip>
      ),
    },
    {
      key: 'progress',
      label: 'Progresi',
      render: (row) => <ProgressCell row={row} />,
    },
    {
      key: 'phase',
      label: 'Faza aktive',
      render: (row) => <PhaseCell row={row} />,
    },
    {
      key: 'state',
      label: 'Gjendja',
      render: (row) => <StateCell row={row} />,
    },
    {
      key: 'last',
      label: 'Raporti i fundit',
      render: (row) => <LastReportCell row={row} today={today} />,
    },
    {
      key: 'open',
      label: '',
      className: 'w-10',
      render: () => (
        <IconChevronRight size={16} aria-hidden className='text-tertiary' />
      ),
    },
  ];

  if (me.closed) {
    return (
      <Box className='flex flex-col gap-4'>
        <DpPageHeader title='Terreni' />
        <TerreniClosed />
      </Box>
    );
  }

  // The page's parts, one row of tabs. From a tablet up they sit in the
  // middle of the dark top bar, like Stoku's Normal/Doganor/Transporti
  // (the open one white); on a phone under the header, as before. In the
  // bar a tablet gets the short names, without icons.
  const tabList = (inBar: boolean) => {
    const long = inBar ? 'max-lg:hidden' : 'max-sm:hidden';
    const short = inBar ? 'lg:hidden' : 'sm:hidden';
    const tabClass = inBar ? BAR_TAB : undefined;
    return (
      <Tabs.List
        aria-label='Pjesët e Terrenit'
        className={inBar ? BAR_TABS_LIST : undefined}
      >
        {canReview && (
          <Tabs.Tab
            value='shqyrtim'
            className={tabClass}
            leftSection={
              <IconClipboardText size={16} aria-hidden className={long} />
            }
          >
            <span className={long}>Për shqyrtim</span>
            <span className={short}>Shqyrtim</span> ({queueCount})
          </Tabs.Tab>
        )}
        <Tabs.Tab
          value='terren'
          className={tabClass}
          leftSection={<IconHelmet size={16} aria-hidden className={long} />}
        >
          <span className={long}>Projektet në terren</span>
          <span className={short}>Në terren</span> ({rows.length})
        </Tabs.Tab>
        {canArchive && (
          <Tabs.Tab
            value='arkivi'
            aria-label='Arkivi i raporteve'
            className={tabClass}
            leftSection={<IconArchive size={16} aria-hidden className={long} />}
          >
            <span className={long}>Arkivi i raporteve</span>
            <span className={short}>Arkivi</span>
          </Tabs.Tab>
        )}
      </Tabs.List>
    );
  };

  return (
    <Tabs value={tab} onChange={setTab} keepMounted={false}>
      <Box className='flex flex-col gap-[18px]'>
        <DpPageHeader
          title='Terreni'
          description={
            tab === 'arkivi'
              ? 'Çdo raport nga terreni ruhet këtu. Gjeje sipas ditës, projektit, fazës ose numrit.'
              : v2 && canReview && today && queue.data
                ? `${formatWorkDay(today)} · ${queueLine(queueItems)}`
                : undefined
          }
          aside={
            <span className='flex flex-wrap items-center gap-x-3 gap-y-2'>
              <LiveChip live={live} />
              {offline.pending > 0 && (
                <Chip tone='warning'>
                  Në pritje për dërgim ({offline.pending})
                </Chip>
              )}
            </span>
          }
          action={
            <>
              {isAdmin && (
                <Button
                  variant='default'
                  component={Link}
                  to={ROUTE_PATHS.USERS}
                  leftSection={<IconUsers size={16} aria-hidden />}
                >
                  Punëtorët
                </Button>
              )}
              {me.capabilities.report && (
                <Button
                  leftSection={<IconPlus size={16} aria-hidden />}
                  onClick={() => setPicking(true)}
                >
                  Raport ditor
                </Button>
              )}
            </>
          }
        />
        {barCenter ? createPortal(tabList(true), barCenter) : tabList(false)}

        {canArchive && (
          <Tabs.Panel value='arkivi'>
            {archiveDay ? (
              <ArchiveTab
                date={archiveDay}
                today={today}
                onDate={setArchiveDay}
              />
            ) : (
              <Skeleton height={240} radius={18} />
            )}
          </Tabs.Panel>
        )}

        <Tabs.Panel value='shqyrtim'>
          {v2 ? (
            <LoadState
              loading={queue.isLoading}
              error={queue.isError ? LOAD_ERROR : null}
              rows={3}
              empty={null}
            >
              <div
                className={cx(
                  split &&
                    'grid grid-cols-[minmax(0,440px)_minmax(0,1fr)] items-start gap-[18px]',
                )}
              >
                <ReviewQueueList
                  items={queueItems}
                  today={today}
                  selectedId={reviewId}
                  filter={queueFilter}
                  onFilter={setQueueFilter}
                />
                {split && (
                  <ReviewPanel
                    inline
                    report={reviewId ? (queued ?? review.data ?? null) : null}
                    loading={Boolean(reviewId) && !queued && review.isLoading}
                    capabilities={me.capabilities}
                    onClose={closeReview}
                    pager={pager}
                    onDecided={afterDecision}
                  />
                )}
              </div>
            </LoadState>
          ) : (
            <LoadState
              loading={queue.isLoading}
              error={queue.isError ? LOAD_ERROR : null}
              rows={3}
              empty={
                queue.data && queue.data.items.length === 0 ? (
                  <TEmpty icon={IconClipboardText}>
                    Asnjë raport për shqyrtim.
                  </TEmpty>
                ) : null
              }
            >
              <TCard padding={false}>
                <div className='px-5 pt-[18px]'>
                  <TCardHeader
                    title='Raportet për shqyrtim'
                    sub={`Raportuesit e terrenit kanë dërguar ${queue.data?.items.length ?? 0} raporte. Inxhinieri i shqyrton dhe i miraton.`}
                  />
                </div>
                <div className='mt-2'>
                  {(queue.data?.items ?? []).map((item) => (
                    <ReviewRow
                      key={item.report.id}
                      item={item}
                      today={today}
                      canReview={canReview}
                    />
                  ))}
                </div>
              </TCard>
            </LoadState>
          )}
        </Tabs.Panel>

        <Tabs.Panel value='terren' className='flex flex-col gap-[18px]'>
          {missing.length > 0 && (
            <Banner tone='info'>
              <b>Ende pa raport sot (afati {REPORT_DEADLINE})</b>
              <br />
              {missing.map((m) => m.title).join(' · ')}
            </Banner>
          )}
          {projects.data?.kulmEnabled ? (
            <Banner tone='warn'>
              <b>{KULM_LIST_BANNER.strong}</b> {KULM_LIST_BANNER.rest}
            </Banner>
          ) : (
            <Banner tone='warn'>
              <b>
                Fazat e punës në këtë ekran vlejnë vetëm për projekte në tokë.
              </b>{' '}
              Projektet në kulme, fabrika dhe shtëpi kanë faza të tjera terreni,
              që do të ndërtohen veçmas — për to lista tregon “në përgatitje”.
            </Banner>
          )}
          <div>
            <FilterPills
              value={filter}
              onChange={setFilter}
              options={[
                {
                  value: 'te-gjitha',
                  label: 'Të gjitha',
                  count: counts['te-gjitha'],
                },
                { value: 'toke', label: 'Në tokë', count: counts.toke },
                { value: 'kulm', label: 'Në kulm', count: counts.kulm },
                {
                  value: 'pa-raport',
                  label: 'Pa raport',
                  count: counts['pa-raport'],
                },
                {
                  value: 'probleme',
                  label: 'Probleme',
                  count: counts.probleme,
                },
              ]}
            />
          </div>
          {projects.isLoading ? (
            <div
              className='flex flex-col gap-3'
              aria-busy='true'
              aria-label='Duke u ngarkuar'
            >
              <Skeleton height={56} radius={12} />
              <Skeleton height={56} radius={12} />
              <Skeleton height={56} radius={12} />
            </div>
          ) : projects.isError ? (
            <Callout tone='danger' role='alert'>
              {LOAD_ERROR}
            </Callout>
          ) : (
            <div className='-mt-4'>
              <DpTable
                headers={headers}
                data={pagination.pageItems}
                getRowKey={(row) => row.id}
                onRowClick={openRow}
                rowLabel={(row) => `Hap ${row.title}`}
                emptyText='Asnjë projekt në këtë filtër.'
                minWidth={900}
                mobileRow={(row) => (
                  <div className='min-w-0'>
                    <div className='flex flex-wrap items-center gap-2'>
                      <b className='min-w-0 truncate text-default'>
                        {row.title}
                        {row.capacityLabel ? `, ${row.capacityLabel}` : ''}
                      </b>
                      <Chip
                        tone={row.mountType === 'TOKE' ? 'primary' : 'soft'}
                      >
                        {row.mountTypeLabel}
                      </Chip>
                    </div>
                    <div className='mt-1 text-xs text-secondary'>
                      <PhaseCell row={row} />
                    </div>
                    <div
                      className={cx(
                        'mt-1.5 flex items-center gap-2',
                        !row.progress && 'hidden',
                      )}
                    >
                      <ProgressCell row={row} />
                      <StateCell row={row} />
                    </div>
                  </div>
                )}
              />
              <DpPagination pagination={pagination} className='mt-3' />
            </div>
          )}
        </Tabs.Panel>

        <RoofNoticeModal project={roof} onClose={() => setRoof(null)} />
        <PickProjectModal
          rows={rows}
          opened={picking}
          onClose={() => setPicking(false)}
        />
        {archiveId && (
          <ReviewPanel
            report={review.data ?? null}
            loading={review.isLoading}
            capabilities={me.capabilities}
            onClose={closeArchiveReport}
            onDecided={closeArchiveReport}
          />
        )}
        {!split && !archiveId && (
          <ReviewPanel
            report={reviewId ? (queued ?? review.data ?? null) : null}
            loading={Boolean(reviewId) && !queued && review.isLoading}
            capabilities={me.capabilities}
            onClose={closeReview}
            pager={pager}
            onDecided={v2 ? afterDecision : undefined}
          />
        )}
      </Box>
    </Tabs>
  );
};

export default TerreniListPage;
