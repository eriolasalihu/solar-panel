import { Box, Text } from '@mantine/core';
import {
  IconAlertTriangle,
  IconChevronRight,
  IconClockExclamation,
} from '@tabler/icons-react';
import { DpTable, ItemCell, StatusPill, TagPill } from '@/components/common';
import {
  FIELD_MISSING_REPORT_LOOK,
  FIELD_PHASE_ORDER,
  FIELD_PHASE_SHORT,
  fieldPct,
  fieldPhaseNumber,
  fieldProgressText,
} from '@/config';
import type { FieldProjectSummary, TableHeader } from '@/interfaces';
import { formatDate, pluralize, timeAgo } from '@/utils';
import FieldProgressBar from './FieldProgressBar';
import PhaseMiniBars from './PhaseMiniBars';

type Row = FieldProjectSummary & { missingToday: boolean };

const day = (d: string | null) => (d ? formatDate(d, 'd MMM') : '—');

const placeLine = (p: Row) =>
  [p.location, p.contractor?.name].filter(Boolean).join(' · ') || '—';

/** "3. Shtyllat" and, under it, "310 / 576 shtylla". */
const PhaseCell = ({ p }: { p: Row }) => {
  if (!p.currentPhase) {
    return (
      <Text className='text-sm text-success-fg'>
        Të {FIELD_PHASE_ORDER.length} fazat të kryera
      </Text>
    );
  }
  const current = p.phases.find((ph) => ph.phase === p.currentPhase);
  const progress =
    current && fieldProgressText(current.done, current.total, current.unit);
  return (
    <Box className='min-w-0'>
      <Text className='truncate text-sm text-default'>
        {fieldPhaseNumber(p.currentPhase)}. {FIELD_PHASE_SHORT[p.currentPhase]}
      </Text>
      {progress && (
        <Text className='truncate text-xs tabular-nums text-secondary'>
          {progress}
        </Text>
      )}
    </Box>
  );
};

const ProgressCell = ({ p }: { p: Row }) => {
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
};

/** Late, open problems, today's report missing; a dash when all is well. */
const StateCell = ({ p }: { p: Row }) => {
  if (!p.late && !p.missingToday && p.openProblems === 0) {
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
      {p.missingToday && (
        <StatusPill
          look={{ ...FIELD_MISSING_REPORT_LOOK, label: 'Mungon sot' }}
          size='sm'
        />
      )}
    </Box>
  );
};

/** The forecast end; "+7 ditë" in red when late; the plan's date under it. */
const ForecastCell = ({ p }: { p: Row }) => (
  <Box className='whitespace-nowrap'>
    <Text className='text-sm tabular-nums text-default'>
      {day(p.forecastEnd)}
      {p.late && p.lateDays ? (
        <span className='ml-1 font-semibold text-danger-fg'>
          +{p.lateDays} ditë
        </span>
      ) : null}
    </Text>
    <Text className='text-xs tabular-nums text-tertiary'>
      plani {day(p.plannedEnd)}
    </Text>
  </Box>
);

const HEADERS: TableHeader<Row>[] = [
  {
    key: 'title',
    label: 'Projekti',
    render: (p) => (
      <Box className='max-w-[18rem] 2xl:max-w-[24rem]'>
        <ItemCell title={p.title} subtitle={placeLine(p)} />
      </Box>
    ),
  },
  {
    key: 'fieldPct',
    label: 'Progresi',
    className: 'w-[160px]',
    render: (p) => <ProgressCell p={p} />,
  },
  {
    key: 'currentPhase',
    label: 'Faza',
    render: (p) => <PhaseCell p={p} />,
  },
  {
    key: 'phases',
    label: 'Fazat 0–9',
    className: 'hidden xl:table-cell w-[9.5rem]',
    render: (p) => (
      <PhaseMiniBars
        phases={p.phases}
        current={p.currentPhase}
        late={p.late}
        size='sm'
        className='w-[8.5rem]'
      />
    ),
  },
  {
    key: 'state',
    label: 'Gjendja',
    render: (p) => <StateCell p={p} />,
  },
  {
    key: 'lastReportAt',
    label: 'Raporti i fundit',
    className: 'hidden lg:table-cell whitespace-nowrap',
    render: (p) => (
      <Text className='text-sm text-secondary'>
        {p.lastReportAt ? timeAgo(p.lastReportAt) : 'Ende pa raporte'}
      </Text>
    ),
  },
  {
    key: 'forecastEnd',
    label: 'Parashikimi',
    render: (p) => <ForecastCell p={p} />,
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

/** Phones: one compact block per project. */
const mobileRow = (p: Row) => (
  <Box className='flex flex-col gap-1.5'>
    <Box className='flex items-start justify-between gap-3'>
      <Box className='min-w-0'>
        <Text className='truncate text-sm font-semibold text-default'>
          {p.title}
        </Text>
        <Text className='truncate text-xs text-secondary'>
          {p.currentPhase
            ? `${fieldPhaseNumber(p.currentPhase)}. ${FIELD_PHASE_SHORT[p.currentPhase]}`
            : 'Të gjitha të kryera'}
          {p.lastReportAt ? ` · ${timeAgo(p.lastReportAt)}` : ''}
        </Text>
      </Box>
      <Text
        className={`shrink-0 text-sm font-semibold tabular-nums ${
          p.late ? 'text-danger-fg' : 'text-navy-fg'
        }`}
      >
        {fieldPct(p.fieldPct)}%
      </Text>
    </Box>
    <PhaseMiniBars
      phases={p.phases}
      current={p.currentPhase}
      late={p.late}
      size='sm'
    />
    {(p.late || p.missingToday || p.openProblems > 0) && <StateCell p={p} />}
  </Box>
);

/**
 * "Fazat e Projektit" as an admin table, like the engineer's Terreni:
 * the project (place · contractor), the field progress bar and %, the
 * current phase, the 10 phase bars, late / problems / missing report,
 * the last report and the forecast against the plan. A row opens the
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
  // DpTable carries its own top margin; the page's gap is enough.
  <Box className='-mt-4'>
    <DpTable
      headers={HEADERS}
      data={rows}
      getRowKey={(r) => r.projectId}
      emptyText={emptyText}
      minWidth={900}
      mobileRow={mobileRow}
      onRowClick={onOpen}
      rowLabel={(r) => `Hap ${r.title}`}
    />
  </Box>
);

export default FieldOverviewTable;
