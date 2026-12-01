import { Box, Button, Text, Tooltip } from '@mantine/core';
import {
  IconAlertTriangle,
  IconBuildingBank,
  IconCalendarEvent,
  IconCoins,
  IconFileInvoice,
  IconFlag,
  IconReceipt2,
} from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import {
  Card,
  EmptyState,
  IconTile,
  LoadState,
  SectionHeader,
  StatCard,
} from '@/components/common';
import type { Overview } from '../api/types';
import {
  formatCents,
  formatFinanceDate,
  formatFinanceMonth,
  FINANCE_MONTHS,
  INSTALLMENT_STATUS,
  lookOf,
} from '../format';
import { useFinanceCan } from '../hooks/useFinanceCan';
import { useFaturo, useFinanceOverview } from '../queries';
import { useBankAccounts } from '../queries/bank';
import { freshness } from './bankFreshness';
import { billPath, contractPath, shareText, signalSourceText } from './text';
import FinanceSotCard from './FinanceSotCard';
import ForecastCard from './ForecastCard';
import MarginTable from './MarginTable';
import { FinancedByAce, Money } from './ui';
import { TABLE_ROW } from './tableStyles';

/** Pasqyra (8.1): the money cards, projects × këste, decisions, deadlines. */
const PasqyraTab = () => {
  const { data, isLoading, error } = useFinanceOverview();
  return (
    <LoadState
      loading={isLoading}
      error={error ? 'Pasqyra nuk u ngarkua. Rifreskoni faqen.' : null}
      empty={null}
      rows={4}
    >
      {data && <Pasqyra data={data} />}
    </LoadState>
  );
};

const Pasqyra = ({ data }: { data: Overview }) => {
  const { cards } = data;
  return (
    <Box className='flex flex-col gap-5'>
      <Box className='flex flex-wrap items-center justify-between gap-2'>
        <Text className='text-lead font-bold text-default'>
          {formatFinanceMonth(data.today.slice(0, 7))}
        </Text>
        <Text className='text-sub text-secondary'>
          Sot: {formatFinanceDate(data.today)} ·{' '}
          {cards.bank?.dataUntil
            ? `të dhënat e bankës deri më ${formatFinanceDate(cards.bank.dataUntil, false)}`
            : 'banka ende pa importuar nga Pro-Data'}
        </Text>
      </Box>

      <Box className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
        <StatCard
          layout='tile'
          tone='primary'
          icon={IconBuildingBank}
          label='Banka'
          value={cards.bank ? formatCents(cards.bank.cents) : '—'}
          note={<BankNote bank={cards.bank} />}
          to='/finance?tab=pagesat'
        />
        <StatCard
          layout='tile'
          tone='success'
          icon={IconCoins}
          label='Për t’u arkëtuar'
          value={formatCents(cards.toCollect.cents)}
          note={`${cards.toCollect.invoices} ${cards.toCollect.invoices === 1 ? 'faturë' : 'fatura'}`}
        />
        <StatCard
          layout='tile'
          tone='warning'
          icon={IconReceipt2}
          label='Borxhi ndaj furnitorëve'
          value={
            cards.supplierDebt ? formatCents(cards.supplierDebt.cents) : '—'
          }
          note={
            cards.supplierDebt
              ? `nga të cilat të kontestuara ${formatCents(cards.supplierDebt.contestedCents)}`
              : 'Pas regjistrimit të faturave të marra'
          }
        />
        <StatCard
          layout='tile'
          tone='info'
          icon={IconFileInvoice}
          label='Gati për faturim'
          value={formatCents(cards.readyToInvoice.cents)}
          note={`te Erza: ${formatCents(cards.readyToInvoice.withErzaCents)}`}
        />
      </Box>

      <BankAccountsStrip />

      <ProjectsGrid grid={data.grid} />

      <Box className='grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]'>
        <Decisions decisions={data.decisions} />
        <Deadlines deadlines={data.deadlines} />
      </Box>

      <FinanceSotCard />

      <ForecastCard />
      <MarginTable />
    </Box>
  );
};

/** The Banka card's sub-line: how many accounts, lines still to link. */
const BankNote = ({ bank }: { bank: Overview['cards']['bank'] }) => {
  const { data } = useBankAccounts();
  if (!bank) return <>Pas importit të bankës nga Pro-Data</>;
  const accounts = data?.accounts.length ?? 0;
  return (
    <>
      {[
        accounts > 0
          ? `${accounts} llogari`
          : `deri më ${formatFinanceDate(bank.dataUntil, false)}`,
        bank.unlinked > 0 &&
          `${bank.unlinked} ${bank.unlinked === 1 ? 'linjë' : 'linja'} pa lidhje`,
      ]
        .filter(Boolean)
        .join(' · ')}
    </>
  );
};

