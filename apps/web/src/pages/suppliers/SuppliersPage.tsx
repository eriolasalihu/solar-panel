import { Button } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useState } from 'react';
import { useDeleteSupplier, useSuppliers } from '@/api/queries';
import {
  ConfirmModal,
  DpPageHeader,
  DpTable,
  SearchInput,
} from '@/components/common';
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
      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder='Kërko emër, shtet, kontakt, email'
        label='Kërko emër, shtet, kontakt, email'
        className='mt-5 w-full sm:max-w-[360px]'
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
        message={`Të fshihet "${deleting?.name}"? Mund ta rikthesh nga Koshi brenda 30 ditëve.`}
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
