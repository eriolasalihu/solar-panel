import { Anchor, Box, Button, Table, Text } from '@mantine/core';
import {
  IconArrowRight,
  IconBuildingFactory2,
  IconCoins,
  IconFileInvoice,
  IconReceipt2,
  IconWallet,
} from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Callout,
  Card,
  EmptyState,
  LoadState,
  SectionHeader,
  StatCard,
} from '@/components/common';
import type { ProjectMoneyPage } from '../api/projects';
import { formatCents, formatFinanceDate, formatSignedCents } from '../format';
import { useProjectMoney } from '../queries/projects';
import { billPath, contractPath, shareText, supplierPath } from './text';
import {
  BillPill,
  FinanceTable,
  FinancedByAce,
  InstallmentPill,
  Money,
} from './ui';

/**
 * Projektet → Paratë (8.12): what the project has cost and earned so far.
 * Costs are shown as billed, never as paid (6.5). `fallback` is shown when
 * this login may not see the project's money (an engineer of another one).
 */
const ProjectMoneyV2 = ({
  projectId,
  fallback,
}: {
  projectId: number;
  fallback: ReactNode;
}) => {
  const { data, isLoading, error } = useProjectMoney(projectId);
  const forbidden =
    (error as { response?: { status?: number } } | null)?.response?.status ===
    403;
  if (forbidden) return <>{fallback}</>;
  return (
    <LoadState
      loading={isLoading}
      error={error ? 'Paratë e projektit nuk u ngarkuan.' : null}
      empty={null}
      rows={4}
    >
      {data && <Money2 m={data} />}
    </LoadState>
  );
};

/** Five cards: three on the first row, two wider ones on the second. */
const TOP = 'xl:col-span-2';
const BOTTOM = 'xl:col-span-3';

const Money2 = ({ m }: { m: ProjectMoneyPage }) => (
  <Box className='flex flex-col gap-4'>
    <Box className='flex justify-end'>
      <Button
        component={Link}
        to={`/finance?tab=${m.installments.length ? 'kontratat' : 'pasqyra'}`}
        variant='default'
        rightSection={<IconArrowRight size={16} aria-hidden />}
      >
        Hap te Financa
      </Button>
    </Box>
    <Box className='grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-6'>
      <StatCard
        className={TOP}
        layout='tile'
        tone='neutral'
        icon={IconFileInvoice}
        label='Kontrata'
        value={m.contractGrossCents ? formatCents(m.contractGrossCents) : '—'}
        note={m.contractGrossCents ? 'me TVSH, me anekset' : 'pa kontratë'}
      />
      <StatCard
        className={TOP}
        layout='tile'
        tone='info'
        icon={IconReceipt2}
        label='Faturuar'
        value={formatCents(m.invoicedGrossCents)}
        note={
          m.invoicedPct != null ? `${m.invoicedPct}% e kontratës` : undefined
        }
      />
      <StatCard
        className={TOP}
        layout='tile'
        tone='success'
        icon={IconCoins}
        label='Arkëtuar'
        value={formatCents(m.collectedGrossCents)}
      />
      <StatCard
        className={BOTTOM}
        layout='tile'
        tone='warning'
        icon={IconBuildingFactory2}
        label='Kosto deri sot'
        value={formatCents(m.costSoFarCents)}
        note={`material ${formatCents(m.materialCents)} · punë ${formatCents(m.workCents)}`}
      />
      <StatCard
        className={BOTTOM}
        layout='tile'
        tone={m.financedByAceCents > 0 ? 'danger' : 'success'}
        icon={IconWallet}
        label='Financuar nga ACE'
        value={
          m.financedByAceCents > 0
            ? formatCents(m.financedByAceCents)
            : 'E mbuluar'
        }
        note='kosto − arkëtuar pa TVSH'
      />
    </Box>

    {m.invoicingBehind && (
      <Callout tone='warning' title='Faturimi mbetet pas punës'>
        Terreni është në {m.terreniPct}% kurse faturuar është{' '}
        {m.invoicedPct ?? 0}% e kontratës.
      </Callout>
    )}

    <Installments m={m} />

    <Box className='grid gap-4 lg:grid-cols-2'>
      <Card padding='lg'>
        <SectionHeader title='Marzha' order={3} size='sm' className='mb-3' />
        <Box className='grid gap-4 sm:grid-cols-2'>
          <Box>
            <Text className='text-caption text-secondary'>Marzha deri sot</Text>
            <Text className='text-lead font-bold tabular-nums text-default'>
              {formatCents(m.marginSoFarCents)}
            </Text>
            <Text className='text-caption text-secondary'>
              faturuar pa TVSH {formatCents(m.invoicedNetCents)} − kosto deri
              sot
            </Text>
          </Box>
          <Box>
            <Text className='text-caption text-secondary'>Marzha e pritur</Text>
            <Text className='text-lead font-bold tabular-nums text-default'>
              {formatCents(m.expectedMarginCents)}
            </Text>
            <Text className='text-caption text-secondary'>
              kontrata pa TVSH {formatCents(m.contractNetCents)} −{' '}
              {m.finished
                ? 'kosto përfundimtare'
                : m.budget
                  ? `më e madhja nga buxheti (${formatCents(m.budget.totalCents)}) dhe kostoja`
                  : 'kosto deri sot (pa buxhet nga Kalkulo)'}
              {m.overBudget ? ' · mbi buxhet' : ''}
            </Text>
          </Box>
        </Box>
        <Text className='mt-3 text-sub text-secondary'>
          Marzha deri sot lëviz me çdo faturë: kostoja (materiali, puna) vjen
          shpesh para këstit, ndaj për një projekt në punë ajo mund të jetë e
          ulët ose negative, ndërsa marzha e pritur tregon ku përfundon.
        </Text>
      </Card>
      <Cash m={m} />
    </Box>

    <Material m={m} />
    <Work m={m} />
  </Box>
);

