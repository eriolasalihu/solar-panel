import { Anchor, Box, Button, Text } from '@mantine/core';
import {
  IconCash,
  IconCoins,
  IconFileInvoice,
  IconFlag,
  IconPlus,
  IconReceipt2,
} from '@tabler/icons-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ColumnChart, type ColumnSeries } from '@/components/charts';
import {
  Card,
  DpTable,
  FilterPills,
  IconTile,
  SectionHeader,
  StatCard,
} from '@/components/common';
import { FINANCE_SERIES_COLORS } from '@/config';
import { useListFilter } from '@/hooks';
import type { TableHeader } from '@/interfaces';
import type { ClientInvoice, InvoicesSummary } from '../api/types';
import {
  formatCents,
  formatCentsShort,
  formatFinanceDate,
  FINANCE_MONTHS,
  WAITING_BUCKETS,
} from '../format';
import { useFinanceCan } from '../hooks/useFinanceCan';
import { useClientInvoices, useFaturo, useInvoicesSummary } from '../queries';
import MarkPaidModal from './MarkPaidModal';
import NewInvoiceModal from './NewInvoiceModal';
import { contractPath, shareText } from './text';
import { InvoicePill, ListToolbar, Money, TwoLines } from './ui';

const FILTERS = [
  { value: 'ALL', label: 'Të gjitha' },
  { value: 'e_hapur', label: 'E hapur' },
  { value: 'pjeserisht', label: 'Pjesërisht e paguar' },
  { value: 'e_paguar', label: 'E paguar' },
  { value: 'e_anuluar', label: 'E anuluar' },
] as const;

const listOptions = {
  categoryOf: (i: ClientInvoice) => i.status,
  fields: (i: ClientInvoice) => [
    i.prodataNo ?? '',
    i.partner?.name ?? '',
    i.project?.title ?? '',
    i.installment?.contract.number ?? '',
  ],
};

