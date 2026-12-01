import {
  Anchor,
  Box,
  Button,
  SegmentedControl,
  Select,
  Text,
  TextInput,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconBuildingStore,
  IconCash,
  IconCircleCheck,
  IconClock,
  IconPlus,
  IconShieldExclamation,
} from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  DpTable,
  FilterPills,
  FormModal,
  SearchInput,
  StatCard,
  TagPill,
} from '@/components/common';
import type { TableHeader } from '@/interfaces';
import type { ClientRow, SupplierRow, SupplierType } from '../api/moneyOut';
import { formatCents, formatFinanceDate, SUPPLIER_TYPE } from '../format';
import { useFinanceCan } from '../hooks/useFinanceCan';
import {
  useClientsV2,
  useCreateSupplier,
  useSuppliersV2,
} from '../queries/moneyOut';
import { supplierPath } from './text';
import { ListToolbar, Money, SupplierStatePill, TwoLines } from './ui';

type View = 'furnitoret' | 'klientet';

/**
 * The type pills of Furnitorët (page 15). Transport and customs share one
 * pill; a type with no supplier gets no pill.
 */
const TYPE_GROUPS: { value: string; label: string; types: string[] }[] = [
  {
    value: 'PRODHUES_JASHTE',
    label: 'Prodhues jashtë vendit',
    types: ['PRODHUES_JASHTE'],
  },
  {
    value: 'FURNITOR_VENDOR',
    label: 'Furnitor vendor',
    types: ['FURNITOR_VENDOR'],
  },
  { value: 'NENKONTRAKTOR', label: 'Nënkontraktor', types: ['NENKONTRAKTOR'] },
  {
    value: 'TRANSPORT',
    label: 'Transport & doganë',
    types: ['TRANSPORT', 'DOGANE'],
  },
  { value: 'SHERBIME', label: 'Shërbime', types: ['SHERBIME'] },
  { value: 'BANKE', label: 'Bankë & sigurim', types: ['BANKE'] },
  { value: 'INSTITUCION', label: 'Institucion', types: ['INSTITUCION'] },
  { value: 'NONE', label: 'Pa lloj', types: [] },
];

const groupOf = (s: SupplierRow) =>
  TYPE_GROUPS.find((g) => s.supplierType && g.types.includes(s.supplierType))
    ?.value ?? 'NONE';

const BankAccountPill = ({
  state,
}: {
  state: SupplierRow['bankAccountState'];
}) =>
  state === 'verified' ? (
    <TagPill label='E verifikuar' tone='success' icon={IconCircleCheck} />
  ) : state === 'unverified' ? (
    <TagPill label='Pa verifikuar' tone='danger' icon={IconAlertTriangle} />
  ) : (
    <TagPill label='Pa llogari' />
  );

/** Furnitorët (8.8, page 15): who we owe, first; Klientët beside it. */
const SuppliersTab = () => {
  const [view, setView] = useState<View>('furnitoret');
  return (
    <>
      <SegmentedControl
        value={view}
        onChange={(v) => setView(v as View)}
        data={[
          { value: 'furnitoret', label: 'Furnitorët' },
          { value: 'klientet', label: 'Klientët' },
        ]}
        className='mb-4'
      />
      {view === 'furnitoret' ? <Suppliers /> : <Clients />}
    </>
  );
};

