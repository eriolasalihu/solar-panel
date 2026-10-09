import { Box, Text } from '@mantine/core';
import {
  IconAlertTriangle,
  IconCalendarDue,
  IconCash,
  IconFileInvoice,
} from '@tabler/icons-react';
import {
  DpTable,
  ItemCell,
  Panel,
  StatCard,
  StatusPill,
} from '@/components/common';
import { reportLook } from '@/config';
import type { ICompanyReport, TableHeader } from '@/interfaces';
import { formatDate, formatEuro, pluralize } from '@/utils';

type Invoice = ICompanyReport['money']['toFollow'][number];

/** "5 ditë vonesë" in red once past due, "Pa paguar" in orange before. */
const invoiceLook = (inv: Invoice) =>
  inv.daysOverdue > 0
    ? reportLook(`${pluralize(inv.daysOverdue, 'ditë', 'ditë')} vonesë`, 'bad')
    : reportLook('Pa paguar', 'warn');

const HEADERS: TableHeader<Invoice>[] = [
  {
    key: 'number',
    label: 'Fatura',
    render: (inv) => <ItemCell title={inv.number} subtitle={inv.project} />,
  },
  {
    key: 'amountEur',
    label: 'Shuma',
    className: 'whitespace-nowrap text-right',
    render: (inv) => formatEuro(inv.amountEur),
  },
  {
    key: 'openEur',
    label: 'Pa paguar',
    className: 'whitespace-nowrap text-right font-semibold',
    render: (inv) => formatEuro(inv.openEur),
  },
  {
    key: 'dueDate',
    label: 'Afati',
    className: 'whitespace-nowrap',
    render: (inv) => formatDate(inv.dueDate, 'dd.MM.yyyy'),
  },
  {
    key: 'status',
    label: 'Gjendja',
    render: (inv) => <StatusPill look={invoiceLook(inv)} size='sm' />,
  },
];

/** "Paratë": invoiced, collected, overdue this week, and who to call. */
const ReportMoneyTab = ({ report }: { report: ICompanyReport }) => {
  const { money } = report;

  return (
    <Box className='flex flex-col gap-4'>
      <Box className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        <StatCard
          layout='tile'
          icon={IconFileInvoice}
          label='Faturuar këtë javë'
          value={formatEuro(money.invoicedEur)}
          note={pluralize(money.invoicedCount, 'faturë', 'fatura')}
          tone='info'
        />
        <StatCard
          layout='tile'
          icon={IconCash}
          label='Arkëtuar këtë javë'
          value={formatEuro(money.collectedEur)}
          note={pluralize(money.paymentsCount, 'pagesë', 'pagesa')}
          tone='success'
        />
        <StatCard
          layout='tile'
          icon={IconAlertTriangle}
          label='Me vonesë'
          value={formatEuro(money.overdueEur)}
          note={pluralize(money.overdueCount, 'faturë', 'fatura')}
          tone={money.overdueCount > 0 ? 'danger' : 'neutral'}
          highlight={money.overdueCount > 0}
        />
        <StatCard
          layout='tile'
          icon={IconCalendarDue}
          label='Pritet javën tjetër'
          value={formatEuro(money.expectedNextWeekEur)}
          note='fatura me afat javën tjetër'
          tone='primary'
        />
      </Box>

      <Panel
        title='Faturat për t’u ndjekur'
        description='Të papaguarat, ato me vonesë së pari.'
        compact
        className='min-w-0'
      >
        <DpTable
          headers={HEADERS}
          data={money.toFollow}
          getRowKey={(inv) => inv.id}
          emptyText='Të gjitha faturat janë paguar.'
          minWidth={640}
          mobileRow={(inv) => (
            <Box className='flex items-center justify-between gap-3'>
              <Box className='min-w-0'>
                <Text className='truncate text-sm font-semibold text-default'>
                  {inv.number} · {formatEuro(inv.openEur)}
                </Text>
                <Text className='truncate text-xs text-secondary'>
                  {inv.project}
                </Text>
              </Box>
              <StatusPill look={invoiceLook(inv)} size='sm' />
            </Box>
          )}
        />
      </Panel>
    </Box>
  );
};

export default ReportMoneyTab;
