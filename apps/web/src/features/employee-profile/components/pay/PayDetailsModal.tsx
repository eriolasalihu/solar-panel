import { Box, NumberInput, SegmentedControl, TextInput } from '@mantine/core';
import { useState } from 'react';
import { FormModal } from '@/components/common';
import type { PayMethod, PayPayload } from '../../api/employeeProfile';
import { useUpdatePayDetails } from '../../queries';
import { type Close, submit } from '../../shared/form';
import { bpToPercent, percentToBp } from './payText';

export const PayDetailsModal = ({
  opened,
  onClose,
  employeeId,
  pay,
}: Close & { employeeId: number; pay: PayPayload }) => {
  const save = useUpdatePayDetails(employeeId);
  const d = pay.details;
  const [method, setMethod] = useState<PayMethod>(d.method ?? 'BANKE');
  const [bank, setBank] = useState(d.bank ?? '');
  // The account is never sent back: empty keeps the one stored.
  const [account, setAccount] = useState('');
  const [employee, setEmployee] = useState<string | number>(
    bpToPercent(d.pensionEmployeeBp),
  );
  const [employer, setEmployer] = useState<string | number>(
    bpToPercent(d.pensionEmployerBp),
  );
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Mënyra e pagesës'
      submitLabel='Ruaj'
      submitColor='navy'
      loading={save.isPending}
      summary='Llogaria ruhet e enkriptuar dhe shfaqet vetëm me 4 shifrat e fundit.'
      onSubmit={submit(() =>
        save.mutate(
          {
            method,
            bank: bank.trim() || null,
            ...(account.trim() ? { account: account.trim() } : {}),
            pensionEmployeeBp: percentToBp(employee),
            pensionEmployerBp: percentToBp(employer),
          },
          { onSuccess: onClose },
        ),
      )}
    >
      <SegmentedControl
        aria-label='Mënyra'
        data={[
          { value: 'BANKE', label: 'Me bankë' },
          { value: 'TJETER', label: 'Tjetër' },
        ]}
        value={method}
        onChange={(v) => setMethod(v as PayMethod)}
      />
      <Box className='grid gap-4 sm:grid-cols-2'>
        <TextInput
          label='Banka'
          value={bank}
          onChange={(e) => setBank(e.currentTarget.value)}
        />
        <TextInput
          label='Llogaria (IBAN)'
          placeholder={
            d.accountMasked ? `${d.accountMasked} · bosh e mban` : undefined
          }
          autoComplete='off'
          value={account}
          onChange={(e) => setAccount(e.currentTarget.value)}
        />
      </Box>
      <Box className='grid gap-4 sm:grid-cols-2'>
        <NumberInput
          label='Pensioni i punonjësit (%)'
          min={0}
          max={50}
          decimalScale={1}
          decimalSeparator=','
          value={employee}
          onChange={setEmployee}
        />
        <NumberInput
          label='Pensioni nga ACE (%)'
          min={0}
          max={50}
          decimalScale={1}
          decimalSeparator=','
          value={employer}
          onChange={setEmployer}
        />
      </Box>
    </FormModal>
  );
};
