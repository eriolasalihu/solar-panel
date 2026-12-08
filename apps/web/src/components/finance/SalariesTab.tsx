import { ActionIcon, Box, Button, Text } from '@mantine/core';
import {
  IconCash,
  IconChevronLeft,
  IconChevronRight,
  IconHourglassHigh,
  IconUsers,
} from '@tabler/icons-react';
import { addMonths, format } from 'date-fns';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDeleteSalaryPayment, useSalaryMonth } from '@/api/queries';
import { ConfirmModal, DpTable, StatCard, TagPill } from '@/components/common';
import { SalaryFormModal, SalaryPayModal } from '@/components/finance';
import { useEmployeeProfileMe } from '@/features/employee-profile/queries';
import { profilePath } from '@/features/employee-profile/routes';
import type { ISalaryRow, TableHeader } from '@/interfaces';
import { formatDate, formatEur, pluralize } from '@/utils';

const HEADERS: TableHeader<ISalaryRow>[] = [
  {
    key: 'employee',
    label: 'Personi',
    render: (r) => (
      <Box>
        <Text inherit className='font-semibold text-default'>
          {r.employee.fullName}
        </Text>
        <Text className='text-caption text-secondary'>{r.employee.role}</Text>
      </Box>
    ),
  },
  {
    key: 'monthlyEur',
    label: 'Rroga mujore',
    className: 'text-right',
    render: (r) =>
      r.monthlyEur === null ? (
        <Text inherit className='text-tertiary'>
          E pacaktuar
        </Text>
      ) : (
        <Text inherit className='font-bold tabular-nums text-default'>
          {formatEur(r.monthlyEur)}
        </Text>
      ),
  },
  {
    key: 'payment',
    label: 'Ky muaj',
    render: (r) =>
      r.payment ? (
        <Box>
          <TagPill
            tone='success'
            label={`E paguar ${formatDate(r.payment.paidAt, 'd MMM')} · ${formatEur(r.payment.amountEur)}`}
          />
          {r.payment.note && (
            <Text className='mt-1 text-caption text-secondary'>
              {r.payment.note}
            </Text>
          )}
        </Box>
      ) : r.monthlyEur === null ? (
        <Text inherit className='text-tertiary'>
          –
        </Text>
      ) : (
        <TagPill tone='warning' label='Pa paguar' />
      ),
  },
];

/**
 * The salaries of the people in Company structure, one month at a time:
 * what each earns, who was paid this month, how much and when, and what
 * is still to pay.
 */
const SalariesTab = () => {
  const [monthDate, setMonthDate] = useState(() => new Date());
  const month = format(monthDate, 'yyyy-MM');
  const monthLabel = formatDate(monthDate, 'LLLL yyyy');
  const { data, isLoading, isError } = useSalaryMonth(month);
  const removePayment = useDeleteSalaryPayment();
  // With the employee profile on, the salary has its history there.
  const { on: profileOn } = useEmployeeProfileMe();

  const [editing, setEditing] = useState<ISalaryRow | null>(null);
  const [paying, setPaying] = useState<ISalaryRow | null>(null);
  const [undoing, setUndoing] = useState<ISalaryRow>();
  const money = (v: number | undefined) =>
    v === undefined ? '–' : formatEur(v);

  return (
    <>
      <Box className='mb-4 flex items-center gap-2'>
        <ActionIcon
          variant='default'
          size='lg'
          aria-label='Muaji i kaluar'
          onClick={() => setMonthDate((d) => addMonths(d, -1))}
        >
          <IconChevronLeft size={18} />
        </ActionIcon>
        <Text
          aria-live='polite'
          className='min-w-[150px] text-center text-title text-default first-letter:uppercase'
        >
          {monthLabel}
        </Text>
        <ActionIcon
          variant='default'
          size='lg'
          aria-label='Muaji tjetër'
          onClick={() => setMonthDate((d) => addMonths(d, 1))}
        >
          <IconChevronRight size={18} />
        </ActionIcon>
      </Box>

      <Box className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
        <StatCard
          layout='tile'
          tone='primary'
          icon={IconUsers}
          label='Rrogat e muajit'
          value={money(data?.totals.dueEur)}
          note={
            data && data.totals.withoutSalary > 0
              ? `${pluralize(data.totals.withoutSalary, 'person', 'persona')} pa rrogë të caktuar`
              : 'Sipas rrogave mujore'
          }
        />
        <StatCard
          layout='tile'
          tone='success'
          icon={IconCash}
          label='Paguar'
          value={money(data?.totals.paidEur)}
          note='Këtë muaj'
        />
        <StatCard
          layout='tile'
          tone={data && data.totals.unpaidCount > 0 ? 'warning' : 'success'}
          icon={IconHourglassHigh}
          label='Pa paguar'
          value={money(data?.totals.unpaidEur)}
          note={
            data
              ? data.totals.unpaidCount > 0
                ? pluralize(data.totals.unpaidCount, 'person', 'persona')
                : 'Të gjithë u paguan'
              : '–'
          }
        />
      </Box>

      <Box className='mt-5'>
        <DpTable
          headers={HEADERS}
          data={data?.rows ?? []}
          getRowKey={(r) => r.employee.id}
          loading={isLoading}
          minWidth={720}
          emptyText={
            isError
              ? 'Rrogat nuk u ngarkuan. Kontrolloni internetin dhe rifreskoni faqen.'
              : 'Ende nuk ka persona te Struktura e kompanisë.'
          }
          rowActions={(r) => (
            <Box className='flex items-center justify-end gap-2'>
              {r.payment ? (
                <Button
                  size='compact-xs'
                  variant='default'
                  onClick={() => setUndoing(r)}
                >
                  Hiq pagesën
                </Button>
              ) : (
                <Button
                  size='compact-xs'
                  variant='light'
                  onClick={() => setPaying(r)}
                >
                  Shëno të paguar
                </Button>
              )}
              {profileOn ? (
                <Button
                  component={Link}
                  to={profilePath(r.employee.id, 'paga')}
                  size='compact-xs'
                  variant='default'
                >
                  Paga te profili
                </Button>
              ) : (
                <Button
                  size='compact-xs'
                  variant='default'
                  onClick={() => setEditing(r)}
                >
                  {r.monthlyEur === null ? 'Vendos rrogën' : 'Ndrysho rrogën'}
                </Button>
              )}
            </Box>
          )}
        />
      </Box>

      {data && data.former.length > 0 && (
        <Text className='mt-3 text-sub text-secondary'>
          Paguar këtë muaj edhe për persona që nuk janë më në strukturë:{' '}
          {data.former
            .map((f) => `${f.name} (${formatEur(f.payment.amountEur)})`)
            .join(', ')}
          .
        </Text>
      )}

      <SalaryFormModal row={editing} onClose={() => setEditing(null)} />
      <SalaryPayModal
        row={paying}
        month={month}
        monthLabel={monthLabel}
        onClose={() => setPaying(null)}
      />
      <ConfirmModal
        opened={Boolean(undoing)}
        title='Hiq pagesën e rrogës'
        submitLabel='Hiqe'
        message={`Të hiqet pagesa e ${monthLabel} për ${undoing?.employee.fullName ?? ''}? Muaji del prapë si i papaguar.`}
        loading={removePayment.isPending}
        onClose={() => setUndoing(undefined)}
        onConfirm={() =>
          undoing?.payment &&
          removePayment.mutate(undoing.payment.id, {
            onSettled: () => setUndoing(undefined),
          })
        }
      />
    </>
  );
};

export default SalariesTab;
