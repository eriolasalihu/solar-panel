import { Button, TextInput } from '@mantine/core';
import { IconPlus, IconSearch } from '@tabler/icons-react';
import { useState } from 'react';
import { useDeletePartner, usePartners } from '@/api/queries';
import { ConfirmModal, DpPageHeader, DpTable } from '@/components/common';
import { PartnerFormModal } from '@/components/partners';
import { partnerHeaders } from '@/config/tableHeaders';
import { useSearch } from '@/hooks';
import type { IPartner, PartnerFormState } from '@/interfaces';

const searchFields = (p: IPartner) => [p.name, p.contactName, p.email, p.city];

const PartnersPage = () => {
  const { data: partners = [], isLoading, isError } = usePartners();
  const deletePartner = useDeletePartner();
  const { search, setSearch, results } = useSearch(partners, searchFields);

  const [form, setForm] = useState<PartnerFormState>({ opened: false });
  const [deleting, setDeleting] = useState<IPartner>();

  return (
    <>
      <DpPageHeader
        title='Partnerët'
        description='Klientët me të cilët ACSOLAR ka partneritet.'
        action={
          <Button
            leftSection={<IconPlus size={18} />}
            onClick={() => setForm({ opened: true })}
          >
            Shto partner
          </Button>
        }
      />
      <TextInput
        mt='lg'
        className='w-full sm:max-w-[360px]'
        placeholder='Kërko emër, kontakt, email, qytet'
        leftSection={<IconSearch size={16} />}
        value={search}
        onChange={(e) => setSearch(e.currentTarget.value)}
      />

      <DpTable
        headers={partnerHeaders}
        data={results}
        getRowKey={(p) => p.id}
        loading={isLoading}
        emptyText={
          isError
            ? 'Partnerët nuk u ngarkuan. A po punon nestjs-api?'
            : 'Ende nuk ka partnerë'
        }
        onEdit={(partner) => setForm({ opened: true, partner })}
        onDelete={setDeleting}
      />

      <PartnerFormModal
        opened={form.opened}
        partner={form.partner}
        onClose={() => setForm({ opened: false })}
      />
      <ConfirmModal
        opened={Boolean(deleting)}
        title='Fshi partnerin'
        confirmLabel='Fshi'
        message={`Të fshihet "${deleting?.name}"? Ky veprim nuk mund të zhbëhet.`}
        loading={deletePartner.isPending}
        onClose={() => setDeleting(undefined)}
        onConfirm={() =>
          deleting &&
          deletePartner.mutate(deleting.id, {
            onSettled: () => setDeleting(undefined),
          })
        }
      />
    </>
  );
};

export default PartnersPage;
