import { MultiSelect, Select } from '@mantine/core';
import { useEffect, useState } from 'react';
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

  useEffect(() => {
    if (!product) return;
    setIds(product.suppliers.map((s) => String(s.supplier.id)));
    setMain(String(product.supplier.id));
  }, [product]);

  const names = new Map(suppliers.map((s) => [String(s.id), s.name]));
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
        data={suppliers.map((s) => ({ value: String(s.id), label: s.name }))}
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