const Suppliers = () => {
  const can = useFinanceCan();
  const { data = [], isLoading, isError } = useSuppliersV2();
  const [search, setSearch] = useState('');
  const [type, setType] = useState('ALL');
  const [adding, setAdding] = useState(false);
  const results = useMemo(() => {
    const t = search.trim().toLowerCase();
    return data.filter(
      (s) =>
        (type === 'ALL' || groupOf(s) === type) &&
        (!t ||
          [s.name, s.nui ?? '', s.prodataName ?? ''].some((x) =>
            x.toLowerCase().includes(t),
          )),
    );
  }, [data, search, type]);
  const pills = useMemo(() => {
    const count = (g: string) => data.filter((s) => groupOf(s) === g).length;
    return [
      { value: 'ALL', label: 'Të gjithë', count: data.length },
      ...TYPE_GROUPS.map((g) => ({ ...g, count: count(g.value) })).filter(
        (g) => g.count > 0,
      ),
    ];
  }, [data]);
  const cards = useMemo(() => {
    const active = data.filter((s) => s.status === 'ACTIVE');
    const owed = data.filter((s) => s.money.balanceCents > 0);
    const advance = data
      .filter((s) => s.money.balanceCents < 0)
      .sort((a, b) => a.money.balanceCents - b.money.balanceCents);
    const toVerify = data.filter((s) => s.bankAccountState === 'unverified');
    const contested = data.reduce((a, s) => a + s.money.contestedCents, 0);
    return {
      active: active.length,
      types: new Set(active.map(groupOf)).size,
      owedCents: owed.reduce((a, s) => a + s.money.balanceCents, 0),
      owedNote: `${owed.length} furnitorë${contested ? ` · ${formatCents(contested)} kontestuar` : ''}`,
      advanceCents: -advance.reduce((a, s) => a + s.money.balanceCents, 0),
      advanceNote:
        advance
          .slice(0, 2)
          .map((s) => `${s.name} ${formatCents(-s.money.balanceCents)}`)
          .join(' · ') || 'Asnjë parapagim',
      toVerify: toVerify.length,
      toVerifyNote:
        toVerify
          .slice(0, 2)
          .map((s) => s.name)
          .join(' · ') || 'Të gjitha llogaritë janë verifikuar',
    };
  }, [data]);

  const headers: TableHeader<SupplierRow>[] = [
    {
      key: 'name',
      label: 'Furnitori',
      render: (s) => (
        <Box>
          <Anchor
            component={Link}
            to={supplierPath(s.id)}
            className='text-sub font-bold'
          >
            {s.name}
          </Anchor>
          <Text className='text-caption text-secondary'>
            {[
              s.supplierType ? SUPPLIER_TYPE[s.supplierType] : null,
              s.nui ? `NUI ${s.nui}` : null,
              s.status === 'BLOCKED' ? 'i bllokuar' : null,
            ]
              .filter(Boolean)
              .join(' · ') || '—'}
          </Text>
        </Box>
      ),
    },
    {
      key: 'balance',
      label: 'Borxhi',
      className: 'text-right',
      render: (s) =>
        s.money.billsCount +
          s.money.paymentsCount +
          s.money.creditNotesCount ===
        0 ? (
          <Text className='text-sub text-secondary'>pa lëvizje</Text>
        ) : (
          <Box className='flex flex-col items-end gap-0.5'>
            <Money cents={Math.abs(s.money.balanceCents)} strong />
            <SupplierStatePill state={s.money.state} />
          </Box>
        ),
    },
    {
      key: 'bills',
      label: 'Fatura',
      className: 'text-right',
      render: (s) => (
        <TwoLines
          title={<Money cents={s.money.billsCents} />}
          sub={`${s.money.billsCount}`}
        />
      ),
    },
    {
      key: 'notes',
      label: 'Nota kreditore',
      className: 'text-right',
      render: (s) =>
        s.money.creditNotesCount ? (
          <Money cents={s.money.creditNotesCents} />
        ) : (
          '—'
        ),
    },
    {
      key: 'payments',
      label: 'Pagesa',
      className: 'text-right',
      render: (s) =>
        s.money.paymentsCount ? <Money cents={s.money.paymentsCents} /> : '—',
    },
    {
      key: 'contested',
      label: 'Kontestuar',
      className: 'text-right',
      render: (s) =>
        s.money.contestedCount ? (
          <Text className='text-sub font-semibold tabular-nums text-danger-fg'>
            {formatCents(s.money.contestedCents)}
          </Text>
        ) : (
          '—'
        ),
    },
    {
      key: 'account',
      label: 'Llogaria bankare',
      render: (s) => <BankAccountPill state={s.bankAccountState} />,
    },
    {
      key: 'last',
      label: 'Pagesa e fundit',
      render: (s) =>
        s.money.lastPaymentOn ? (
          <TwoLines
            title={formatFinanceDate(s.money.lastPaymentOn, false)}
            sub={
              s.money.lastPaymentCents != null
                ? formatCents(s.money.lastPaymentCents)
                : undefined
            }
          />
        ) : (
          '—'
        ),
    },
  ];

  return (
    <>
      <Box className='mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4'>
        <StatCard
          layout='tile'
          tone='primary'
          icon={IconBuildingStore}
          label='Furnitorë aktivë'
          value={String(cards.active)}
          note={`Në ${cards.types} lloje`}
        />
        <StatCard
          layout='tile'
          tone='warning'
          icon={IconClock}
          label='Detyrime të hapura'
          value={formatCents(cards.owedCents)}
          note={cards.owedNote}
        />
        <StatCard
          layout='tile'
          tone='success'
          icon={IconCash}
          label='Parapagime te furnitorët'
          value={formatCents(cards.advanceCents)}
          note={cards.advanceNote}
        />
        <StatCard
          layout='tile'
          tone='danger'
          icon={IconShieldExclamation}
          label='Llogari për verifikim'
          value={String(cards.toVerify)}
          note={cards.toVerifyNote}
        />
      </Box>
      <ListToolbar
        filters={
          <FilterPills value={type} onChange={setType} options={pills} />
        }
        search={search}
        onSearch={setSearch}
        searchLabel='Kërko emrin ose NUI-n'
        action={
          can.writeBills && (
            <Button
              leftSection={<IconPlus size={18} />}
              onClick={() => setAdding(true)}
            >
              Furnitor i ri
            </Button>
          )
        }
      />
      <DpTable
        headers={headers}
        data={results}
        getRowKey={(s) => s.id}
        loading={isLoading}
        minWidth={1120}
        emptyText={
          isError
            ? 'Furnitorët nuk u ngarkuan. Rifreskoni faqen.'
            : 'Asnjë furnitor'
        }
      />
      <Text className='mt-3 text-caption text-secondary'>
        Borxhi = fatura − nota kreditore − pagesa. Faturat e kontestuara nuk
        paguhen derisa pronarët të vendosin.
      </Text>
      <NewSupplierModal opened={adding} onClose={() => setAdding(false)} />
    </>
  );
};

