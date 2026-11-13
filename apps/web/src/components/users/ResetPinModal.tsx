import { PasswordInput } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useResetReporterPin } from '@/api/queries';
import { FormModal } from '@/components/common';
import { ENGINEER_BUTTON, FIELD_PIN } from '@/config';
import type { ReporterView } from '@/interfaces';

const PIN_RE = new RegExp(`^\\d{${FIELD_PIN.min},${FIELD_PIN.max}}$`);

/** "PIN i ri": a new PIN for a reporter who forgot his or got locked out (it lifts the lock). */
const ResetPinModal = ({
  worker,
  onClose,
}: {
  /** The worker; null keeps it closed. */
  worker: ReporterView | null;
  onClose: () => void;
}) => {
  const reset = useResetReporterPin();
  const [pin, setPin] = useState('');
  useEffect(() => setPin(''), [worker]);
  const valid = PIN_RE.test(pin);

  return (
    <FormModal
      opened={worker !== null}
      onClose={onClose}
      title='PIN i ri'
      size='sm'
      onSubmit={(e) => {
        e.preventDefault();
        if (worker && valid) {
          reset.mutate({ id: worker.id, pin }, { onSuccess: onClose });
        }
      }}
      submitLabel='Ruaj PIN-in'
      submitColor={ENGINEER_BUTTON.ink.color}
      loading={reset.isPending}
      disabled={!valid}
      summary={
        worker && `${worker.fullName} hyn me PIN-in e ri; i vjetri nuk vlen më.`
      }
    >
      <PasswordInput
        label='PIN-i i ri'
        description={`${FIELD_PIN.min}–${FIELD_PIN.max} shifra`}
        inputMode='numeric'
        maxLength={FIELD_PIN.max}
        value={pin}
        onChange={(e) => setPin(e.currentTarget.value.replace(/\D/g, ''))}
        autoComplete='new-password'
        data-autofocus
      />
    </FormModal>
  );
};

export default ResetPinModal;
