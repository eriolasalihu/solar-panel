import { Box, SegmentedControl, Text } from '@mantine/core';
import {
  IconClipboardX,
  IconClockExclamation,
  IconInbox,
  IconMapPin,
} from '@tabler/icons-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFieldOverview } from '@/api/queries';
import {
  DpPageHeader,
  EmptyState,
  LoadState,
  SearchInput,
  StatCard,
} from '@/components/common';
import {
  FieldOverviewTable,
  FieldProjectDrawer,
  LiveBadge,
  TodayPhotosStrip,
} from '@/components/terreni';
import { FIELD_TEXT } from '@/config';
import { useFieldEvents } from '@/hooks';
import { ROUTE_PATHS } from '@/routes/paths';
import { pluralize } from '@/utils';

type Show = 'ALL' | 'LATE' | 'MISSING' | 'PROBLEMS';

const SHOWS: { value: Show; label: string }[] = [
  { value: 'ALL', label: 'Të gjitha' },
  { value: 'LATE', label: 'Vonohen' },
  { value: 'MISSING', label: 'Pa raport sot' },
  { value: 'PROBLEMS', label: 'Me probleme' },
];

// "Fazat e Projektit" (/process): Edon and Vigan see every project's field
// work without a phone call. The band (title, live badge, search), four
// tiles (a click filters), today's photos, the filters with counts, then
// one row per project. Live; a row opens its drawer.
const FieldOverviewPage = () => {
  const { live } = useFieldEvents();
  const navigate = useNavigate();
  const { data, isLoading, isError } = useFieldOverview();
  const [show, setShow] = useState<Show>('ALL');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<number | null>(null);

  // "Mungon" only after the 17:00 deadline; before it, no report yet is normal.
  const missing = new Set(
    (data?.deadlinePassed === false
      ? []
      : (data?.missingReportsToday ?? [])
    ).map((m) => m.projectId),
  );
  const rows = (data?.projects ?? []).map((p) => ({
    ...p,
    missingToday: missing.has(p.projectId),
  }));
  const counts: Record<Show, number> = {
    ALL: rows.length,
    LATE: rows.filter((r) => r.late).length,
    MISSING: rows.filter((r) => r.missingToday).length,
    PROBLEMS: rows.filter((r) => r.openProblems > 0).length,
  };
  const pending = data?.pendingReviewCount ?? 0;
  const q = search.trim().toLowerCase();
  const shown = rows.filter(
    (r) =>
      (show === 'ALL' ||
        (show === 'LATE' && r.late) ||
        (show === 'MISSING' && r.missingToday) ||
        (show === 'PROBLEMS' && r.openProblems > 0)) &&
      (q === '' ||
        [r.title, r.location, r.code, r.contractor?.name]
          .filter(Boolean)
          .some((s) => String(s).toLowerCase().includes(q))),
  );
  const opened = rows.find((r) => r.projectId === openId) ?? null;
  const toggle = (next: Show) =>
    setShow((cur) => (cur === next ? 'ALL' : next));

  return (
    <>
      {/* The page's band: title, what it is for, the live badge, search. */}
      <Box className='-mx-4 -mt-4 mb-4 px-4 py-4 lg:-mx-5 lg:-mt-6 lg:mb-5 lg:px-5 lg:py-5'>
        <DpPageHeader
          title={FIELD_TEXT.overviewTitle}
          description='Puna në terren e çdo projekti: faza, përqindja, fotot e ditës dhe parashikimi.'
          action={
            <Box className='flex items-center gap-3'>
              <LiveBadge live={live} />
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder='Kërko projektin, vendin…'
                label='Kërko projektin'
                className='min-w-0 flex-1 sm:w-80 sm:flex-none'
              />
            </Box>
          }
        />
      </Box>

      <LoadState
        loading={isLoading}
        error={isError ? FIELD_TEXT.loadError : null}
        empty={
          rows.length === 0 && (
            <EmptyState title='Asnjë projekt në terren'>
              Kur Rroni krijon planin e terrenit për një projekt, ai shfaqet
              këtu me fazat dhe raportet e përditshme.
            </EmptyState>
          )
        }
        rows={4}
      >
        <Box className='flex flex-col gap-4'>
          {/* Grey at 0, coloured only when something waits: the colour is news. */}
          <Box className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
            <StatCard
              layout='tile'
              icon={IconMapPin}
              label='Projekte në terren'
              value={rows.length}
              note='me plan terreni'
              tone='primary'
              onClick={() => setShow('ALL')}
            />
            <StatCard
              layout='tile'
              icon={IconInbox}
              label='Për shqyrtim'
              value={pending}
              note='raporte që presin'
              tone={pending > 0 ? 'warning' : 'neutral'}
              highlight={pending > 0}
              onClick={() => void navigate(ROUTE_PATHS.ENGINEER_FIELD)}
            />
            <StatCard
              layout='tile'
              icon={IconClipboardX}
              label='Raporte që mungojnë sot'
              value={counts.MISSING}
              note={`afati ${data?.reportDeadline ?? '17:00'}`}
              tone={counts.MISSING > 0 ? 'danger' : 'neutral'}
              highlight={counts.MISSING > 0}
              onClick={() => toggle('MISSING')}
            />
            <StatCard
              layout='tile'
              icon={IconClockExclamation}
              label='Vonohen'
              value={counts.LATE}
              note='pas planit'
              tone={counts.LATE > 0 ? 'danger' : 'neutral'}
              highlight={counts.LATE > 0}
              onClick={() => toggle('LATE')}
            />
          </Box>

          <TodayPhotosStrip projects={rows} />

          {/* Above the table: how many are shown, and the filters. */}
          <Box className='flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between'>
            <Text
              aria-live='polite'
              className='text-sm font-medium text-secondary'
            >
              {pluralize(shown.length, 'projekt', 'projekte')}
            </Text>
            <Box className='-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden'>
              <SegmentedControl
                size='sm'
                aria-label='Shfaq'
                value={show}
                onChange={(v) => setShow(v as Show)}
                data={SHOWS.map((s) => ({
                  value: s.value,
                  label: `${s.label} ${counts[s.value]}`,
                }))}
                classNames={{ label: 'whitespace-nowrap' }}
              />
            </Box>
          </Box>

          <FieldOverviewTable
            rows={shown}
            emptyText='Asnjë projekt nuk përputhet me filtrin.'
            onOpen={(r) => setOpenId(r.projectId)}
          />
        </Box>
      </LoadState>

      <FieldProjectDrawer project={opened} onClose={() => setOpenId(null)} />
    </>
  );
};

export default FieldOverviewPage;
