import { Button, TextInput } from '@mantine/core';
import { IconPlus, IconSearch } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { useDeleteSupplier, useSuppliers } from '@/api/queries';
import { ConfirmDeleteModal, DpPageHeader, DpTable } from '@/components/common';
import SupplierFormModal from '@/components/suppliers/SupplierFormModal';
import type { ISupplier, TableHeader } from '@/interfaces';

const headers: TableHeader<ISupplier>[] = [
  {
    key: 'name',
    label: 'Name',
    render: (supplier) => (
      <span className='font-semibold'>{supplier.name}</span>
    ),
  },
  { key: 'country', label: 'Country' },
  { key: 'contactName', label: 'Contact' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
];

const SuppliersPage = () => {
  const { data: suppliers = [], isLoading, isError } = useSuppliers();
  const deleteSupplier = useDeleteSupplier();

  const [search, setSearch] = useState('');
  const [formOpened, setFormOpened] = useState(false);
  const [editing, setEditing] = useState<ISupplier>();
  const [deleting, setDeleting] = useState<ISupplier>();

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return suppliers;
    return suppliers.filter((s) =>
      [s.name, s.country, s.contactName, s.email].some((v) =>
        v?.toLowerCase().includes(term),
      ),
    );
  }, [suppliers, search]);

  const openCreate = () => {
    setEditing(undefined);
    setFormOpened(true);
  };

  const openEdit = (supplier: ISupplier) => {
    setEditing(supplier);
    setFormOpened(true);
  };

  return (
    <>
      <DpPageHeader
        title='Suppliers'
        description='Manufacturers and exporters ACSOLAR buys products from.'
        action={
          <Button leftSection={<IconPlus size={18} />} onClick={openCreate}>
            Add supplier
          </Button>
        }
      />

      <TextInput
        mt='lg'
        maw={360}
        placeholder='Search name, country, contact, email'
        leftSection={<IconSearch size={16} />}
        value={search}
        onChange={(e) => setSearch(e.currentTarget.value)}
      />

      <DpTable
        headers={headers}
        data={filtered}
        getRowKey={(s) => s.id}
        loading={isLoading}
        emptyText={isError ? 'Could not load suppliers' : 'No suppliers yet'}
        onEdit={openEdit}
        onDelete={setDeleting}
      />

      <SupplierFormModal
        opened={formOpened}
        supplier={editing}
        onClose={() => setFormOpened(false)}
      />

      <ConfirmDeleteModal
        opened={Boolean(deleting)}
        title='Delete supplier'
        description={`Delete "${deleting?.name}"? This cannot be undone.`}
        loading={deleteSupplier.isPending}
        onClose={() => setDeleting(undefined)}
        onConfirm={() =>
          deleting &&
          deleteSupplier.mutate(deleting.id, {
            onSettled: () => setDeleting(undefined),
          })
        }
      />
    </>
  );
};

export default SuppliersPage;
