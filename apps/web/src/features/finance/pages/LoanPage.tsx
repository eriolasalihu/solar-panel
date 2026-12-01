import { Anchor, Box, Button, Table, Text, TextInput } from '@mantine/core';
import {
  IconArrowLeft,
  IconCalendarDue,
  IconCash,
  IconCoins,
  IconFileText,
  IconPercentage,
  IconUpload,
} from '@tabler/icons-react';
import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import {
  Card,
  DpPageHeader,
  EmptyState,
  LoadState,
  SectionHeader,
  StatCard,
  StatusPill,
} from '@/components/common';
import { apiFileUrl } from '@/utils';
import type { LoanDetail } from '../api/bank';
import { LoanPlanModal } from '../components/BankModals';
import { todayIso } from '../components/text';
import { FinanceTable, Money } from '../components/ui';
import {
  formatBp,
  formatCents,
  formatFinanceDate,
  LOAN_LINE_STATUS,
  lookOf,
} from '../format';
import { useFinanceCan } from '../hooks/useFinanceCan';
import { useDocumentsFor, useFinanceStatus } from '../queries';
import {
  useBankAccounts,
  useLoan,
  useMarkLoanLinePaid,
  useUpdateLoan,
} from '../queries/bank';

const BANK_TAB = '/finance?tab=pagesat';

/** Kredia · plani i amortizimit (7.3, 8.6). */
const LoanPage = () => {
  const { id } = useParams();
  const loanId = Number(id);
  const { data: status, isLoading: statusLoading } = useFinanceStatus();
  const { data, isLoading, error } = useLoan(
    Number.isInteger(loanId) ? loanId : null,
  );
  if (!statusLoading && !status?.enabled) {
    return <Navigate to='/finance' replace />;
  }
  return (
    <LoadState
      loading={isLoading || statusLoading}
      error={error ? 'Kredia nuk u gjet ose nuk u ngarkua.' : null}
      empty={null}
      rows={5}
    >
      {data && <Loan loan={data} />}
    </LoadState>
  );
};

