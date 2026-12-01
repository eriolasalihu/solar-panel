import { SimpleGrid, Text, TextInput } from '@mantine/core';
import { useEffect, useState } from 'react';
import { DayInput, FormModal } from '@/components/common';
import type { ClientInvoice } from '../api/types';
import { centsToInput, formatCents, parseEuroToCents } from '../format';
import { useMarkPaid } from '../queries';

const todayIso = () => new Date().toISOString().slice(0, 10);

/**
 * "Shëno të paguar" (8.2): a receipt on one invoice, the whole rest by
 * default. Never more than is left (the API refuses it too).
 */
const MarkPaidModal = ({
  invoice,
  onClose,
}: {
  invoice: ClientInvoice | null;
  onClose: () => void;
}) => {
  const markPaid = useMarkPaid();
  const [paidOn, setPaidOn] = useState<string | null>(todayIso());
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!invoice) return;
    setPaidOn(todayIso());
    setAmount(centsToInput(invoice.leftCents));
    setNote('');
  }, [invoice]);

  const cents = parseEuroToCents(amount);
  const tooMuch = invoice != null && cents != null && cents > invoice.leftCents;
  const invalid = cents == null || cents <= 0 || tooMuch || !paidOn;

  const save = () => {
    if (!invoice) return;
    markPaid.mutate(
      {
        id: invoice.id,
        paidOn: paidOn!,
        amountCents: cents!,
        note: note.trim() || null,
      },
      { onSuccess: onClose },
    );
  };

  return (
    <FormModal
      opened={invoice != null}
      onClose={onClose}
      title='Shëno të paguar'
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      submitLabel='Ruaj pagesën'
      summary={
        invoice != null &&
        cents != null &&
        cents > 0 &&
        cents < invoice.leftCents
          ? `Pagesë e pjesshme: mbeten ${formatCents(invoice.leftCents - cents)}.`
          : undefined
      }
      loading={markPaid.isPending}
      disabled={invalid}
    >
      {invoice && (
        <>
          <Text className='text-sub text-secondary'>
            Fatura {invoice.prodataNo ?? '(pa numër të Pro-Data-s)'} ·{' '}
            {invoice.partner?.name ?? ''} · e mbetur{' '}
            <strong className='text-default'>
              {formatCents(invoice.leftCents)}
            </strong>
          </Text>
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <DayInput
              label='Data e pagesës'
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
              error={
                amount && cents == null
                  ? 'Shuma nuk lexohet'
                  : tooMuch
                    ? `Më shumë se e mbetura (${formatCents(invoice.leftCents)})`
                    : undefined
              }
            />
          </SimpleGrid>
          <TextInput
            label='Shënim (opsional)'
            placeholder='p.sh. transfer RBKO'
            value={note}
            onChange={(e) => setNote(e.currentTarget.value)}
          />
        </>
      )}
    </FormModal>
  );
};

export default MarkPaidModal;
