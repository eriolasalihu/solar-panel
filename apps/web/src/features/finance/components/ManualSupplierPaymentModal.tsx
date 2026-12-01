import { Select, SimpleGrid, Text, TextInput, Textarea } from '@mantine/core';
import { useState } from 'react';
import { DayInput, FormModal } from '@/components/common';
import { parseEuroToCents } from '../format';
import { useAddSupplierPayment, useSupplierOptions } from '../queries/moneyOut';
import { todayIso } from './text';

/** "+ Shto pagesë me dorë" on Pagesat & Banka (8.6): pick the supplier,
 *  then the same route as the supplier's kartela. */
export const ManualSupplierPaymentModal = ({
  opened,
  onClose,
}: {
  opened: boolean;
  onClose: () => void;
}) => {
  const pay = useAddSupplierPayment();
  const suppliers = useSupplierOptions(opened);
  const [supplierId, setSupplierId] = useState<string | null>(null);
  const [paidOn, setPaidOn] = useState<string | null>(todayIso());
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const cents = parseEuroToCents(amount);
  const save = () =>
    pay.mutate(
      {
        id: Number(supplierId),
        paidOn: paidOn!,
        amountCents: cents!,
        note: note.trim() || null,
      },
      {
        onSuccess: () => {
          setAmount('');
          setNote('');
          setSupplierId(null);
          onClose();
        },
      },
    );
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Pagesë me dorë'
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      submitLabel='Shëno pagesën'
      loading={pay.isPending}
      disabled={!supplierId || !paidOn || !cents || cents <= 0}
    >
      <Text className='text-sub text-secondary'>
        Për pagesat që nuk vijnë nga ekstrakti i bankës (p.sh. para në dorë).
        Pagesat nga banka shtohen vetë me importin.
      </Text>
      <Select
        label='Furnitori'
        withAsterisk
        searchable
        data={(suppliers.data ?? []).map((s) => ({
          value: String(s.id),
          label: s.name,
        }))}
        value={supplierId}
        onChange={setSupplierId}
      />
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <DayInput
          label='Data'
          withAsterisk
          value={paidOn}
          onChange={setPaidOn}
        />
        <TextInput
          label='Shuma (€)'
          withAsterisk
          inputMode='decimal'
          value={amount}
          onChange={(e) => setAmount(e.currentTarget.value)}
          error={amount && cents == null ? 'Shuma nuk lexohet' : undefined}
        />
      </SimpleGrid>
      <Textarea
        label='Shënim'
        autosize
        minRows={1}
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
      />
    </FormModal>
  );
};
