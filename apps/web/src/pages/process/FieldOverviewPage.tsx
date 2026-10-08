import { Box, SegmentedControl, Text, TextInput } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFieldOverview } from '@/api/queries';
import {
  DpPageHeader,
  EmptyState,
  KpiStrip,
  LoadState,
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

/** Phones: 16px inputs (no zoom on focus) and 44px tall. */
const FIELD = { input: 'max-sm:h-11 max-sm:text-base' };

// "Fazat e Projektit" (/process): Edon and Vigan see every project's field
// work without a phone call — the numbers, today's photos, then one row
// per project (current phase, the 10 phases, %, last report, forecast
// against the plan, problems). Live; a row opens the project's drawer.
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

  const SHOWS: { value: Show; label: string }[] = [
    { value: 'ALL', label: 'Të gjitha' },
    { value: 'LATE', label: 'Vonohen' },
    { value: 'MISSING', label: 'Pa raport sot' },
    { value: 'PROBLEMS', label: 'Me probleme' },
  ];

  return (
    <>
      <DpPageHeader
        title={FIELD_TEXT.overviewTitle}
        description='Puna në terren e çdo projekti: faza, përqindja, fotot e ditës dhe parashikimi.'
        aside={<LiveBadge live={live} />}
        className='mb-6'
      />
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
          <KpiStrip
            items={[
              {
                label: 'Projekte në terren',
                value: rows.length,
                tone: 'primary',
              },
              {
                label: 'Për shqyrtim',
                value: data?.pendingReviewCount ?? 0,
                tone: 'warning',
                onClick: () => void navigate(ROUTE_PATHS.ENGINEER_FIELD),
              },
              {
                label: 'Raporte që mungojnë sot',
                value: counts.MISSING,
                tone: 'danger',
                onClick: () => toggle('MISSING'),
                active: show === 'MISSING',
              },
              {
                label: 'Vonohen',
                value: counts.LATE,
                tone: 'danger',
                onClick: () => toggle('LATE'),
                active: show === 'LATE',
              },
            ]}
          />

          <TodayPhotosStrip projects={rows} />

          <Box className='flex flex-col gap-2 lg:flex-row lg:items-center'>
            <Box className='-mx-4 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden'>
              <SegmentedControl
                aria-label='Shfaq'
                value={show}
                onChange={(v) => setShow(v as Show)}
                data={SHOWS.map((s) => ({
                  value: s.value,
                  label: (
                    <span>
                      {s.label}
                      <span className='ml-1.5 tabular-nums text-tertiary'>
                        {counts[s.value]}
                      </span>
                    </span>
                  ),
                }))}
                classNames={{
                  root: 'bg-surface-muted ring-1 ring-line',
                  label: 'whitespace-nowrap px-3 text-sm max-sm:py-2',
                }}
              />
            </Box>
            <TextInput
              size='sm'
              classNames={FIELD}
              className='lg:ml-auto lg:w-72'
              aria-label='Kërko projektin'
              placeholder='Kërko projektin, vendin, kontraktorin'
              leftSection={<IconSearch size={16} aria-hidden />}
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
            />
            <Text aria-live='polite' className='text-[13px] text-secondary'>
              {pluralize(shown.length, 'projekt', 'projekte')}
            </Text>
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
