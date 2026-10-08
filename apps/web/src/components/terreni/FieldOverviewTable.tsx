import { Box, Progress, Text } from '@mantine/core';
import { IconAlertTriangle, IconClockExclamation } from '@tabler/icons-react';
import { DpTable, TagPill } from '@/components/common';
import { PhaseSketch } from '@/components/field';
import {
  FIELD_PHASE_SHORT,
  fieldPct,
  fieldPhaseNumber,
  fieldProgressText,
} from '@/config';
import type { FieldProjectSummary, TableHeader } from '@/interfaces';
import { formatDate, timeAgo } from '@/utils';
import PhaseMiniBars from './PhaseMiniBars';

type Row = FieldProjectSummary & { missingToday: boolean };

const day = (d: string | null) => (d ? formatDate(d, 'd MMM') : '—');

const CurrentPhase = ({ p }: { p: Row }) => {
  if (!p.currentPhase) {
    return <Text className='text-sm text-success-fg'>Të gjitha të kryera</Text>;
  }
  const current = p.phases.find((ph) => ph.phase === p.currentPhase);
  const progress =
    current && fieldProgressText(current.done, current.total, current.unit);
  return (
    <Box className='flex min-w-0 items-center gap-2'>
      <PhaseSketch phase={p.currentPhase} size='icon' className='w-8' />
      <Box className='min-w-0'>
        <Text className='truncate text-sm font-medium text-default'>
          {fieldPhaseNumber(p.currentPhase)}.{' '}
          {FIELD_PHASE_SHORT[p.currentPhase]}
        </Text>
        {progress && (
          <Text className='truncate text-[13px] tabular-nums text-secondary'>
            {progress}
          </Text>
        )}
      </Box>
    </Box>
  );
};

const Forecast = ({ p }: { p: Row }) => (
  <Box className='whitespace-nowrap'>
    <Text
      className={`text-sm font-medium tabular-nums ${p.late ? 'text-danger-fg' : 'text-default'}`}
    >
      {day(p.forecastEnd)}
      {p.late && p.lateDays ? ` (+${p.lateDays} ditë)` : ''}
    </Text>
    <Text className='text-[13px] tabular-nums text-secondary'>
      plani {day(p.plannedEnd)}
    </Text>
  </Box>
);

const HEADERS: TableHeader<Row>[] = [
  {
    key: 'title',
    label: 'Projekti',
    render: (p) => (
      <Box className='min-w-0 max-w-[16rem] 2xl:max-w-[22rem]'>
        <Text
          className='truncate text-sm font-medium text-default'
          title={p.title}
        >
          {p.title}
        </Text>
        <Text className='truncate text-[13px] text-secondary'>
          {[p.location, p.contractor?.name].filter(Boolean).join(' · ') || '—'}
        </Text>
      </Box>
    ),
  },
  {
    key: 'currentPhase',
    label: 'Faza aktuale',
    render: (p) => <CurrentPhase p={p} />,
  },
  {
    key: 'phases',
    label: 'Fazat 0–9',
    className: 'hidden lg:table-cell w-[13rem]',
    render: (p) => (
      <PhaseMiniBars
        phases={p.phases}
        current={p.currentPhase}
        late={p.late}
        size='sm'
        className='w-[12rem]'
      />
    ),
  },
  {
    key: 'fieldPct',
    label: 'Terreni',
    className: 'whitespace-nowrap',
    render: (p) => (
      <Box className='flex items-center gap-2'>
        <Progress
          value={fieldPct(p.fieldPct)}
          size='sm'
          radius='xl'
          className='w-16 max-xl:hidden'
          color={p.late ? 'danger' : 'brand'}
          aria-hidden
        />
        <Text className='text-sm font-semibold tabular-nums text-default'>
          {fieldPct(p.fieldPct)}%
        </Text>
      </Box>
    ),
  },
  {
    key: 'lastReportAt',
    label: 'Raporti i fundit',
    className: 'hidden md:table-cell whitespace-nowrap',
    render: (p) =>
      p.missingToday ? (
        <TagPill label='Mungon sot' tone='danger' />
      ) : (
        <Text className='text-sm text-secondary'>
          {p.lastReportAt ? timeAgo(p.lastReportAt) : '—'}
        </Text>
      ),
  },
  {
    key: 'forecastEnd',
    label: 'Parashikimi',
    className: 'hidden md:table-cell',
    render: (p) => <Forecast p={p} />,
  },
  {
    key: 'openProblems',
    label: 'Probleme',
    className: 'hidden xl:table-cell whitespace-nowrap',
    render: (p) =>
      p.openProblems > 0 ? (
        <TagPill
          label={String(p.openProblems)}
          tone='warning'
          icon={IconAlertTriangle}
        />
      ) : (
        <Text className='text-sm text-tertiary'>0</Text>
      ),
  },
];

/** Phones: one line per project. */
const mobileRow = (p: Row) => (
  <Box className='flex flex-col gap-2'>
    <Box className='flex items-start justify-between gap-3'>
      <Box className='min-w-0'>
        <Text className='line-clamp-2 text-base font-semibold leading-snug text-default'>
          {p.title}
        </Text>
        <Text className='truncate text-sm text-secondary'>
          {p.currentPhase
            ? `${fieldPhaseNumber(p.currentPhase)}. ${FIELD_PHASE_SHORT[p.currentPhase]}`
            : 'Të gjitha të kryera'}
          {p.lastReportAt ? ` · ${timeAgo(p.lastReportAt)}` : ''}
        </Text>
      </Box>
      <Text className='shrink-0 text-lg font-bold tabular-nums text-navy-fg'>
        {fieldPct(p.fieldPct)}%
      </Text>
    </Box>
    <PhaseMiniBars
      phases={p.phases}
      current={p.currentPhase}
      late={p.late}
      size='sm'
    />
    {(p.late || p.missingToday || p.openProblems > 0) && (
      <Box className='flex flex-wrap gap-1.5'>
        {p.late && (
          <TagPill
            label={p.lateDays ? `Vonohet ${p.lateDays} ditë` : 'Vonohet'}
            tone='danger'
            icon={IconClockExclamation}
          />
        )}
        {p.missingToday && <TagPill label='Raporti mungon sot' tone='danger' />}
        {p.openProblems > 0 && (
          <TagPill
            label={`${p.openProblems} probleme`}
            tone='warning'
            icon={IconAlertTriangle}
          />
        )}
      </Box>
    )}
  </Box>
);

/**
 * "Fazat e Projektit" as an admin table: project, current phase with its
 * sketch, the 10 phase bars, the field %, the last report (or "Mungon
 * sot"), the forecast against the plan, open problems. A row opens the
 * project's drawer; phones get one compact block per project.
 */
const FieldOverviewTable = ({
  rows,
  emptyText,
  onOpen,
}: {
  rows: Row[];
  emptyText: string;
  onOpen: (row: Row) => void;
}) => (
  <Box className='-mt-4'>
    <DpTable
      headers={HEADERS}
      data={rows}
      getRowKey={(r) => r.projectId}
      emptyText={emptyText}
      stickyHeader
      mobileRow={mobileRow}
      onRowClick={onOpen}
      rowLabel={(r) => `Hap ${r.title}`}
    />
  </Box>
);

export default FieldOverviewTable;