const Cash = ({ m }: { m: ProjectMoneyPage }) => {
  const { cash } = m;
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Paratë e projektit'
        description='Çka ka hyrë dhe çka ka dalë deri sot, me TVSH'
        order={3}
        size='sm'
        className='mb-2'
      />
      <Box className='divide-y divide-line text-sub'>
        <Box className='flex justify-between gap-3 py-2'>
          <span className='text-secondary'>Arkëtuar nga klienti</span>
          <span className='font-semibold tabular-nums'>
            {formatCents(cash.collectedCents)}
          </span>
        </Box>
        <Box className='flex justify-between gap-3 py-2'>
          <span className='text-secondary'>
            Paguar furnitorëve për faturat e projektit
          </span>
          <span className='font-semibold tabular-nums'>
            {formatSignedCents(-cash.paidCents)}
          </span>
        </Box>
        <Box className='flex items-baseline justify-between gap-3 py-2.5'>
          <span className='font-bold text-default'>Pozicioni sot</span>
          <span
            className={`text-lead font-bold tabular-nums ${cash.positionCents < 0 ? 'text-danger-fg' : 'text-success-fg'}`}
          >
            {formatSignedCents(cash.positionCents)}
          </span>
        </Box>
        {cash.lines.map((l, i) => (
          <Box
            key={`${l.direction}:${l.label}:${i}`}
            className='flex justify-between gap-3 py-2'
          >
            <span className='min-w-0 truncate text-secondary'>
              {l.direction === 'in' ? 'Hyrje' : 'Dalje'} · {l.label}
              {l.on
                ? ` · ${l.direction === 'in' ? 'rreth ' : ''}${formatFinanceDate(l.on, false)}`
                : ''}
              {l.status === 'contested' ? ' · e kontestuar' : ''}
            </span>
            <span className='shrink-0 font-semibold tabular-nums'>
              {formatSignedCents(l.direction === 'in' ? l.cents : -l.cents)}
            </span>
          </Box>
        ))}
      </Box>
      <Text className='mt-2 text-caption text-secondary'>
        Materiali nga Stoku nuk hyn këtu: paguhet me faturat e furnitorëve të
        Stokut.
      </Text>
    </Card>
  );
};

const Installments = ({ m }: { m: ProjectMoneyPage }) => (
  <Card padding='lg'>
    <SectionHeader title='Këstet' order={3} size='sm' className='mb-3' />
    {m.installments.length === 0 ? (
      <EmptyState compact>
        Pa kontratë me klientin. Shtoje te Financa → Kontratat.
      </EmptyState>
    ) : (
      <Box className='grid gap-2 sm:grid-cols-2 lg:grid-cols-4'>
        {m.installments.map((k) => (
          <Box
            key={k.id}
            className='rounded-card-sm bg-surface-muted p-3 ring-1 ring-line'
          >
            <Text className='text-caption text-secondary'>
              Kësti {k.no} · {shareText(k.shareBp)}
            </Text>
            <Anchor
              component={Link}
              to={contractPath(k.contractId)}
              className='text-sub font-bold'
            >
              {k.label}
            </Anchor>
            <Text className='text-sub tabular-nums'>
              {formatCents(k.amountGrossCents)}
            </Text>
            <Box className='mt-1 flex flex-wrap items-center gap-2'>
              <InstallmentPill status={k.status} />
              {k.expectedOn && (
                <Text className='text-caption text-secondary'>
                  pritet {formatFinanceDate(k.expectedOn, false)}
                </Text>
              )}
            </Box>
          </Box>
        ))}
      </Box>
    )}
  </Card>
);