const NewSupplierModal = ({
  opened,
  onClose,
}: {
  opened: boolean;
  onClose: () => void;
}) => {
  const create = useCreateSupplier();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [type, setType] = useState<string | null>(null);
  const save = () =>
    create.mutate(
      { name: name.trim(), supplierType: type as SupplierType | null },
      {
        onSuccess: (s) => {
          setName('');
          setType(null);
          onClose();
          void navigate(supplierPath(s.id));
        },
      },
    );
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Furnitor i ri'
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      submitLabel='Shto'
      summary='NUI-n, adresën dhe llogaritë bankare i shton te kartela.'
      loading={create.isPending}
      disabled={!name.trim()}
    >
      <TextInput
        label='Emri'
        withAsterisk
        value={name}
        onChange={(e) => setName(e.currentTarget.value)}
      />
      <Select
        label='Lloji'
        clearable
        data={Object.entries(SUPPLIER_TYPE).map(([value, label]) => ({
          value,
          label,
        }))}
        value={type}
        onChange={setType}
      />
    </FormModal>
  );
};

const Clients = () => {
  const { data = [], isLoading, isError } = useClientsV2();
  const [search, setSearch] = useState('');
  const results = useMemo(() => {
    const t = search.trim().toLowerCase();
    return t
      ? data.filter((c) =>
          [c.name, c.nui ?? ''].some((x) => x.toLowerCase().includes(t)),
        )
      : data;
  }, [data, search]);
  const headers: TableHeader<ClientRow>[] = [
    {
      key: 'name',
      label: 'Klienti',
      render: (c) => (
        <TwoLines title={c.name} sub={c.nui ? `NUI ${c.nui}` : undefined} />
      ),
    },
    {
      key: 'left',
      label: 'Për t’u arkëtuar',
      className: 'text-right',
      render: (c) =>
        c.leftCents > 0 ? <Money cents={c.leftCents} strong /> : '—',
    },
    {
      key: 'invoiced',
      label: 'Faturuar',
      className: 'text-right',
      render: (c) => (
        <TwoLines
          title={<Money cents={c.invoicedCents} />}
          sub={`${c.invoicesCount}`}
        />
      ),
    },
    {
      key: 'received',
      label: 'Arkëtuar',
      className: 'text-right',
      render: (c) => <Money cents={c.receivedCents} />,
    },
    {
      key: 'last',
      label: 'Arkëtimi i fundit',
      render: (c) =>
        c.lastReceiptOn ? formatFinanceDate(c.lastReceiptOn, false) : '—',
    },
  ];
  return (
    <>
      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder='Kërko klientin'
        label='Kërko klientin'
        className='mb-3 w-full lg:w-[300px]'
      />
      <DpTable
        headers={headers}
        data={results}
        getRowKey={(c) => c.id}
        loading={isLoading}
        minWidth={800}
        emptyText={
          isError
            ? 'Klientët nuk u ngarkuan. Rifreskoni faqen.'
            : 'Asnjë klient'
        }
      />
    </>
  );
};

export default SuppliersTab;