const Loan = ({ loan: l }: { loan: LoanDetail }) => {
  const can = useFinanceCan();
  const [replacing, setReplacing] = useState(false);
  const pay = useMarkLoanLinePaid();
  return (
    <Box className='flex flex-col gap-5'>
      <Box>
        <Button
          component={Link}
          to={BANK_TAB}
          variant='default'
          size='compact-sm'
          leftSection={<IconArrowLeft size={16} />}
          className='mb-3'
        >
          Pagesat & Banka
        </Button>
        <DpPageHeader
          title={`Kredia · ${l.bank}`}
          description={`${formatCents(l.principalCents)} · ${l.months} muaj · interes ${formatBp(l.rateBp)} · plani v${l.planVersion}`}
          action={
            can.importBank ? (
              <Button
                variant='default'
                leftSection={<IconUpload size={16} />}
                onClick={() => setReplacing(true)}
              >
                Ngarko plan të ri
              </Button>
            ) : undefined
          }
        />
      </Box>

      <Box className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
        <StatCard
          layout='tile'
          tone='primary'
          icon={IconCalendarDue}
          label='Kësti i ardhshëm'
          value={l.next ? formatCents(l.next.paymentCents) : '—'}
          note={
            l.next
              ? `nr. ${l.next.no} · ${formatFinanceDate(l.next.dueOn, false)}`
              : 'Të gjitha të paguara'
          }
        />
        <StatCard
          layout='tile'
          tone='success'
          icon={IconCash}
          label='Paguar deri sot'
          value={formatCents(l.paidSoFarCents)}
          note={`${l.paidLines} nga ${l.lines} këste`}
        />
        <StatCard
          layout='tile'
          tone='warning'
          icon={IconCoins}
          label='Mbetet për t’u paguar'
          value={formatCents(l.leftToPayCents)}
        />
        <StatCard
          layout='tile'
          tone='neutral'
          icon={IconPercentage}
          label='Interes i paguar këtë vit'
          value={formatCents(l.interestPaidInYearCents)}
        />
      </Box>

      <Box className='grid gap-5 lg:grid-cols-3'>
        <Card padding='lg' className='lg:col-span-2'>
          <SectionHeader
            title='Plani i amortizimit'
            description='Këstet shënohen të paguara vetë nga importi i bankës.'
            order={3}
            size='sm'
            className='mb-3'
          />
          <Box className='overflow-x-auto'>
            <FinanceTable className='min-w-[680px] text-sub'>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Nr.</Table.Th>
                  <Table.Th>Data</Table.Th>
                  <Table.Th className='text-right'>Kësti</Table.Th>
                  <Table.Th className='text-right'>Interesi</Table.Th>
                  <Table.Th className='text-right'>Kryegjëja</Table.Th>
                  <Table.Th className='text-right'>Mbetja</Table.Th>
                  <Table.Th>Statusi</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {l.plan.map((x) => (
                  <Table.Tr key={x.id}>
                    <Table.Td>{x.no}</Table.Td>
                    <Table.Td className='whitespace-nowrap'>
                      {formatFinanceDate(x.dueOn, false)}
                    </Table.Td>
                    <Table.Td className='text-right'>
                      <Money cents={x.paymentCents} />
                    </Table.Td>
                    <Table.Td className='text-right'>
                      <Money cents={x.interestCents} />
                    </Table.Td>
                    <Table.Td className='text-right'>
                      <Money cents={x.principalCents} />
                    </Table.Td>
                    <Table.Td className='text-right'>
                      <Money cents={x.balanceCents} />
                    </Table.Td>
                    <Table.Td>
                      <Box className='flex items-center gap-2 whitespace-nowrap'>
                        <StatusPill
                          look={lookOf(LOAN_LINE_STATUS, x.status)}
                          size='sm'
                        />
                        {x.paidOn && (
                          <Text className='text-caption text-secondary'>
                            {formatFinanceDate(x.paidOn, false)}
                            {x.fromBank ? ' · banka' : ''}
                          </Text>
                        )}
                        {!x.paidOn &&
                          x.status === 'i_ardhshmi' &&
                          can.importBank && (
                            <Button
                              size='compact-xs'
                              variant='subtle'
                              loading={pay.isPending}
                              onClick={() =>
                                pay.mutate({ lineId: x.id, paidOn: todayIso() })
                              }
                            >
                              Shëno të paguar
                            </Button>
                          )}
                      </Box>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </FinanceTable>
          </Box>
        </Card>
        <Box className='flex flex-col gap-5'>
          <BankSubject loan={l} canEdit={can.importBank} />
          <OverdraftSide />
          <LoanDocuments loanId={l.id} />
        </Box>
      </Box>

      <LoanPlanModal
        opened={replacing}
        loanId={l.id}
        onClose={() => setReplacing(false)}
      />
    </Box>
  );
};

const BankSubject = ({
  loan: l,
  canEdit,
}: {
  loan: LoanDetail;
  canEdit: boolean;
}) => {
  const [value, setValue] = useState(l.bankSubject ?? '');
  const save = useUpdateLoan();
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Si del në ekstrakt'
        description='Subjekti ose emri i kontos me të cilin banka e shkruan këstin. Përdoret për ta lidhur vetë.'
        order={3}
        size='sm'
        className='mb-2'
      />
      <TextInput
        value={value}
        disabled={!canEdit}
        onChange={(e) => setValue(e.currentTarget.value)}
      />
      {canEdit && value !== (l.bankSubject ?? '') && (
        <Button
          mt='sm'
          size='compact-sm'
          loading={save.isPending}
          onClick={() =>
            save.mutate({ id: l.id, bankSubject: value.trim() || null })
          }
        >
          Ruaj
        </Button>
      )}
    </Card>
  );
};

const OverdraftSide = () => {
  const { data } = useBankAccounts();
  const od = data?.accounts.filter((a) => a.overdraft) ?? [];
  return (
    <Card padding='lg'>
      <SectionHeader title='Overdrafti' order={3} size='sm' className='mb-2' />
      {od.length === 0 ? (
        <Text className='text-sub text-secondary'>Pa overdraft.</Text>
      ) : (
        od.map((a) => (
          <Text key={a.id} className='text-sub'>
            {a.name}: i lirë <Money cents={a.overdraft!.freeCents} strong /> nga{' '}
            <Money cents={a.overdraft!.limitCents} />
          </Text>
        ))
      )}
    </Card>
  );
};

const LoanDocuments = ({ loanId }: { loanId: number }) => {
  const { data: docs = [] } = useDocumentsFor('FinanceLoan', loanId);
  return (
    <Card padding='lg'>
      <SectionHeader title='Dokumentet' order={3} size='sm' className='mb-2' />
      {docs.length === 0 ? (
        <EmptyState compact>Asnjë plan i ngarkuar.</EmptyState>
      ) : (
        <Box className='divide-y divide-line'>
          {docs.map((d) => (
            <Box key={d.id} className='flex items-center gap-3 py-2'>
              <IconFileText
                size={18}
                aria-hidden
                className='shrink-0 text-secondary'
              />
              <Box className='min-w-0 flex-1'>
                <Text className='truncate text-sub font-semibold text-default'>
                  {d.fileName}
                </Text>
                <Text className='text-caption text-secondary'>
                  {formatFinanceDate(d.createdAt.slice(0, 10))}
                </Text>
              </Box>
              <Anchor
                href={apiFileUrl(d.url)}
                target='_blank'
                rel='noreferrer'
                className='text-sub'
              >
                Hap
              </Anchor>
            </Box>
          ))}
        </Box>
      )}
    </Card>
  );
};

export default LoanPage;
