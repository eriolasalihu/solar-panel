import { Badge, Button, TextInput } from '@mantine/core';
import { IconPlus, IconSearch } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { useDeletePartner, usePartners } from '@/api/queries';
import { ConfirmDeleteModal, DpPageHeader, DpTable } from '@/components/common';
import PartnerFormModal from '@/components/partners/PartnerFormModal';
import { PARTNER_TYPE_COLORS, PARTNER_TYPE_LABELS } from '@/config';
import type { IPartner, TableHeader } from '@/interfaces';

const headers: TableHeader<IPartner>[] = [
  {
    key: 'name',
    label: 'Name',
    render: (partner) => <span className='font-semibold'>{partner.name}</span>,
  },
  {
    key: 'type',
    label: 'Type',
    render: (partner) => (
      <Badge variant='light' color={PARTNER_TYPE_COLORS[partner.type]}>
        {PARTNER_TYPE_LABELS[partner.type]}
      </Badge>
    ),
  },
  { key: 'contactName', label: 'Contact' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
  { key: 'city', label: 'City' },
];

const PartnersPage = () => {
  const { data: partners = [], isLoading, isError } = usePartners();
  const deletePartner = useDeletePartner();

  const [search, setSearch] = useState('');
  const [formOpened, setFormOpened] = useState(false);
  const [editing, setEditing] = useState<IPartner>();
  const [deleting, setDeleting] = useState<IPartner>();

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return partners;
    return partners.filter((p) =>
      [p.name, p.contactName, p.email, p.city].some((v) =>
        v?.toLowerCase().includes(term),
      ),
    );
  }, [partners, search]);

  const openCreate = () => {
    setEditing(undefined);
    setFormOpened(true);
  };

  const openEdit = (partner: IPartner) => {
    setEditing(partner);
    setFormOpened(true);
  };

  return (
    <>
      <DpPageHeader
        title='Partners'
        description='Customers ACSOLAR has a partnership with.'
        action={
          <Button leftSection={<IconPlus size={18} />} onClick={openCreate}>
            Add partner
          </Button>
        }
      />

      <TextInput
        mt='lg'
        maw={360}
        placeholder='Search name, contact, email, city'
        leftSection={<IconSearch size={16} />}
        value={search}
        onChange={(e) => setSearch(e.currentTarget.value)}
      />

      <DpTable
        headers={headers}
        data={filtered}
        getRowKey={(p) => p.id}
        loading={isLoading}
        emptyText={isError ? 'Could not load partners' : 'No partners yet'}
        onEdit={openEdit}
        onDelete={setDeleting}
      />

      <PartnerFormModal
        opened={formOpened}
        partner={editing}
        onClose={() => setFormOpened(false)}
      />

      <ConfirmDeleteModal
        opened={Boolean(deleting)}
        title='Delete partner'
        description={`Delete "${deleting?.name}"? This cannot be undone.`}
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
