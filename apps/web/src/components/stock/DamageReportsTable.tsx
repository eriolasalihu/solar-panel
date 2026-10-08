import { Anchor, Box, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import {
  DpTable,
  PersonAvatar,
  StatusPill,
  TagPill,
} from '@/components/common';
import { DAMAGE_LOCATIONS, DAMAGE_STATUS_LOOKS, DAMAGE_TEXT } from '@/config';
import { useStockActions } from '@/hooks';
import type { IDamageReport, TableHeader } from '@/interfaces';
import { ROUTE_PATHS, projectPath } from '@/routes/paths';
import { formatQuantity, pluralize, timeAgo } from '@/utils';
import DamageRowActions from './DamageRowActions';
import DamageThumb from './DamageThumb';

const C = DAMAGE_TEXT.columns;

/** "KON-PJ4 · 3 foto". */
const productMeta = (r: IDamageReport) =>
  [
    r.product.sku,
    r.photos.length > 0 && pluralize(r.photos.length, 'foto', 'foto'),
  ]
    .filter(Boolean)
    .join(' · ');

/** The shipment it came with, or the project it is for, as a link. */
const Source = ({ report: r }: { report: IDamageReport }) => {
  const to = r.shipment
    ? `${ROUTE_PATHS.STOCK}?tab=shipments`
    : r.project && projectPath(r.project.id);
  const label = r.shipment?.name ?? r.project?.title;
  if (!to || !label) {
    return <span className='text-tertiary'>{DAMAGE_TEXT.noSource}</span>;
  }
  return (
    <Anchor
      component={Link}
      to={to}
      className='block max-w-[10rem] truncate text-sm text-primary-fg 2xl:max-w-[16rem]'
      title={label}
    >
      {label}
    </Anchor>
  );
};

const HEADERS: TableHeader<IDamageReport>[] = [
  {
    key: 'product',
    label: C.product,
    render: (r) => (
      <Box className='flex min-w-0 max-w-[15rem] items-center gap-3 2xl:max-w-[22rem]'>
        <DamageThumb report={r} />
        <Box className='min-w-0'>
          <Text
            className='truncate text-sm font-medium text-default'
            title={r.product.name}
          >
            {r.product.name}
          </Text>
          <Text className='truncate text-[13px] text-secondary'>
            {productMeta(r)}
          </Text>
        </Box>
      </Box>
    ),
  },
  {
    key: 'quantity',
    label: C.quantity,
    className: 'whitespace-nowrap tabular-nums font-medium',
    render: (r) => formatQuantity(r.quantity, r.product.unit),
  },
  {
    key: 'location',
    label: C.location,
    className: 'whitespace-nowrap',
    render: (r) => (
      <TagPill
        label={DAMAGE_LOCATIONS[r.location].short}
        icon={DAMAGE_LOCATIONS[r.location].icon}
      />
    ),
  },
  {
    key: 'source',
    label: C.source,
    className: 'hidden xl:table-cell',
    render: (r) => <Source report={r} />,
  },
  {
    key: 'reporter',
    label: C.reporter,
    className: 'hidden lg:table-cell',
    render: (r) => (
      <Box className='flex min-w-0 items-center gap-2'>
        <PersonAvatar person={r.reportedBy} size={24} withTooltip={false} />
        <Box className='min-w-0 max-w-[8rem]'>
          <Text className='truncate text-sm text-default'>
            {r.reportedBy.fullName}
          </Text>
          <Text className='truncate text-[13px] text-secondary'>
            {timeAgo(r.createdAt)}
          </Text>
        </Box>
      </Box>
    ),
  },
  {
    key: 'status',
    label: C.status,
    className: 'whitespace-nowrap',
    render: (r) => (
      <StatusPill look={DAMAGE_STATUS_LOOKS[r.status]} size='sm' />
    ),
  },
];

/** Phones: one line per report. */
const mobileRow = (r: IDamageReport) => (
  <Box className='flex items-center gap-3'>
    <DamageThumb report={r} size='md' />
    <Box className='min-w-0 flex-1'>
      <Text className='line-clamp-2 text-base font-semibold leading-snug text-default'>
        {r.product.name}
      </Text>
      <Text className='truncate text-sm text-secondary'>
        {formatQuantity(r.quantity, r.product.unit)} ·{' '}
        {DAMAGE_LOCATIONS[r.location].short}
      </Text>
      <Box className='mt-1'>
        <StatusPill look={DAMAGE_STATUS_LOOKS[r.status]} size='sm' />
      </Box>
    </Box>
  </Box>
);

type DamageReportsTableProps = {
  reports: IDamageReport[];
  loading?: boolean;
  emptyText?: string;
  /** Inside a narrower panel (a product's page): without source and reporter. */
  compact?: boolean;
};

const COMPACT_HIDDEN = new Set(['source', 'reporter']);
const COMPACT_HEADERS = HEADERS.filter(
  (h) => !COMPACT_HIDDEN.has(String(h.key)),
);

/**
 * Damage reports as an admin table: photo and product, how many, where,
 * from what, who reported it, the status, and the actions. A row opens
 * the detail drawer; phones get one compact line per report.
 */
const DamageReportsTable = ({
  reports,
  loading,
  emptyText,
  compact = false,
}: DamageReportsTableProps) => {
  const open = useStockActions();
  return (
    <Box className='-mt-4'>
      <DpTable
        headers={compact ? COMPACT_HEADERS : HEADERS}
        data={reports}
        getRowKey={(r) => r.id}
        loading={loading}
        emptyText={emptyText}
        stickyHeader
        mobileRow={mobileRow}
        rowActions={(r) => <DamageRowActions report={r} />}
        onRowClick={(report) => open({ kind: 'damageDetails', report })}
        rowLabel={(r) =>
          `${DAMAGE_TEXT.details}: ${formatQuantity(r.quantity, r.product.unit)} ${r.product.name}`
        }
      />
    </Box>
  );
};

export default DamageReportsTable;