/**
 * Each account's balance with "deri më …" (8.1, A-7), one column per
 * account under the cards, so the Banka card itself stays one line.
 */
const BankAccountsStrip = () => {
  const { data } = useBankAccounts();
  const accounts = data?.accounts ?? [];
  if (accounts.length === 0) return null;
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Llogaritë e bankës'
        order={3}
        size='sm'
        className='mb-3'
        action={
          <Button
            component={Link}
            to='/finance?tab=pagesat'
            variant='subtle'
            size='compact-sm'
          >
            Pagesat & Banka
          </Button>
        }
      />
      <Box className='grid grid-cols-2 gap-px overflow-hidden rounded-tile bg-line ring-1 ring-line lg:grid-cols-4'>
        {accounts.map((a) => {
          const known = a.lines > 0 || Boolean(a.openingCents);
          const old = !a.dataUntil || a.stale;
          return (
            <Box key={a.id} className='min-w-0 bg-surface px-4 py-3'>
              <Text className='truncate text-caption font-semibold text-secondary'>
                {a.name}
              </Text>
              <Text className='text-lead font-bold tabular-nums text-default'>
                {known ? formatCents(a.balanceCents) : '—'}
              </Text>
              <Text
                className={`text-caption ${old ? 'text-warning-fg' : 'text-tertiary'}`}
              >
                {freshness(a)}
              </Text>
            </Box>
          );
        })}
      </Box>
    </Card>
  );
};

// ---------- Projektet dhe këstet ----------

/** Each këst's colour on the bar, in the order a këst moves through. */
const STAGE_FILL: Record<string, string> = {
  planifikuar: 'bg-line-strong',
  gati: 'bg-primary/40',
  per_faturim: 'bg-warning-solid',
  faturuar: 'bg-info-solid',
  pjeserisht: 'bg-success-solid/45',
  paguar: 'bg-success-solid',
};
const STAGE_ORDER = Object.keys(STAGE_FILL);

type GridRow = Overview['grid']['rows'][number];
type GridKest = GridRow['installments'][number];