/** Faturat e klientëve (8.2): invoices from Pro-Data, per këst or without one. */
const ClientInvoicesV2Tab = () => {
  const { data: summary } = useInvoicesSummary();
  const { data: invoices = [], isLoading, isError } = useClientInvoices();
  const { filter, setFilter, search, setSearch, results, countOf } =
    useListFilter(invoices, listOptions);
  const [newFor, setNewFor] = useState<{ installmentId: number | null } | null>(
    null,
  );
  const [paying, setPaying] = useState<ClientInvoice | null>(null);
  const can = useFinanceCan();

  const headers: TableHeader<ClientInvoice>[] = [
    {
      key: 'prodataNo',
      label: 'Nr. (Pro-Data)',
      render: (i) =>
        i.prodataNo ? (
          <Text className='text-sub font-bold text-default'>{i.prodataNo}</Text>
        ) : (
          <Text className='text-caption font-semibold text-warning-fg'>
            mungon numri i Pro-Data
          </Text>
        ),
    },
    {
      key: 'client',
      label: 'Klienti dhe projekti',
      render: (i) => (
        <TwoLines title={i.partner?.name ?? '—'} sub={i.project?.title} />
      ),
    },
    {
      key: 'installment',
      label: 'Kësti',
      render: (i) =>
        i.installment ? (
          <Anchor
            component={Link}
            to={contractPath(i.installment.contract.id)}
            className='text-sub'
          >
            {i.installment.label} · {shareText(i.installment.shareBp)}
          </Anchor>
        ) : (
          <Text className='whitespace-nowrap text-caption font-semibold text-secondary'>
            Pa këst
          </Text>
        ),
    },
    {
      key: 'issuedOn',
      label: 'Lëshuar',
      render: (i) => (
        <span className='whitespace-nowrap'>
          {formatFinanceDate(i.issuedOn, false)}
        </span>
      ),
    },
    {
      key: 'expectedOn',
      label: 'Pritet',
      render: (i) =>
        i.expectedOn && i.status !== 'e_paguar' && i.status !== 'e_anuluar'
          ? formatFinanceDate(i.expectedOn, false)
          : '—',
    },
    {
      key: 'gross',
      label: 'Shuma me TVSH',
      className: 'text-right',
      render: (i) => (
        <Money
          cents={i.grossCents}
          strong
          className={i.status === 'e_anuluar' ? 'line-through' : ''}
        />
      ),
    },
    {
      key: 'left',
      label: 'E mbetur',
      className: 'text-right',
      render: (i) => (i.leftCents > 0 ? <Money cents={i.leftCents} /> : '—'),
    },
    {
      key: 'status',
      label: 'Statusi',
      render: (i) => (
        <Box className='flex flex-col items-start gap-0.5'>
          <InvoicePill status={i.status} />
          {i.status === 'e_paguar' && i.payments.length > 0 && (
            <Text className='text-caption text-secondary'>
              më {formatFinanceDate(i.payments.at(-1)?.paidOn, false)}
            </Text>
          )}
          {i.cancelNote && (
            <Text className='text-caption text-secondary'>{i.cancelNote}</Text>
          )}
        </Box>
      ),
    },
  ];

  return (
    <>
      <Box className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
        <StatCard
          layout='tile'
          tone='primary'
          icon={IconFileInvoice}
          label='Faturuar'
          value={summary ? formatCents(summary.cards.invoicedCents) : '–'}
          note={summary ? `Viti ${summary.year} · pa faturat e anuluara` : '–'}
        />
        <StatCard
          layout='tile'
          tone='success'
          icon={IconCash}
          label='Arkëtuar'
          value={summary ? formatCents(summary.cards.collectedCents) : '–'}
          note={summary ? `Viti ${summary.year}` : '–'}
        />
        <StatCard
          layout='tile'
          tone='warning'
          icon={IconCoins}
          label='Për t’u arkëtuar'
          value={summary ? formatCents(summary.cards.toCollectCents) : '–'}
          note={
            summary
              ? `${summary.cards.openInvoices} ${summary.cards.openInvoices === 1 ? 'faturë e hapur' : 'fatura të hapura'}`
              : '–'
          }
        />
        <StatCard
          layout='tile'
          tone='info'
          icon={IconReceipt2}
          label='Pa faturuar nga kontratat'
          value={summary ? formatCents(summary.cards.notInvoicedCents) : '–'}
          note={
            summary ? `${summary.cards.notInvoicedInstallments} këste` : '–'
          }
        />
      </Box>

      {summary && summary.banner.length > 0 && (
        <Banner
          banner={summary.banner}
          canFaturo={can.faturo}
          canWrite={can.writeInvoices}
          onAdd={(installmentId) => setNewFor({ installmentId })}
        />
      )}

      {summary && (
        <Box className='mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]'>
          <MonthsChart months={summary.months} />
          <Waiting waiting={summary.waiting} />
        </Box>
      )}

      <ListToolbar
        filters={
          <FilterPills
            value={filter}
            onChange={setFilter}
            options={FILTERS.map((f) => ({
              value: f.value,
              label: f.label,
              count: countOf(f.value),
            }))}
          />
        }
        search={search}
        onSearch={setSearch}
        searchLabel='Kërko numrin, projektin, klientin'
        action={
          can.writeInvoices && (
            <Button
              leftSection={<IconPlus size={18} />}
              onClick={() => setNewFor({ installmentId: null })}
            >
              Faturë e re
            </Button>
          )
        }
      />

      <DpTable
        headers={headers}
        data={results}
        getRowKey={(i) => i.id}
        loading={isLoading}
        minWidth={1100}
        emptyText={
          isError
            ? 'Faturat nuk u ngarkuan. Kontrolloni internetin dhe rifreskoni faqen.'
            : invoices.length === 0
              ? 'Asnjë faturë ende. Shtoje të parën nga PDF-ja e Pro-Data-s.'
              : 'Asnjë faturë nuk përputhet me filtrin'
        }
        rowActions={(i) =>
          can.writeInvoices && i.leftCents > 0 && i.status !== 'e_anuluar' ? (
            <Button
              size='compact-xs'
              variant='light'
              onClick={() => setPaying(i)}
            >
              Shëno të paguar
            </Button>
          ) : null
        }
      />

      <NewInvoiceModal
        opened={newFor != null}
        installmentId={newFor?.installmentId ?? null}
        onClose={() => setNewFor(null)}
      />
      <MarkPaidModal invoice={paying} onClose={() => setPaying(null)} />
    </>
  );
};

// ---------- "Gati për faturim" ----------

