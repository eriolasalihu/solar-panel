import { Checkbox, SimpleGrid, Text, TextInput } from '@mantine/core';
import { useEffect, useState } from 'react';
import { DayInput, FormModal } from '@/components/common';
import type { Contract } from '../api/types';
import { formatBp, formatCents, parseEuroToCents } from '../format';
import { useAddAnnex } from '../queries';

/**
 * "Shto aneks" (8.7): a change of the contract value, net of VAT; it may be
 * negative. On a client contract a positive annex can add its own këst,
 * which an owner marks ready by hand.
 */
const AnnexModal = ({
  contract: c,
  opened,
  onClose,
}: {
  contract: Contract;
  opened: boolean;
  onClose: () => void;
}) => {
  const add = useAddAnnex();
  const [signedOn, setSignedOn] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [minus, setMinus] = useState(false);
  const [note, setNote] = useState('');
  const [withInstallment, setWithInstallment] = useState(true);

  useEffect(() => {
    if (!opened) return;
    setSignedOn(null);
    setAmount('');
    setMinus(false);
    setNote('');
    setWithInstallment(true);
  }, [opened]);

  const parsed = parseEuroToCents(amount);
  const netChange = parsed == null ? null : minus ? -parsed : parsed;
  const isClient = c.type === 'CLIENT';
  const canAddInstallment = isClient && netChange != null && netChange > 0;
  const gross =
    netChange == null
      ? null
      : Math.round((netChange * (10000 + c.vatBp)) / 10000);
  const invalid = netChange == null || netChange === 0;

  const save = () =>
    add.mutate(
      {
        id: c.id,
        input: {
          netChangeCents: netChange!,
          signedOn,
          note: note.trim() || null,
          addInstallmentSignal:
            canAddInstallment && withInstallment ? 'MANUAL' : undefined,
        },
      },
      { onSuccess: onClose },
    );

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Shto aneks'
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      submitLabel='Ruaj aneksin'
      summary={
        netChange != null && netChange !== 0 && gross != null
          ? `Vlera e re: ${formatCents(c.netWithAnnexesCents + netChange)} neto. Me TVSH ${formatBp(c.vatBp)}: ${netChange > 0 ? '+' : '−'}${formatCents(Math.abs(gross))}.`
          : undefined
      }
      loading={add.isPending}
      disabled={invalid}
    >
      <Text className='text-sub text-secondary'>
        Kontrata {c.number} · tani {formatCents(c.netWithAnnexesCents)} neto
      </Text>
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <TextInput
          label='Ndryshimi neto (€)'
          withAsterisk
          inputMode='decimal'
          value={amount}
          onChange={(e) => setAmount(e.currentTarget.value)}
          error={amount && parsed == null ? 'Shuma nuk lexohet' : undefined}
        />
        <DayInput
          label='Nënshkruar më'
          clearable
          value={signedOn}
          onChange={setSignedOn}
        />
      </SimpleGrid>
      <Checkbox
        label='Aneksi e zvogëlon vlerën (minus)'
        checked={minus}
        onChange={(e) => setMinus(e.currentTarget.checked)}
      />
      <TextInput
        label='Shënim (opsional)'
        placeholder='p.sh. 12 panele shtesë'
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
      />
      {canAddInstallment && (
        <Checkbox
          label='Shto një këst për aneksin (pronari e shënon gati)'
          checked={withInstallment}
          onChange={(e) => setWithInstallment(e.currentTarget.checked)}
        />
      )}
    </FormModal>
  );
};

export default AnnexModal;
