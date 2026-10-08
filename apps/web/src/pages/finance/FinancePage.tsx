import { Box, Button, Text, TextInput } from '@mantine/core';
import {
  IconAlertTriangle,
  IconCash,
  IconFileInvoice,
  IconPlus,
  IconReceipt2,
  IconSearch,
} from '@tabler/icons-react';
import { useState } from 'react';
import {
  useDeleteInvoice,
  useFinanceSummary,
  useInvoices,
} from '@/api/queries';
import {
  ConfirmModal,
  DpPageHeader,
  DpTable,
  FilterPills,
  StatCard,
} from '@/components/common';
import {
  FinanceChart,
  InvoiceDrawer,
  InvoiceFormModal,
  PaymentFormModal,
} from '@/components/finance';
import { INVOICE_FILTERS } from '@/config';
import { invoiceHeaders } from '@/config/tableHeaders';
import { useListFilter } from '@/hooks';
import type { IInvoice, InvoiceFormState } from '@/interfaces';
import { formatEur, pluralize } from '@/utils';

const listOptions = {
  categoryOf: (inv: IInvoice) => inv.status,
  fields: (inv: IInvoice) => [
    inv.number,
    inv.project.title,
    inv.project.partner.name,
  ],
};

const FinancePage = () => {
  const { data: summary, isLoading: summaryLoading } = useFinanceSummary();
  const { data: invoices = [], isLoading, isError } = useInvoices();
  const deleteInvoice = useDeleteInvoice();
  const { filter, setFilter, search, setSearch, results, countOf } =
    useListFilter(invoices, listOptions);

  const [form, setForm] = useState<InvoiceFormState>({ opened: false });
  const [openId, setOpenId] = useState<number | null>(null);
  const [paying, setPaying] = useState<IInvoice | null>(null);
  const [deleting, setDeleting] = useState<IInvoice>();

  // Looked up from the list so the drawer shows fresh data after a payment.
  const openInvoice = invoices.find((i) => i.id === openId) ?? null;
  const money = (v: number | undefined) =>
    summaryLoading || v === undefined ? '–' : formatEur(v);

  return (
    <>
      <DpPageHeader
        title='Financa'
        description='Faturat dhe pagesat e projekteve.'
        action={
          <Button
            leftSection={<IconPlus size={18} />}
            onClick={() => setForm({ opened: true })}
          >
            Faturë e re
          </Button>
        }
      />

      <Box className='mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4'>
        <StatCard
          layout='inline'
          tone='primary'
          icon={IconFileInvoice}
          label='Faturuar'
          value={money(summary?.invoicedEur)}
          note='Pa faturat e anuluara'
        />
        <StatCard
          layout='inline'
          tone='success'
          icon={IconCash}
          label='Arkëtuar'
          value={money(summary?.paidEur)}
          note='Pagesat e regjistruara'
        />
        <StatCard
          layout='inline'
          tone='warning'
          icon={IconReceipt2}
          label='Për t’u arkëtuar'
          value={money(summary?.outstandingEur)}
          note={
            summary
              ? pluralize(
                  summary.openInvoiceCount,
                  'faturë e hapur',
                  'fatura të hapura',
                )
              : '–'
          }
        />
        <StatCard
          layout='inline'
          tone='danger'
          icon={IconAlertTriangle}
          label='Me vonesë'
          value={money(summary?.overdueEur)}
          note={
            summary ? pluralize(summary.overdueCount, 'faturë', 'fatura') : '–'
          }
        />
      </Box>

      {summary && summary.uninvoicedWonEur > 0 && (
        <Text className='mt-3 text-sm text-secondary'>
          Projektet e fituara kanë ende{' '}
          <span className='font-semibold text-default'>
            {formatEur(summary.uninvoicedWonEur)}
          </span>{' '}
          pa faturuar.
        </Text>
      )}

      {summary && (
        <Box className='mt-5'>
          <FinanceChart byMonth={summary.byMonth} />
        </Box>
      )}

      <Box className='mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between'>
        <FilterPills
          value={filter}
          onChange={setFilter}
          options={INVOICE_FILTERS.map((f) => ({
            ...f,
            count: countOf(f.value),
          }))}
        />
        <TextInput
          className='w-full lg:max-w-[320px]'
          placeholder='Kërko numrin, projektin, klientin'
          leftSection={<IconSearch size={16} />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
        />
      </Box>

      <DpTable
        headers={invoiceHeaders}
        data={results}
        getRowKey={(inv) => inv.id}
        loading={isLoading}
        minWidth={820}
        emptyText={
          isError
            ? 'Faturat nuk u ngarkuan. A po punon nestjs-api?'
            : invoices.length === 0
              ? 'Asnjë faturë ende. Krijo të parën për një projekt.'
              : 'Asnjë faturë nuk përputhet me filtrin'
        }
        rowActions={(inv) => (
          <Button
            size='compact-xs'
            variant='light'
            onClick={() => setOpenId(inv.id)}
          >
            Hap
          </Button>
        )}
      />

      <InvoiceDrawer
        invoice={openInvoice}
        onClose={() => setOpenId(null)}
        onEdit={(invoice) => setForm({ opened: true, invoice })}
        onAddPayment={setPaying}
        onDelete={setDeleting}
      />
      <InvoiceFormModal
        opened={form.opened}
        invoice={form.invoice}
        projectId={form.projectId}
        onClose={() => setForm({ opened: false })}
      />
      <PaymentFormModal invoice={paying} onClose={() => setPaying(null)} />
      <ConfirmModal
        opened={Boolean(deleting)}
        title='Fshi faturën'
        confirmLabel='Fshi'
        message={`Të fshihet fatura ${deleting?.number ?? ''}? Kjo nuk mund të kthehet.`}
        loading={deleteInvoice.isPending}
        onClose={() => setDeleting(undefined)}
        onConfirm={() =>
          deleting &&
          deleteInvoice.mutate(deleting.id, {
            onSuccess: () => setOpenId(null),
            onSettled: () => setDeleting(undefined),
          })
        }
      />
    </>
  );
};

export default FinancePage;