const Banner = ({
  banner,
  canFaturo,
  canWrite,
  onAdd,
}: {
  banner: InvoicesSummary['banner'];
  canFaturo: boolean;
  canWrite: boolean;
  onAdd: (installmentId: number) => void;
}) => {
  const faturo = useFaturo();
  const total = banner.reduce((a, b) => a + b.amountCents, 0);
  return (
    <Card padding='lg' className='mt-5'>
      <Box className='mb-2 flex items-center gap-3'>
        <IconTile icon={IconFlag} tone='success' size='sm' />
        <Text className='text-lead font-bold text-default'>
          Gati për faturim: {banner.length}{' '}
          {banner.length === 1 ? 'këst' : 'këste'} · {formatCents(total)} me
          TVSH
        </Text>
      </Box>
      <Box className='divide-y divide-line'>
        {banner.map((b) => (
          <Box
            key={b.installmentId}
            className='flex flex-wrap items-center gap-3 py-2.5'
          >
            <Box className='min-w-0 flex-1'>
              <Text className='text-sub font-bold text-default'>
                {b.project?.title ?? ''} · {b.label}
              </Text>
              <Text className='text-caption text-secondary'>
                {b.client?.name ?? ''} ·{' '}
                {b.status === 'per_faturim'
                  ? 'pronari e dërgoi për faturim'
                  : 'pret vendimin e pronarit'}
              </Text>
            </Box>
            <Text className='text-sub font-bold tabular-nums text-default'>
              {formatCents(b.amountCents)}
            </Text>
            <Button
              size='compact-sm'
              variant='default'
              component={Link}
              to={contractPath(b.contractId)}
            >
              Shiko planin
            </Button>
            {b.status === 'per_faturim' && canWrite && (
              <Button size='compact-sm' onClick={() => onAdd(b.installmentId)}>
                Shto faturën nga Pro-Data
              </Button>
            )}
            {b.status === 'gati' && canFaturo && (
              <Button
                size='compact-sm'
                variant='light'
                loading={
                  faturo.isPending && faturo.variables === b.installmentId
                }
                onClick={() => faturo.mutate(b.installmentId)}
              >
                Faturo
              </Button>
            )}
          </Box>
        ))}
      </Box>
    </Card>
  );
};

// ---------- Chart and "Sa kohë presin" ----------

const SERIES: ColumnSeries[] = [
  { name: 'Faturuar', color: FINANCE_SERIES_COLORS.invoiced },
  { name: 'Arkëtuar', color: FINANCE_SERIES_COLORS.paid },
];

const MonthsChart = ({ months }: { months: InvoicesSummary['months'] }) => (
  <Card>
    <SectionHeader
      title='Faturuar dhe arkëtuar sipas muajve'
      order={3}
      size='sm'
      className='mb-3'
      action={
        <Box className='flex gap-4 text-xs text-secondary'>
          {SERIES.map((s) => (
            <span key={s.name} className='flex items-center gap-1.5'>
              <span
                aria-hidden
                className='inline-block h-2.5 w-2.5 rounded-sm'
                style={{ background: s.color }}
              />
              {s.name}
            </span>
          ))}
        </Box>
      }
    />
    <ColumnChart
      series={SERIES}
      formatValue={(v) => formatCents(v)}
      formatTick={(v) => formatCentsShort(v)}
      data={months.map((m) => {
        const [y, mm] = m.month.split('-').map(Number);
        const name = FINANCE_MONTHS[(mm ?? 1) - 1] ?? m.month;
        return {
          label: name,
          tooltipTitle: `${name} ${y}`,
          values: [m.invoicedCents, m.collectedCents],
        };
      })}
    />
  </Card>
);

const Waiting = ({ waiting }: { waiting: InvoicesSummary['waiting'] }) => {
  const total = Object.values(waiting).reduce((a, b) => a + b, 0);
  return (
    <Card>
      <SectionHeader
        title='Sa kohë presin'
        description={`${formatCents(total)} për t’u arkëtuar · ditë nga data e faturës`}
        order={3}
        size='sm'
        className='mb-3'
      />
      <Box className='flex flex-col gap-3'>
        {WAITING_BUCKETS.map((b) => {
          const cents = waiting[b.key];
          const ratio = total > 0 ? cents / total : 0;
          return (
            <Box key={b.key}>
              <Box className='mb-1 flex justify-between text-sub'>
                <span className='text-secondary'>{b.label}</span>
                <Money cents={cents} strong />
              </Box>
              <Box className='h-2 overflow-hidden rounded-full bg-surface-muted ring-1 ring-line'>
                <Box
                  className='h-full rounded-full bg-neutral-solid'
                  style={{ width: `${ratio * 100}%` }}
                />
              </Box>
            </Box>
          );
        })}
      </Box>
    </Card>
  );
};

export default ClientInvoicesV2Tab;
