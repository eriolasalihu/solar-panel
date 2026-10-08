import { Box, Button, TextInput } from '@mantine/core';
import {
  IconBolt,
  IconInbox,
  IconPlus,
  IconSearch,
  IconSparkles,
  IconTrendingUp,
} from '@tabler/icons-react';
import { useState } from 'react';
import { useDeleteLead, useLeads } from '@/api/queries';
import {
  ConfirmModal,
  DpPageHeader,
  DpTable,
  FilterPills,
  StatCard,
} from '@/components/common';
import {
  ConvertLeadModal,
  LeadFormModal,
  LeadRowAction,
} from '@/components/leads';
import { LEAD_FILTERS } from '@/config';
import { leadHeaders } from '@/config/tableHeaders';
import { useLeadStats, useListFilter } from '@/hooks';
import { LeadStatus, type ILead, type LeadFormState } from '@/interfaces';
import { formatKw } from '@/utils';

const listOptions = {
  categoryOf: (l: ILead) => l.status,
  fields: (l: ILead) => [l.fullName, l.company, l.email, l.phone, l.city],
};

const LeadsPage = () => {
  const { data: leads = [], isLoading, isError } = useLeads();
  const deleteLead = useDeleteLead();
  const stats = useLeadStats(leads);
  const { filter, setFilter, search, setSearch, results, countOf } =
    useListFilter(leads, listOptions);

  const [form, setForm] = useState<LeadFormState>({ opened: false });
  const [converting, setConverting] = useState<ILead>();
  const [deleting, setDeleting] = useState<ILead>();

  const loadingValue = (v: string) => (isLoading ? '–' : v);

  return (
    <>
      <DpPageHeader
        title='Klientët'
        description='Persona të interesuar për energji solare që ende nuk janë partnerë.'
        action={
          <Button
            leftSection={<IconPlus size={18} />}
            onClick={() => setForm({ opened: true })}
          >
            Shto klient
          </Button>
        }
      />

      <Box className='mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4'>
        <StatCard
          layout='inline'
          icon={IconInbox}
          label='Për t’u ndjekur'
          value={loadingValue(String(stats.openCount))}
          note='Të rinj, të kontaktuar ose të kualifikuar'
        />
        <StatCard
          layout='inline'
          icon={IconSparkles}
          label='Të rinj këtë javë'
          value={loadingValue(String(stats.newThisWeek))}
          note='Të shtuar në 7 ditët e fundit'
        />
        <StatCard
          layout='inline'
          icon={IconTrendingUp}
          label='Shkalla e konvertimit'
          value={
            stats.conversionRate === null ? '—' : `${stats.conversionRate}%`
          }
          note={
            stats.conversionRate === null
              ? 'Ende nuk ka klientë të vendosur'
              : `${stats.converted} të konvertuar · ${stats.lost} të humbur`
          }
        />
        <StatCard
          layout='inline'
          icon={IconBolt}
          label='Interesi i hapur'
          value={loadingValue(formatKw(stats.openKw))}
          note='Madhësia e vlerësuar e klientëve të hapur'
        />
      </Box>

      <Box className='mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between'>
        <FilterPills
          value={filter}
          onChange={setFilter}
          options={LEAD_FILTERS.map((f) => ({ ...f, count: countOf(f.value) }))}
        />
        <TextInput
          className='w-full lg:max-w-[320px]'
          placeholder='Kërko emër, kompani, telefon, qytet'
          leftSection={<IconSearch size={16} />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
        />
      </Box>

      <DpTable
        headers={leadHeaders}
        data={results}
        getRowKey={(l) => l.id}
        loading={isLoading}
        minWidth={860}
        emptyText={
          isError
            ? 'Klientët nuk u ngarkuan. A po punon nestjs-api?'
            : leads.length === 0
              ? 'Ende nuk ka klientë. Shtoni personin e radhës që telefonon për energji solare.'
              : 'Asnjë klient nuk përputhet me këtë filtër'
        }
        onEdit={(lead) => setForm({ opened: true, lead })}
        onDelete={setDeleting}
        rowActions={(lead) => (
          <LeadRowAction lead={lead} onConvert={setConverting} />
        )}
      />

      <LeadFormModal
        opened={form.opened}
        lead={form.lead}
        onClose={() => setForm({ opened: false })}
      />
      <ConvertLeadModal
        lead={converting}
        onClose={() => setConverting(undefined)}
      />
      <ConfirmModal
        opened={Boolean(deleting)}
        title='Fshi klientin'
        confirmLabel='Fshi'
        message={
          deleting?.status === LeadStatus.CONVERTED
            ? `Të fshihet klienti "${deleting.fullName}"? Partneri që u krijua prej tij mbetet.`
            : `Të fshihet "${deleting?.fullName}"? Ky veprim nuk mund të zhbëhet.`
        }
        loading={deleteLead.isPending}
        onClose={() => setDeleting(undefined)}
        onConfirm={() =>
          deleting &&
          deleteLead.mutate(deleting.id, {
            onSettled: () => setDeleting(undefined),
          })
        }
      />
    </>
  );
};

export default LeadsPage;
