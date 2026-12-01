import { Box, Table, Text } from '@mantine/core';
import { IconHourglassEmpty, type Icon } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import {
  Card,
  cx,
  EmptyState,
  SearchInput,
  StatusPill,
  TagPill,
} from '@/components/common';
import { formatCents } from '../format';
import {
  BILL_STATUS,
  BILL_TAG,
  COVERED,
  INSTALLMENT_STATUS,
  INVOICE_STATUS,
  lookOf,
  SUPPLIER_STATE,
} from '../format/labels';

/** A block of a later build phase: says what it will hold, nothing else. */
export const ComingLater = ({
  title,
  children,
  icon = IconHourglassEmpty,
}: {
  title: string;
  children: ReactNode;
  icon?: Icon;
}) => (
  <Card>
    <EmptyState compact icon={icon} title={title}>
      {children}
    </EmptyState>
  </Card>
);

// Pills stay on one line inside tables (a narrow column would split
// "E paguar" in two).
export const InstallmentPill = ({ status }: { status: string }) => (
  <span className='whitespace-nowrap'>
    <StatusPill look={lookOf(INSTALLMENT_STATUS, status)} size='sm' />
  </span>
);

export const InvoicePill = ({ status }: { status: string }) => (
  <span className='whitespace-nowrap'>
    <StatusPill look={lookOf(INVOICE_STATUS, status)} size='sm' />
  </span>
);

/** "€592,400.00" in tabular figures; "—" for null. */
export const Money = ({
  cents,
  strong,
  className,
}: {
  cents: number | null | undefined;
  strong?: boolean;
  className?: string;
}) => (
  <span
    className={`tabular-nums ${strong ? 'font-bold text-default' : ''} ${className ?? ''}`}
  >
    {cents == null ? '—' : formatCents(cents)}
  </span>
);

/** Two lines in a table cell: a bold title and a grey line under it. */
export const TwoLines = ({
  title,
  sub,
}: {
  title: ReactNode;
  sub?: ReactNode;
}) => (
  <Box className='min-w-0'>
    <Text className='text-sub font-bold text-default'>{title}</Text>
    {sub ? <Text className='text-caption text-secondary'>{sub}</Text> : null}
  </Box>
);

/** A thin progress bar for "Faturuar 70%" (one neutral brand tone). */
export const Bar = ({ ratio, label }: { ratio: number; label?: string }) => {
  const pct = Math.max(0, Math.min(1, ratio)) * 100;
  return (
    <Box className='min-w-[90px]'>
      {label ? (
        <Text className='mb-1 text-caption font-semibold text-default'>
          {label}
        </Text>
      ) : null}
      <Box
        className='h-1.5 w-full overflow-hidden rounded-full bg-surface-muted ring-1 ring-line'
        role='progressbar'
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <Box
          className='h-full rounded-full bg-primary'
          style={{ width: `${pct}%` }}
        />
      </Box>
    </Box>
  );
};

export const BillPill = ({ status }: { status: string }) => (
  <span className='whitespace-nowrap'>
    <StatusPill look={lookOf(BILL_STATUS, status)} size='sm' />
  </span>
);

export const SupplierStatePill = ({ state }: { state: string }) => (
  <span className='whitespace-nowrap'>
    <StatusPill look={lookOf(SUPPLIER_STATE, state)} size='sm' />
  </span>
);

export const CoveredPill = ({ kind }: { kind: string }) => (
  <span className='whitespace-nowrap'>
    <StatusPill look={lookOf(COVERED, kind)} size='sm' />
  </span>
);

/** "Ku shkon": Projekt · Stoku · Kompania. */
export const TagChip = ({ tag }: { tag: string }) => {
  const t = BILL_TAG[tag] ?? { label: tag, tone: 'neutral' as const };
  return (
    <span className='whitespace-nowrap'>
      <TagPill label={t.label} tone={t.tone} />
    </span>
  );
};

/** "Financuar nga ACE": an amount, or "E mbuluar" at zero or below (6.5). */
export const FinancedByAce = ({ cents }: { cents: number | null }) =>
  cents == null ? (
    <span className='text-secondary'>—</span>
  ) : cents <= 0 ? (
    <span className='whitespace-nowrap'>
      <TagPill label='E mbuluar' tone='success' />
    </span>
  ) : (
    <Money cents={cents} strong />
  );

/**
 * The row above every Financa list, the same on each page (as on the
 * app's other lists, e.g. Shpenzimet): the filters on the left, then the
 * search (300px) and the page's main button on the right; when the
 * filters don't leave room, those two move to the next line. On a phone
 * the filters scroll on their own line and the search takes the width.
 */
export const ListToolbar = ({
  filters,
  search,
  onSearch,
  searchLabel,
  action,
  space = 'top',
}: {
  /** FilterPills, or a few filter fields. */
  filters?: ReactNode;
  search: string;
  onSearch: (value: string) => void;
  /** Says what can be searched, e.g. "Kërko numrin, furnitorin". */
  searchLabel: string;
  /** The page's main button ("+ Faturë e re"). */
  action?: ReactNode;
  /** Its top space: 'none' when it opens a column (Dokumentet). */
  space?: 'top' | 'none';
}) => (
  <Box
    className={cx(
      'flex flex-wrap items-center gap-3',
      space === 'top' && 'mt-6',
    )}
  >
    <Box className='flex min-w-0 max-w-full flex-wrap items-center gap-2'>
      {filters}
    </Box>
    {/* Beside the filters while they fit, else on its own line (right). */}
    <Box className='ml-auto flex w-full items-center gap-3 sm:w-auto'>
      <SearchInput
        value={search}
        onChange={onSearch}
        placeholder={searchLabel}
        label={searchLabel}
        className='min-w-0 flex-1 sm:w-[300px] sm:flex-none'
      />
      {action && <Box className='shrink-0'>{action}</Box>}
    </Box>
  </Box>
);

/** Mantine's Table in Financa's look (see tableStyles.ts). */
export const FinanceTable = ({
  className,
  children,
  stickyHeader,
}: {
  className?: string;
  children: ReactNode;
  stickyHeader?: boolean;
}) => (
  <Table
    borderColor='rgb(var(--c-line))'
    highlightOnHover
    stickyHeader={stickyHeader}
    className={cx('w-full', className)}
    classNames={{
      th: '!px-3 !py-3 !text-caption !font-semibold !text-secondary',
      td: '!px-3 !py-3 align-top text-sub text-default',
    }}
  >
    {children}
  </Table>
);