const kestText = (k: GridKest) =>
  [
    k.label,
    shareText(k.shareBp),
    formatCents(k.amountGrossCents),
    lookOf(INSTALLMENT_STATUS, k.status).label,
    k.expectedOn && k.status !== 'paguar'
      ? `pritet ${formatFinanceDate(k.expectedOn, false)}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

/**
 * A contract's këste as one bar: each part as wide as its share, coloured
 * by where it is (planned → paid); the këst's details on hover. Under it,
 * how many are paid and which one comes next.
 */
const KestBar = ({ row }: { row: GridRow }) => {
  const ks = row.installments;
  if (ks.length === 0) {
    return <Text className='text-caption text-tertiary'>Pa këste</Text>;
  }
  const total = ks.reduce((a, k) => a + (k.shareBp ?? 0), 0);
  const paid = ks.filter((k) => k.status === 'paguar').length;
  const next = ks.find((k) => k.status !== 'paguar');
  return (
    <Box className='min-w-0'>
      <Box
        role='img'
        aria-label={ks.map(kestText).join('; ')}
        className='flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full'
      >
        {ks.map((k) => (
          <Tooltip key={k.id} label={kestText(k)} withArrow>
            <Box
              className={`h-full first:rounded-l-full last:rounded-r-full ${STAGE_FILL[k.status] ?? 'bg-line-strong'}`}
              style={{
                flexGrow: total ? (k.shareBp ?? 0) : 1,
                flexBasis: 0,
              }}
            />
          </Tooltip>
        ))}
      </Box>
      <Box className='mt-1.5 flex items-baseline justify-between gap-3 text-caption'>
        <Text className='shrink-0 text-caption font-semibold text-default'>
          {paid}/{ks.length} paguar
        </Text>
        {next && (
          <Text className='min-w-0 truncate text-caption text-secondary'>
            {next.label}
            {next.expectedOn
              ? ` · pritet ${formatFinanceDate(next.expectedOn, false)}`
              : ''}
          </Text>
        )}
      </Box>
    </Box>
  );
};

const ProjectsGrid = ({ grid }: { grid: Overview['grid'] }) => {
  const th = 'px-3 py-3 text-left text-caption font-semibold text-secondary';
  const num = 'whitespace-nowrap px-3 py-3 text-right text-sub tabular-nums';
  const present = STAGE_ORDER.filter((st) =>
    grid.rows.some((r) => r.installments.some((k) => k.status === st)),
  );
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Projektet dhe këstet'
        description='Çdo projekt me kontratë: këstet, sa është faturuar dhe sa është arkëtuar'
        order={3}
        size='sm'
        className='mb-3'
      />
      {grid.rows.length === 0 ? (
        <EmptyState compact icon={IconFlag} title='Asnjë kontratë me klient'>
          Shtoni kontratën e parë te «Kontratat»; këstet e saj dalin këtu.
        </EmptyState>
      ) : (
        <>
          {/* What each colour on the bars means. */}
          <Box className='mb-2 flex flex-wrap gap-x-4 gap-y-1'>
            {present.map((st) => (
              <Box key={st} className='flex items-center gap-1.5'>
                <span
                  aria-hidden
                  className={`h-2.5 w-2.5 rounded-full ${STAGE_FILL[st]}`}
                />
                <Text className='text-caption text-secondary'>
                  {lookOf(INSTALLMENT_STATUS, st).label}
                </Text>
              </Box>
            ))}
          </Box>
          <Box className='overflow-x-auto'>
            <table className='w-full min-w-[960px] table-fixed border-collapse'>
              <colgroup>
                <col className='w-[21%]' />
                <col className='w-[25%]' />
                <col />
                <col />
                <col />
                <col />
                <col className='w-[150px]' />
              </colgroup>
              <thead>
                <tr className='border-b border-line'>
                  <th className={th}>Projekti</th>
                  <th className={th}>Këstet</th>
                  <th className={`${th} text-right`}>Kontrata</th>
                  <th className={`${th} text-right`}>Faturuar</th>
                  <th className={`${th} text-right`}>Arkëtuar</th>
                  <th className={`${th} text-right`}>Mbetur</th>
                  <th className={`${th} whitespace-nowrap text-right`}>
                    Financuar nga ACE
                  </th>
                </tr>
              </thead>
              <tbody>
                {grid.rows.map((r) => (
                  <tr key={r.contractId} className={TABLE_ROW}>
                    <td className='min-w-0 px-3 py-3'>
                      <Link
                        to={contractPath(r.contractId)}
                        className='line-clamp-2 text-sub font-bold text-default hover:underline'
                        title={r.project?.title ?? r.contractNumber}
                      >
                        {r.project?.title ?? r.contractNumber}
                      </Link>
                      <Text className='truncate text-caption text-secondary'>
                        <span className='whitespace-nowrap'>
                          {r.contractNumber}
                        </span>{' '}
                        · {r.client?.name ?? '—'}
                      </Text>
                    </td>
                    <td className='px-3 py-3'>
                      <KestBar row={r} />
                    </td>
                    <td className={num}>
                      <Money cents={r.contractCents} />
                    </td>
                    <td className={num}>
                      <Money cents={r.invoicedCents} />
                    </td>
                    <td className={num}>
                      <Money cents={r.collectedCents} />
                    </td>
                    <td className={num}>
                      <Money cents={r.leftCents} strong />
                    </td>
                    <td className={num}>
                      <FinancedByAce cents={r.financedByAceCents} />
                    </td>
                  </tr>
                ))}
                <tr className='border-b border-line'>
                  <td className='px-3 py-3'>
                    <Text className='text-sub font-bold text-default'>
                      Shitje të tjera
                    </Text>
                    <Text className='text-caption text-secondary'>
                      Fatura pa këst
                    </Text>
                  </td>
                  <td />
                  <td className={num}>—</td>
                  <td className={num}>
                    <Money cents={grid.otherSales.invoicedCents} />
                  </td>
                  <td className={num}>
                    <Money cents={grid.otherSales.collectedCents} />
                  </td>
                  <td className={num}>
                    <Money cents={grid.otherSales.leftCents} strong />
                  </td>
                  <td className={num}>—</td>
                </tr>
                <tr className='bg-surface-muted'>
                  <td className='px-3 py-3 text-sub font-bold text-default'>
                    Gjithsej
                  </td>
                  <td />
                  <td className={`${num} font-bold`}>
                    <Money cents={grid.totals.contractCents} />
                  </td>
                  <td className={`${num} font-bold`}>
                    <Money cents={grid.totals.invoicedCents} />
                  </td>
                  <td className={`${num} font-bold`}>
                    <Money cents={grid.totals.collectedCents} />
                  </td>
                  <td className={`${num} font-bold`}>
                    <Money cents={grid.totals.leftCents} />
                  </td>
                  <td className={`${num} font-bold`}>
                    <Money cents={grid.totals.financedByAceCents} />
                  </td>
                </tr>
              </tbody>
            </table>
          </Box>
        </>
      )}
    </Card>
  );
};

// ---------- Vendimet që presin ----------

const Decisions = ({ decisions }: { decisions: Overview['decisions'] }) => {
  const can = useFinanceCan();
  const faturo = useFaturo();
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Vendimet që presin'
        description='Gjërat që vetëm pronari mund t’i zgjidhë'
        order={3}
        size='sm'
        className='mb-2'
      />
      {decisions.length === 0 ? (
        <EmptyState compact icon={IconFlag}>
          Asnjë vendim nuk pret tani.
        </EmptyState>
      ) : (
        <Box className='divide-y divide-line'>
          {decisions.map((d) => {
            if (d.kind === 'contested_bill') {
              return (
                <Box
                  key={`bill-${d.billId}`}
                  className='flex flex-wrap items-center gap-3 py-3'
                >
                  <IconTile icon={IconAlertTriangle} tone='danger' size='sm' />
                  <Box className='min-w-0 flex-1'>
                    <Text className='text-sub font-bold text-default'>
                      Faturë e kontestuar · {d.supplier?.name ?? ''}{' '}
                      {d.supplierNo}
                    </Text>
                    <Text className='text-caption text-secondary'>
                      Diferencë {formatCents(d.differenceCents)} · që më{' '}
                      {formatFinanceDate(d.since.slice(0, 10), false)}
                    </Text>
                  </Box>
                  <Text className='text-sub font-bold tabular-nums text-default'>
                    {formatCents(d.amountCents)}
                  </Text>
                  <Button
                    size='compact-sm'
                    variant='light'
                    component={Link}
                    to={billPath(d.billId)}
                  >
                    Vendos
                  </Button>
                </Box>
              );
            }
            const source = signalSourceText(d.readySource);
            return (
              <Box
                key={d.installmentId}
                className='flex flex-wrap items-center gap-3 py-3'
              >
                <IconTile icon={IconFileInvoice} tone='info' size='sm' />
                <Box className='min-w-0 flex-1'>
                  <Text className='text-sub font-bold text-default'>
                    Faturo {d.label} · {d.project?.title ?? ''}
                  </Text>
                  <Text className='text-caption text-secondary'>
                    Gati{source ? ` · ${source}` : ''}
                    {d.readyAt
                      ? ` më ${formatFinanceDate(d.readyAt.slice(0, 10), false)}`
                      : ''}
                  </Text>
                </Box>
                <Text className='text-sub font-bold tabular-nums text-default'>
                  {formatCents(d.amountCents)}
                </Text>
                {can.faturo ? (
                  <Button
                    size='compact-sm'
                    variant='light'
                    loading={
                      faturo.isPending && faturo.variables === d.installmentId
                    }
                    onClick={() => faturo.mutate(d.installmentId)}
                  >
                    Faturo
                  </Button>
                ) : (
                  <Button
                    size='compact-sm'
                    variant='default'
                    component={Link}
                    to={contractPath(d.contractId)}
                  >
                    Shiko
                  </Button>
                )}
              </Box>
            );
          })}
        </Box>
      )}
    </Card>
  );
};

// ---------- Afatet e ardhshme ----------

const DEADLINE_NOTE: Record<string, string> = {
  expected: 'pritet',
  loan: 'kësti i kredisë',
  tax: 'afat tatimor',
};

const Deadlines = ({ deadlines }: { deadlines: Overview['deadlines'] }) => (
  <Card padding='lg'>
    <SectionHeader
      title='Afatet e ardhshme'
      description='30 ditët në vijim'
      order={3}
      size='sm'
      className='mb-2'
    />
    {deadlines.length === 0 ? (
      <EmptyState compact icon={IconCalendarEvent}>
        Asgjë në 30 ditët e ardhshme.
      </EmptyState>
    ) : (
      <Box className='divide-y divide-line'>
        {deadlines.map((d, i) => {
          const [, m, day] = d.on.split('-').map(Number);
          return (
            <Box key={i} className='flex items-center gap-3 py-2.5'>
              <Box className='flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-tile bg-surface-muted ring-1 ring-line'>
                <Text className='text-sub font-extrabold leading-none text-default'>
                  {day}
                </Text>
                <Text className='text-[10px] font-semibold text-secondary'>
                  {FINANCE_MONTHS[(m ?? 1) - 1]}
                </Text>
              </Box>
              <Box className='min-w-0 flex-1'>
                <Text className='text-sub font-semibold text-default'>
                  {d.title}
                </Text>
                {d.kind !== 'contract_ends' && (
                  <Text className='text-caption text-secondary'>
                    {DEADLINE_NOTE[d.kind]}
                  </Text>
                )}
              </Box>
              {d.amountCents != null && (
                <Text className='text-sub font-bold tabular-nums text-secondary'>
                  {formatCents(d.amountCents)}
                </Text>
              )}
            </Box>
          );
        })}
      </Box>
    )}
  </Card>
);

export default PasqyraTab;
