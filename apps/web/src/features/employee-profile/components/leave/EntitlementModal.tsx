import { Box, NumberInput, TextInput } from '@mantine/core';
import { useState } from 'react';
import { FormModal } from '@/components/common';
import type { LeavePayload } from '../../api/employeeProfile';
import { useSetEntitlement } from '../../queries';
import { daysText, formatNumber } from '../../shared/leaveText';
import { type Close, submit } from '../../shared/form';

export const EntitlementModal = ({
  opened,
  onClose,
  employeeId,
  leave,
}: Close & { employeeId: number; leave: LeavePayload }) => {
  const e = leave.entitlement;
  const a = leave.balance.annual;
  const [annual, setAnnual] = useState<number | string>(
    e.annualDays ?? a.defaultDays,
  );
  const [extra, setExtra] = useState<number | string>(e.extraDays);
  const [reason, setReason] = useState(e.extraReason ?? '');
  const [carry, setCarry] = useState<number | string>(e.carriedOverDays ?? '');
  const save = useSetEntitlement(employeeId);
  const annualN = Number(annual);
  const low = annual !== '' && annualN < a.defaultDays;
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      size='md'
      title={`Ditët e pushimit ${leave.year}`}
      submitLabel='Ruaj'
      submitColor='navy'
      loading={save.isPending}
      disabled={low || annual === ''}
      summary={`Sipas ligjit: ${daysText(a.defaultDays)}${a.seniority ? ` (me ${a.seniority} për vjetërsi)` : ''}${a.firstYear ? ', viti i parë: 1,5 ditë për çdo muaj pune' : ''}. Mund të jepni më shumë, jo më pak.`}
      onSubmit={submit(() =>
        save.mutate(
          {
            year: leave.year,
            annualDays: annualN === a.defaultDays ? null : annualN,
            extraDays: Number(extra) || 0,
            extraReason: reason.trim(),
            carriedOverDays: carry === '' ? null : Number(carry),
          },
          { onSuccess: onClose },
        ),
      )}
    >
      <NumberInput
        label='Ditë pushimi vjetor'
        min={a.defaultDays}
        max={60}
        step={0.5}
        decimalScale={1}
        value={annual}
        onChange={setAnnual}
        error={low ? `Jo më pak se ${formatNumber(a.defaultDays)}` : undefined}
      />
      <Box className='grid grid-cols-1 gap-3 sm:grid-cols-[140px_1fr]'>
        <NumberInput
          label='Ditë shtesë'
          min={0}
          max={30}
          step={0.5}
          decimalScale={1}
          value={extra}
          onChange={setExtra}
        />
        <TextInput
          label='Arsyeja'
          placeholder='Opsionale'
          maxLength={200}
          value={reason}
          onChange={(ev) => setReason(ev.currentTarget.value)}
        />
      </Box>
      <NumberInput
        label={`Të bartura nga ${leave.year - 1}`}
        description={`Bosh: llogariten nga aplikacioni (${formatNumber(a.carry.carriedIn)}). Shkruani numrin kur viti i kaluar nuk është në aplikacion.`}
        min={0}
        max={60}
        step={0.5}
        decimalScale={1}
        value={carry}
        onChange={setCarry}
      />
    </FormModal>
  );
};
