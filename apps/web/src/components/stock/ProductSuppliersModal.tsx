import { MultiSelect, Select } from '@mantine/core';
import { useState } from 'react';
import { useSetProductSuppliers, useSuppliers } from '@/api/queries';
import { FormModal } from '@/components/common';
import type { IStockProduct } from '@/interfaces';
import { pluralize } from '@/utils';

/**
 * "Furnitorët e produktit": every supplier that sells it (one or more) and
 * which one is main.
 */
const ProductSuppliersModal = ({
  product,
  onClose,
}: {
  /** The product being changed; null keeps it closed. */
  product: IStockProduct | null;
  onClose: () => void;
}) => {
  const { data: suppliers = [] } = useSuppliers();
  const save = useSetProductSuppliers();
  const [ids, setIds] = useState<string[]>([]);
  const [main, setMain] = useState<string | null>(null);
  // Filled once per opening (per product id): a refetch of the same
  // product while it is open keeps what is being edited.
  const [openFor, setOpenFor] = useState<number | null>(null);
  const productId = product?.id ?? null;
  if (productId !== openFor) {
    setOpenFor(productId);
    if (product) {
      setIds(product.suppliers.map((s) => String(s.supplier.id)));
      setMain(String(product.supplier.id));
    }
  }

  // Every supplier by name: the full list, plus the product's own (shown
  // by name even before the list loads).
  const names = new Map([
    ...(product?.suppliers ?? []).map(
      (s) => [String(s.supplier.id), s.supplier.name] as const,
    ),
    ...suppliers.map((s) => [String(s.id), s.name] as const),
  ]);
  const valid = ids.length > 0 && main !== null && ids.includes(main);

  const onSubmit = () => {
    if (!product || !valid || main === null) return;
    save.mutate(
      {
        id: product.id,
        payload: { mainSupplierId: Number(main), supplierIds: ids.map(Number) },
      },
      { onSuccess: onClose },
    );
  };

  return (
    <FormModal
      opened={product !== null}
      onClose={onClose}
      title={product ? `Furnitorët: ${product.name}` : ''}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      submitLabel='Ruaj furnitorët'
      summary={
        ids.length === 0
          ? 'Zgjidhni të paktën një furnitor.'
          : !valid
            ? 'Zgjidhni cili është furnitori kryesor.'
            : `${pluralize(ids.length, 'furnitor', 'furnitorë')}; kryesori: ${names.get(main ?? '') ?? ''}.`
      }
      disabled={!valid}
      loading={save.isPending}
    >
      <MultiSelect
        size='md'
        label='Kush e shet këtë produkt?'
        description='Një ose më shumë furnitorë.'
        searchable
        data={[...names].map(([value, label]) => ({ value, label }))}
        value={ids}
        onChange={(next) => {
          setIds(next);
          // The main one leaves with its supplier; the first one left takes over.
          if (main && !next.includes(main)) setMain(next[0] ?? null);
          if (!main && next[0]) setMain(next[0]);
        }}
      />
      <Select
        size='md'
        label='Furnitori kryesor'
        description='Ai që shfaqet i pari te produkti.'
        allowDeselect={false}
        data={ids.map((id) => ({ value: id, label: names.get(id) ?? id }))}
        value={main}
        onChange={setMain}
      />
    </FormModal>
  );
};

export default ProductSuppliersModal;
