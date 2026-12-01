import { Anchor, Box, Button, Text } from '@mantine/core';
import {
  IconBuildingBank,
  IconCheck,
  IconCreditCard,
  IconLink,
  IconLinkOff,
  IconPencil,
  IconPlus,
  IconUpload,
} from '@tabler/icons-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Card,
  DpTable,
  EmptyState,
  FilterPills,
  LoadState,
  SectionHeader,
  StatCard,
  StatusPill,
} from '@/components/common';
import type { TableHeader } from '@/interfaces';
import type {
  BankAccount,
  BankLine,
  PlannedPayment,
  SupplierPaymentRow,
} from '../api/bank';
import {
  BANK_LINK_STATE,
  formatBp,
  formatCents,
  formatFinanceDate,
  formatFinanceMonth,
  lookOf,
} from '../format';
import { useFinanceCan } from '../hooks/useFinanceCan';
import {
  useBankAccounts,
  useBankImports,
  useBankLines,
  useDonePlanned,
  useLoans,
  usePlanned,
  useSupplierPayments,
} from '../queries/bank';
import {
  AccountModal,
  BankImportModal,
  LinkLineModal,
  LoanPlanModal,
  OverdraftModal,
  PlannedModal,
} from './BankModals';
import { freshness } from './bankFreshness';
import { ManualSupplierPaymentModal } from './ManualSupplierPaymentModal';
import { linkText, loanPath, supplierPath } from './text';
import { Money } from './ui';

/** Pagesat & Banka (8.6): accounts, the Pro-Data import, links, the loan. */
const BankTab = () => {
  const { data, isLoading, error } = useBankAccounts();
  return (
    <LoadState
      loading={isLoading}
      error={error ? 'Banka nuk u ngarkua. Rifreskoni faqen.' : null}
      empty={null}
      rows={4}
    >
      {data && <Bank accounts={data.accounts} unlinked={data.unlinked} />}
    </LoadState>
  );
};

const Bank = ({
  accounts,
  unlinked,
}: {
  accounts: BankAccount[];
  unlinked: number;
}) => {
  const can = useFinanceCan();
  const [editing, setEditing] = useState<BankAccount | null>(null);
  const [importing, setImporting] = useState(false);
  const [onlyUnlinked, setOnlyUnlinked] = useState(unlinked > 0);

  return (
    <Box className='flex flex-col gap-5'>
      <Box className='grid grid-cols-2 gap-3 lg:grid-cols-5'>
        {accounts.map((a) => (
          <StatCard
            key={a.id}
            layout='tile'
            tone={a.stale && a.lines > 0 ? 'warning' : 'primary'}
            icon={IconBuildingBank}
            label={a.name}
            value={
              a.lines > 0 || a.openingCents ? formatCents(a.balanceCents) : '—'
            }
            note={freshness(a)}
            onClick={can.importBank ? () => setEditing(a) : undefined}
            linkLabel={can.importBank ? 'Ndrysho' : undefined}
          />
        ))}
        <StatCard
          layout='tile'
          tone={unlinked > 0 ? 'warning' : 'success'}
          icon={unlinked > 0 ? IconLinkOff : IconLink}
          label='Linja pa lidhje'
          value={String(unlinked)}
          note={
            unlinked > 0 ? 'Lidhi me «Lidh» më poshtë' : 'Të gjitha të lidhura'
          }
          onClick={() => setOnlyUnlinked(true)}
        />
      </Box>

      <PlannedCard canPlan={can.planPayments} />

      <Box className='grid gap-5 lg:grid-cols-3'>
        <Box className='flex flex-col gap-5 lg:col-span-2'>
          <ImportCard
            canImport={can.importBank}
            onImport={() => setImporting(true)}
          />
          <LinesCard
            onlyUnlinked={onlyUnlinked}
            setOnlyUnlinked={setOnlyUnlinked}
            canLink={can.importBank}
            counts={{
              all: accounts.reduce((a, x) => a + x.lines, 0),
              unlinked,
            }}
          />
        </Box>
        <Box className='flex flex-col gap-5'>
          <LoanCard canEdit={can.importBank} />
          <OverdraftCard accounts={accounts} canEdit={can.importBank} />
        </Box>
      </Box>

      <SupplierPaymentsCard canPay={can.payOut} />

      <AccountModal account={editing} onClose={() => setEditing(null)} />
      <BankImportModal
        opened={importing}
        accounts={accounts}
        onClose={() => setImporting(false)}
      />
    </Box>
  );
};

