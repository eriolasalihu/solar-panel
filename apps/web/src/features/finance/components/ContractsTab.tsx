import { Box, Button, Text } from '@mantine/core';
import {
  IconAlertTriangle,
  IconCalendarDue,
  IconCoins,
  IconFileText,
  IconPlus,
  IconReceipt2,
} from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Card,
  DpTable,
  IconTile,
  SectionHeader,
  FilterPills,
  StatCard,
  StatusPill,
} from '@/components/common';
import { useListFilter } from '@/hooks';
import type { TableHeader } from '@/interfaces';
import type { Contract, ProjectWithoutContract } from '../api/types';
import {
  CONTRACT_STATUS,
  CONTRACT_TYPE,
  formatCents,
  formatFinanceDate,
  lookOf,
} from '../format';
import { useFinanceCan } from '../hooks/useFinanceCan';
import { useContracts, useProjectsWithoutContract } from '../queries';
import ContractFormModal from './ContractFormModal';
import { ContractAlarmsCard, GuaranteesBlock } from './ContractGuarantees';
import { contractPath } from './text';
import { Bar, ListToolbar, Money, TwoLines } from './ui';

const TYPE_FILTERS = [
  { value: 'ALL', label: 'Të gjitha' },
  ...Object.entries(CONTRACT_TYPE).map(([value, label]) => ({ value, label })),
];

const listOptions = {
  categoryOf: (c: Contract) => c.type,
  fields: (c: Contract) => [
    c.number,
    c.partner?.name ?? '',
    c.supplier?.name ?? '',
    c.project?.title ?? '',
  ],
};

const STAGE_TEXT: Record<string, string> = {
  MATERIAL: 'Në fazën Materiali',
  INSTALLATION: 'Në montim',
  HANDOVER: 'Në dorëzim',
};

/** Rows of «Projekte pa kontratë» shown before «Shfaq të gjitha». */
const MISSING_SHOWN = 5;

const isoIn = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