const Material = ({ m }: { m: ProjectMoneyPage }) => (
  <Card padding='lg'>
    <SectionHeader
      title='Materiali'
      description={
        m.budget
          ? `Dalë nga Stoku dhe dërguar direkt në vend, me çmimin e faturës së fundit. Buxheti nga kalkulimi i ${formatFinanceDate(m.budget.on)}.`
          : 'Dalë nga Stoku dhe dërguar direkt në vend, me çmimin e faturës së fundit. Projekti nuk ka kalkulim, ndaj nuk ka buxhet.'
      }
      order={3}
      size='sm'
      className='mb-3'
    />
    <Box className='overflow-x-auto'>
      <FinanceTable className='min-w-[520px] text-sub'>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Kategoria</Table.Th>
            <Table.Th className='text-right'>Buxheti</Table.Th>
            <Table.Th className='text-right'>Dalë</Table.Th>
            <Table.Th className='text-right'>Mbetur nga buxheti</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {m.material.byBudget.map((b) => (
            <Table.Tr key={b.key}>
              <Table.Td className='font-semibold'>{b.label}</Table.Td>
              <Table.Td className='text-right'>
                <Money cents={b.budgetCents} />
              </Table.Td>
              <Table.Td className='text-right'>
                <Money cents={b.issuedCents} />
              </Table.Td>
              <Table.Td
                className={`text-right ${b.leftCents != null && b.leftCents < 0 ? 'text-danger-fg' : ''}`}
              >
                <Money cents={b.leftCents} />
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </FinanceTable>
    </Box>
    {m.material.rows.length > 0 && (
      <Box className='mt-4 overflow-x-auto'>
        <FinanceTable className='min-w-[560px] text-sub'>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Artikulli</Table.Th>
              <Table.Th className='text-right'>Sasia</Table.Th>
              <Table.Th className='text-right'>Çmimi</Table.Th>
              <Table.Th className='text-right'>Vlera</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {m.material.rows.map((r) => (
              <Table.Tr key={r.productId}>
                <Table.Td>{r.name}</Table.Td>
                <Table.Td className='text-right tabular-nums'>{r.qty}</Table.Td>
                <Table.Td className='text-right'>
                  <Money cents={r.unitCostCents} />
                  {r.costFrom === 'katalogu' && (
                    <Text className='text-caption text-secondary'>
                      nga katalogu
                    </Text>
                  )}
                </Table.Td>
                <Table.Td className='text-right'>
                  <Money cents={r.cents} strong />
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </FinanceTable>
      </Box>
    )}
  </Card>
);

const Work = ({ m }: { m: ProjectMoneyPage }) => (
  <Card padding='lg'>
    <SectionHeader
      title='Puna dhe shërbimet'
      description='Faturat e marra me etiketën e këtij projekti, pa TVSH, minus notat kreditore.'
      order={3}
      size='sm'
      className='mb-3'
    />
    {m.work.length === 0 ? (
      <EmptyState compact>Asnjë faturë e marrë për këtë projekt.</EmptyState>
    ) : (
      <Box className='overflow-x-auto'>
        <FinanceTable className='min-w-[620px] text-sub'>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Furnitori</Table.Th>
              <Table.Th>Fatura</Table.Th>
              <Table.Th>Data</Table.Th>
              <Table.Th>Kategoria</Table.Th>
              <Table.Th>Gjendja</Table.Th>
              <Table.Th className='text-right'>Pa TVSH</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {m.work.flatMap((g) =>
              g.bills.map((b, i) => (
                <Table.Tr key={b.billId}>
                  <Table.Td className='font-semibold'>
                    {i > 0 ? null : g.supplier ? (
                      <Anchor
                        component={Link}
                        to={supplierPath(g.supplier.id)}
                        className='text-sub font-bold'
                      >
                        {g.name}
                      </Anchor>
                    ) : (
                      g.name
                    )}
                  </Table.Td>
                  <Table.Td>
                    <Anchor
                      component={Link}
                      to={billPath(b.billId)}
                      className='text-sub'
                    >
                      {b.supplierNo}
                    </Anchor>
                  </Table.Td>
                  <Table.Td>{formatFinanceDate(b.issuedOn, false)}</Table.Td>
                  <Table.Td>{b.category ?? '—'}</Table.Td>
                  <Table.Td>
                    <BillPill status={b.status} />
                  </Table.Td>
                  <Table.Td className='text-right'>
                    <Money cents={b.netCents} />
                  </Table.Td>
                </Table.Tr>
              )),
            )}
          </Table.Tbody>
          <Table.Tfoot>
            <Table.Tr>
              <Table.Td colSpan={5} className='font-semibold'>
                Gjithsej
              </Table.Td>
              <Table.Td className='text-right'>
                <Money cents={m.workCents} strong />
              </Table.Td>
            </Table.Tr>
          </Table.Tfoot>
        </FinanceTable>
      </Box>
    )}
    <Box className='mt-3 flex justify-end'>
      <Text className='text-sub text-secondary'>
        Financuar nga ACE: <FinancedByAce cents={m.financedByAceCents} />
      </Text>
    </Box>
  </Card>
);

export default ProjectMoneyV2;