// ---------- Banka nga Pro-Data ----------

const ImportCard = ({
  canImport,
  onImport,
}: {
  canImport: boolean;
  onImport: () => void;
}) => {
  const { data: imports } = useBankImports();
  const last = imports?.find((i) => i.status === 'confirmed');
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Banka nga Pro-Data'
        description='Një herë në javë: ekstrakti nga Pro-Data përditëson arkëtimet, pagesat e furnitorëve dhe kredinë.'
        order={3}
        size='sm'
        className='mb-3'
        action={
          canImport ? (
            <Button leftSection={<IconUpload size={16} />} onClick={onImport}>
              Ngarko Excel-in nga Pro-Data
            </Button>
          ) : undefined
        }
      />
      <Text className='text-sub text-secondary'>
        {last
          ? `Importi i fundit: ${last.account.name} · ${last.fromOn ? formatFinanceDate(last.fromOn, false) : ''} – ${last.toOn ? formatFinanceDate(last.toOn, false) : ''} · ${last.total} linja, ${last.linked} të lidhura, ${last.unlinked} pa lidhje`
          : 'Asnjë import ende.'}
      </Text>
    </Card>
  );
};

const LinesCard = ({
  onlyUnlinked,
  setOnlyUnlinked,
  canLink,
  counts,
}: {
  onlyUnlinked: boolean;
  setOnlyUnlinked: (v: boolean) => void;
  canLink: boolean;
  counts: { all: number; unlinked: number };
}) => {
  const {
    data = [],
    isLoading,
    isError,
  } = useBankLines({
    unlinked: onlyUnlinked,
    take: 200,
  });
  const [linking, setLinking] = useState<BankLine | null>(null);
  const headers: TableHeader<BankLine>[] = [
    {
      key: 'valueOn',
      label: 'Data',
      render: (l) => (
        <Text className='whitespace-nowrap text-sub'>
          {formatFinanceDate(l.valueOn, false)}
        </Text>
      ),
    },
    {
      key: 'subject',
      label: 'Subjekti',
      render: (l) => (
        <Box className='min-w-0'>
          <Text className='text-sub font-semibold text-default'>
            {l.subject ?? 'Pa subjekt'}
          </Text>
          <Text className='text-caption text-secondary'>
            {l.account.name}
            {l.description ? ` · ${l.description}` : ''}
          </Text>
        </Box>
      ),
    },
    {
      key: 'amount',
      label: 'Shuma',
      className: 'text-right',
      render: (l) =>
        l.inCents > 0 ? (
          <Money cents={l.inCents} className='text-success-fg' />
        ) : (
          <Money cents={-l.outCents} />
        ),
    },
    {
      key: 'link',
      label: 'Lidhja',
      render: (l) =>
        l.linkState === 'unlinked' ? (
          <StatusPill look={lookOf(BANK_LINK_STATE, 'unlinked')} size='sm' />
        ) : (
          <Box>
            <StatusPill look={lookOf(BANK_LINK_STATE, l.linkState)} size='sm' />
            <Text className='text-caption text-secondary'>{linkText(l)}</Text>
          </Box>
        ),
    },
  ];
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Linjat e bankës'
        order={3}
        size='sm'
        className='mb-3'
        action={
          <FilterPills
            value={onlyUnlinked ? 'unlinked' : 'all'}
            onChange={(v) => setOnlyUnlinked(v === 'unlinked')}
            options={[
              { value: 'all', label: 'Të gjitha', count: counts.all },
              {
                value: 'unlinked',
                label: 'Pa lidhje',
                count: counts.unlinked,
              },
            ]}
          />
        }
      />
      <DpTable
        headers={headers}
        data={data}
        getRowKey={(l) => l.id}
        loading={isLoading}
        minWidth={640}
        rowActions={
          canLink
            ? (l) =>
                l.linkState === 'unlinked' ? (
                  <Button
                    size='compact-sm'
                    variant='light'
                    leftSection={<IconLink size={14} />}
                    onClick={() => setLinking(l)}
                  >
                    Lidh
                  </Button>
                ) : null
            : undefined
        }
        emptyText={
          isError
            ? 'Linjat nuk u ngarkuan.'
            : onlyUnlinked
              ? 'Asnjë linjë pa lidhje.'
              : 'Asnjë linjë ende. Ngarko ekstraktin nga Pro-Data.'
        }
      />
      <LinkLineModal line={linking} onClose={() => setLinking(null)} />
    </Card>
  );
};