/** Kontratat (8.7): every contract; client ones with "n nga m këste të paguara". */
const ContractsTab = () => {
  const navigate = useNavigate();
  const can = useFinanceCan();
  const { data: contracts = [], isLoading, isError } = useContracts();
  const { filter, setFilter, search, setSearch, results, countOf } =
    useListFilter(contracts, listOptions);
  const [creating, setCreating] = useState(false);
  const { data: missing = [] } = useProjectsWithoutContract();
  const [allMissing, setAllMissing] = useState(false);
  const missingShown = allMissing ? missing : missing.slice(0, MISSING_SHOWN);
  // "?projekt=<id>" (from the Sot task) opens the form for that project.
  const [params, setParams] = useSearchParams();
  const wanted = Number(params.get('projekt'));
  const [preset, setPreset] = useState<ProjectWithoutContract | null>(null);
  const fromLink = missing.find((p) => p.projectId === wanted) ?? null;
  const presetShown = preset ?? (can.writeContracts ? fromLink : null);
  const closePreset = () => {
    setPreset(null);
    if (params.has('projekt')) {
      params.delete('projekt');
      setParams(params, { replace: true });
    }
  };

  const cards = useMemo(() => {
    const active = contracts.filter((c) => c.status === 'ACTIVE');
    const clients = active.filter((c) => c.type === 'CLIENT');
    const today = isoIn(0);
    const horizon = isoIn(30);
    const soon =
      contracts.filter(
        (c) => c.endsOn && c.endsOn >= today && c.endsOn <= horizon,
      ).length +
      clients.reduce(
        (a, c) =>
          a +
          c.installments.filter(
            (k) =>
              k.expectedOn &&
              k.expectedOn >= today &&
              k.expectedOn <= horizon &&
              k.status !== 'paguar',
          ).length,
        0,
      );
    return {
      active: active.length,
      clientsCount: clients.length,
      othersCount: active.length - clients.length,
      clientNet: clients.reduce((a, c) => a + c.netWithAnnexesCents, 0),
      notInvoiced: clients.reduce((a, c) => a + c.notInvoicedCents, 0),
      notInvoicedK: clients.reduce(
        (a, c) =>
          a +
          c.installments.filter(
            (k) => k.invoicedGrossCents < k.amountGrossCents,
          ).length,
        0,
      ),
      ready: clients.reduce(
        (a, c) => a + c.installments.filter((k) => k.status === 'gati').length,
        0,
      ),
      soon,
    };
  }, [contracts]);

  const headers: TableHeader<Contract>[] = [
    {
      key: 'number',
      label: 'Nr.',
      render: (c) => (
        <Text className='text-sub font-bold text-default'>{c.number}</Text>
      ),
    },
    {
      key: 'party',
      label: 'Pala dhe lloji',
      render: (c) => (
        <TwoLines
          title={c.partner?.name ?? c.supplier?.name ?? '—'}
          sub={`${CONTRACT_TYPE[c.type] ?? c.type}${c.annexes.length ? ` · me ${c.annexes.length} aneks` : ''}`}
        />
      ),
    },
    {
      key: 'project',
      label: 'Projekti',
      render: (c) => c.project?.title ?? '—',
    },
    {
      key: 'net',
      label: 'Vlera (neto)',
      className: 'text-right',
      render: (c) => <Money cents={c.netWithAnnexesCents} strong />,
    },
    {
      key: 'invoiced',
      label: 'Faturuar',
      render: (c) =>
        c.type === 'CLIENT' ? (
          <Bar
            ratio={
              c.grossWithAnnexesCents
                ? c.invoicedCents / c.grossWithAnnexesCents
                : 0
            }
            label={`${Math.round(
              (c.grossWithAnnexesCents
                ? c.invoicedCents / c.grossWithAnnexesCents
                : 0) * 100,
            )}%`}
          />
        ) : (
          '—'
        ),
    },
    {
      key: 'next',
      label: 'Këstet',
      render: (c) =>
        c.type === 'CLIENT' ? (
          <Text className='text-sub text-default'>
            {c.paidInstallments} nga {c.installments.length} këste të paguara
          </Text>
        ) : c.endsOn ? (
          `Skadon ${formatFinanceDate(c.endsOn)}`
        ) : (
          '—'
        ),
    },
    {
      key: 'status',
      label: 'Statusi',
      render: (c) => (
        <StatusPill look={lookOf(CONTRACT_STATUS, c.status)} size='sm' />
      ),
    },
  ];

  return (
    <>
      <Box className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
        <StatCard
          layout='tile'
          tone='primary'
          icon={IconFileText}
          label='Kontrata aktive'
          value={String(cards.active)}
          note={`${cards.clientsCount} me klientë · ${cards.othersCount} të tjera`}
        />
        <StatCard
          layout='tile'
          tone='success'
          icon={IconCoins}
          label='Vlera me klientët'
          value={formatCents(cards.clientNet)}
          note='Neto, me anekse'
        />
        <StatCard
          layout='tile'
          tone='warning'
          icon={IconReceipt2}
          label='Ende pa faturuar'
          value={formatCents(cards.notInvoiced)}
          note={`${cards.notInvoicedK} këste · ${cards.ready} gati për faturim`}
        />
        <StatCard
          layout='tile'
          tone='info'
          icon={IconCalendarDue}
          label='Në 30 ditët e ardhshme'
          value={String(cards.soon)}
          note='Këste të pritura dhe kontrata që skadojnë'
        />
      </Box>

      {missing.length > 0 && (
        <Card padding='lg' className='mt-5'>
          <SectionHeader
            title={`Projekte pa kontratë · ${missing.length}`}
            description='Kontrata 2.2 u shënua ose projekti arriti te Materiali, por kontrata e klientit nuk është në Financa'
            order={3}
            size='sm'
            className='mb-2'
          />
          <Box className='divide-y divide-line'>
            {missingShown.map((p) => (
              <Box key={p.projectId} className='flex items-center gap-3 py-2.5'>
                <IconTile icon={IconAlertTriangle} tone='warning' size='sm' />
                <Box className='min-w-0 flex-1'>
                  <Text className='text-sub font-bold text-default'>
                    {p.title}
                  </Text>
                  <Text className='text-caption text-secondary'>
                    {[
                      p.partnerName,
                      p.contractTickedAt
                        ? `2.2 Kontrata më ${formatFinanceDate(p.contractTickedAt.slice(0, 10), false)}`
                        : STAGE_TEXT[p.stage],
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </Box>
                {can.writeContracts && (
                  <Button
                    size='compact-sm'
                    variant='light'
                    onClick={() => setPreset(p)}
                  >
                    Shto kontratën
                  </Button>
                )}
              </Box>
            ))}
          </Box>
          {missing.length > MISSING_SHOWN && (
            <Box className='mt-2 flex justify-end'>
              <Button
                variant='subtle'
                size='compact-sm'
                onClick={() => setAllMissing((v) => !v)}
              >
                {allMissing
                  ? 'Shfaq më pak'
                  : `Shfaq të gjitha (${missing.length})`}
              </Button>
            </Box>
          )}
        </Card>
      )}

      <ListToolbar
        filters={
          <FilterPills
            value={filter}
            onChange={setFilter}
            options={TYPE_FILTERS.map((f) => ({
              value: f.value as typeof filter,
              label: f.label,
              count: countOf(f.value as typeof filter),
            }))}
          />
        }
        search={search}
        onSearch={setSearch}
        searchLabel='Kërko numrin, palën, projektin'
        action={
          can.writeContracts && (
            <Button
              leftSection={<IconPlus size={18} />}
              onClick={() => setCreating(true)}
            >
              Kontratë e re
            </Button>
          )
        }
      />

      <DpTable
        headers={headers}
        data={results}
        getRowKey={(c) => c.id}
        loading={isLoading}
        minWidth={920}
        onRowClick={(c) => void navigate(contractPath(c.id))}
        rowLabel={(c) => `Hap ${c.number}`}
        emptyText={
          isError
            ? 'Kontratat nuk u ngarkuan. Rifreskoni faqen.'
            : contracts.length === 0
              ? 'Asnjë kontratë ende. Shto të parën me planin e pagesave.'
              : 'Asnjë kontratë nuk përputhet me filtrin'
        }
      />

      <Box className='mt-5 grid items-start gap-5 lg:grid-cols-2'>
        <GuaranteesBlock />
        <ContractAlarmsCard />
      </Box>

      <ContractFormModal
        opened={creating}
        onClose={() => setCreating(false)}
        onSaved={(id) => void navigate(contractPath(id))}
      />
      <ContractFormModal
        opened={presetShown != null}
        preset={presetShown}
        onClose={closePreset}
        onSaved={(id) => void navigate(contractPath(id))}
      />
    </>
  );
};

export default ContractsTab;
