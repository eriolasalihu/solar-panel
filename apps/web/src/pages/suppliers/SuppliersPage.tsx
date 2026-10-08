import { Button, TextInput } from '@mantine/core';
import { IconPlus, IconSearch } from '@tabler/icons-react';
import { useState } from 'react';
import { useDeleteSupplier, useSuppliers } from '@/api/queries';
import { ConfirmModal, DpPageHeader, DpTable } from '@/components/common';
import { SupplierFormModal } from '@/components/suppliers';
import { supplierHeaders } from '@/config/tableHeaders';
import { useSearch } from '@/hooks';
import type { ISupplier, SupplierFormState } from '@/interfaces';

const searchFields = (s: ISupplier) => [
  s.name,
  s.country,
  s.contactName,
  s.email,
];

const SuppliersPage = () => {
  const { data: suppliers = [], isLoading, isError } = useSuppliers();
  const deleteSupplier = useDeleteSupplier();
  const { search, setSearch, results } = useSearch(suppliers, searchFields);

  const [form, setForm] = useState<SupplierFormState>({ opened: false });
  const [deleting, setDeleting] = useState<ISupplier>();

  return (
    <>
      <DpPageHeader
        title='Furnitorët'
        description='Prodhuesit dhe eksportuesit nga të cilët ACSOLAR blen produkte.'
        action={
          <Button
            leftSection={<IconPlus size={18} />}
            onClick={() => setForm({ opened: true })}
          >
            Shto furnitor
          </Button>
        }
      />
      <TextInput
        mt='lg'
        className='w-full sm:max-w-[360px]'
        placeholder='Kërko emër, shtet, kontakt, email'
        leftSection={<IconSearch size={16} />}
        value={search}
        onChange={(e) => setSearch(e.currentTarget.value)}
      />

      <DpTable
        headers={supplierHeaders}
        data={results}
        getRowKey={(s) => s.id}
        loading={isLoading}
        emptyText={
          isError
            ? 'Furnitorët nuk u ngarkuan. A po punon nestjs-api?'
            : 'Ende nuk ka furnitorë'
        }
        onEdit={(supplier) => setForm({ opened: true, supplier })}
        onDelete={setDeleting}
      />

      <SupplierFormModal
        opened={form.opened}
        supplier={form.supplier}
        onClose={() => setForm({ opened: false })}
      />
      <ConfirmModal
        opened={Boolean(deleting)}
        title='Fshi furnitorin'
        confirmLabel='Fshi'
        message={`Të fshihet "${deleting?.name}"? Ky veprim nuk mund të zhbëhet.`}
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