// ---------- Pagesat sipas furnitorit ----------

const SupplierPaymentsCard = ({ canPay }: { canPay: boolean }) => {
  const { data = [], isLoading } = useSupplierPayments();
  const [adding, setAdding] = useState(false);
  const headers: TableHeader<SupplierPaymentRow>[] = [
    {
      key: 'paidOn',
      label: 'Data',
      render: (p) => formatFinanceDate(p.paidOn, false),
    },
    {
      key: 'supplier',
      label: 'Furnitori',
      render: (p) => (
        <Anchor
          component={Link}
          to={supplierPath(p.supplier.id)}
          className='text-sub font-semibold'
        >
          {p.supplier.name}
        </Anchor>
      ),
    },
    {
      key: 'amount',
      label: 'Shuma',
      className: 'text-right',
      render: (p) => <Money cents={p.amountCents} />,
    },
    {
      key: 'source',
      label: 'Nga',
      render: (p) => (p.source === 'banka' ? 'Banka' : 'Me dorë'),
    },
  ];
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Pagesat sipas furnitorit'
        description='Pagesat nga banka dalin vetë me importin; pagesat me dorë shtohen këtu ose te kartela e furnitorit. Më të rejat lart.'
        order={3}
        size='sm'
        className='mb-3'
        action={
          canPay ? (
            <Button
              size='compact-sm'
              variant='default'
              leftSection={<IconPlus size={14} />}
              onClick={() => setAdding(true)}
            >
              Shto pagesë me dorë
            </Button>
          ) : undefined
        }
      />
      <DpTable
        headers={headers}
        data={data}
        getRowKey={(p) => p.id}
        loading={isLoading}
        minWidth={520}
        emptyText='Asnjë pagesë furnitori ende.'
      />
      <ManualSupplierPaymentModal
        opened={adding}
        onClose={() => setAdding(false)}
      />
    </Card>
  );
};

// ---------- Kredia ----------

const LoanCard = ({ canEdit }: { canEdit: boolean }) => {
  const { data: loans = [], isLoading } = useLoans();
  const [adding, setAdding] = useState(false);
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Kredia'
        order={3}
        size='sm'
        className='mb-3'
        action={
          canEdit ? (
            <Button
              size='compact-sm'
              variant='default'
              leftSection={<IconPlus size={14} />}
              onClick={() => setAdding(true)}
            >
              Kredi e re
            </Button>
          ) : undefined
        }
      />
      {isLoading ? null : loans.length === 0 ? (
        <EmptyState compact icon={IconCreditCard} title='Asnjë kredi'>
          Ngarko planin e amortizimit nga banka.
        </EmptyState>
      ) : (
        <Box className='flex flex-col gap-4'>
          {loans.map((l) => (
            <Box key={l.id}>
              <Text className='text-sub font-bold text-default'>{l.bank}</Text>
              {l.next ? (
                <>
                  <Text className='text-lead font-bold tabular-nums'>
                    {formatCents(l.next.paymentCents)}
                  </Text>
                  <Text className='text-caption text-secondary'>
                    Kësti {l.next.no} · {formatFinanceDate(l.next.dueOn, false)}{' '}
                    · interes {formatCents(l.next.interestCents)}, kryegjë{' '}
                    {formatCents(l.next.principalCents)}
                  </Text>
                </>
              ) : (
                <Text className='text-sub text-secondary'>
                  Të gjitha këstet janë paguar.
                </Text>
              )}
              <Text className='mt-1 text-caption text-secondary'>
                Mbetet {formatCents(l.leftToPayCents)} · {l.paidLines}/{l.lines}{' '}
                këste
              </Text>
              <Anchor component={Link} to={loanPath(l.id)} className='text-sub'>
                Hap planin e amortizimit
              </Anchor>
            </Box>
          ))}
        </Box>
      )}
      <LoanPlanModal
        opened={adding}
        loanId={null}
        onClose={() => setAdding(false)}
      />
    </Card>
  );
};

const OverdraftCard = ({
  accounts,
  canEdit,
}: {
  accounts: BankAccount[];
  canEdit: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const withOd = accounts.filter((a) => a.overdraft);
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Overdrafti'
        order={3}
        size='sm'
        className='mb-3'
        action={
          canEdit ? (
            <Button
              size='compact-sm'
              variant='default'
              leftSection={<IconPencil size={14} />}
              onClick={() => setOpen(true)}
            >
              {withOd.length ? 'Ndrysho' : 'Shto'}
            </Button>
          ) : undefined
        }
      />
      {withOd.length === 0 ? (
        <Text className='text-sub text-secondary'>Pa overdraft.</Text>
      ) : (
        withOd.map((a) => (
          <Box key={a.id} className='grid grid-cols-2 gap-2 text-sub'>
            <Text className='col-span-2 font-bold'>{a.name}</Text>
            <Text className='text-secondary'>Limiti</Text>
            <Money cents={a.overdraft!.limitCents} />
            <Text className='text-secondary'>I përdorur</Text>
            <Money cents={a.overdraft!.usedCents} />
            <Text className='text-secondary'>I lirë</Text>
            <Money cents={a.overdraft!.freeCents} strong />
            <Text className='text-secondary'>Interesi</Text>
            <Text>{formatBp(a.overdraft!.rateBp)}</Text>
            <Text className='text-secondary'>Skadon</Text>
            <Text>
              {a.overdraft!.endsOn
                ? formatFinanceDate(a.overdraft!.endsOn, false)
                : '—'}
            </Text>
          </Box>
        ))
      )}
      {open && (
        <OverdraftModal
          opened
          accounts={accounts}
          onClose={() => setOpen(false)}
        />
      )}
    </Card>
  );
};

// ---------- Pagesat e planifikuara ----------

const PlannedCard = ({ canPlan }: { canPlan: boolean }) => {
  const { data, isLoading } = usePlanned();
  const done = useDonePlanned();
  const [adding, setAdding] = useState(false);
  const rows = data?.rows ?? [];
  const struck = (p: PlannedPayment) =>
    p.done ? 'text-secondary line-through' : 'text-default';
  const headers: TableHeader<PlannedPayment>[] = [
    {
      key: 'who',
      label: 'Përfituesi',
      render: (p) =>
        p.supplier ? (
          <Anchor
            component={Link}
            to={supplierPath(p.supplier.id)}
            className='text-sub font-semibold'
          >
            {p.supplier.name}
          </Anchor>
        ) : (
          <Text className='text-sub text-secondary'>—</Text>
        ),
    },
    {
      key: 'whatFor',
      label: 'Për çfarë',
      render: (p) => (
        <Text className={`text-sub font-semibold ${struck(p)}`}>
          {p.whatFor}
        </Text>
      ),
    },
    {
      key: 'on',
      label: 'Data ose muaji',
      render: (p) => (
        <Text className='whitespace-nowrap text-sub'>
          {p.monthOnly
            ? `gjatë ${formatFinanceMonth(p.plannedOn)}`
            : formatFinanceDate(p.plannedOn, false)}
        </Text>
      ),
    },
    {
      key: 'amount',
      label: 'Shuma',
      className: 'text-right',
      render: (p) => <Money cents={p.amountCents} />,
    },
    {
      key: 'done',
      label: 'Kryer',
      className: 'text-right',
      render: (p) =>
        p.done ? (
          <Box className='inline-flex items-center gap-1 text-sub text-success-fg'>
            <IconCheck size={14} /> Kryer
          </Box>
        ) : canPlan ? (
          <Button
            size='compact-xs'
            variant='subtle'
            leftSection={<IconCheck size={12} />}
            loading={done.isPending && done.variables === p.id}
            onClick={() => done.mutate(p.id)}
          >
            Kryer
          </Button>
        ) : (
          <Text className='text-sub text-secondary'>—</Text>
        ),
    },
  ];
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Pagesat e planifikuara'
        order={3}
        size='sm'
        className='mb-3'
        action={
          canPlan ? (
            <Button
              size='compact-sm'
              variant='default'
              leftSection={<IconPlus size={14} />}
              onClick={() => setAdding(true)}
            >
              Shto pagesë
            </Button>
          ) : undefined
        }
      />
      <DpTable
        headers={headers}
        data={rows}
        getRowKey={(p) => p.id}
        loading={isLoading}
        minWidth={640}
        emptyText='Asnjë pagesë e planifikuar.'
      />
      <Box className='mt-3 flex justify-between border-t border-line pt-2'>
        <Text className='text-sub text-secondary'>Gjithsej e hapur</Text>
        <Money cents={data?.openCents ?? 0} strong />
      </Box>
      <Text className='mt-2 text-caption text-secondary'>
        Pagesat ndaj furnitorëve nuk kanë afate. Kjo listë është vetëm për
        planifikim.
      </Text>
      <PlannedModal opened={adding} onClose={() => setAdding(false)} />
    </Card>
  );
};

export default BankTab;
