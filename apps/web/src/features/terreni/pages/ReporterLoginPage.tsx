import { Box, Button, Text, TextInput, Title } from '@mantine/core';
import { IconDeviceMobile, IconLogin2 } from '@tabler/icons-react';
import { isAxiosError } from 'axios';
import { useState } from 'react';
import { usePinLogin } from '@/api/queries';
import { PinDots, PinKeypad } from '@/components/auth';
import { BrandLogo, Callout } from '@/components/common';
import { FIELD_PIN, FIELD_WORKER_TEXT } from '@/config';
import { getApiErrorMessage } from '@/utils';

const PHONE_KEY = 'ace-field-phone';

const rememberedPhone = () => {
  try {
    return localStorage.getItem(PHONE_KEY) ?? '';
  } catch {
    return '';
  }
};

/** The login's error in the reporter's words. */
const loginError = (error: unknown) => {
  if (!isAxiosError(error)) return getApiErrorMessage(error);
  const status = error.response?.status;
  if (!error.response) {
    return 'Nuk ka internet. Provo përsëri kur të kesh sinjal.';
  }
  if (status === 401) return FIELD_WORKER_TEXT.pinWrong;
  if (status === 423) {
    const server = (error.response.data as { message?: unknown } | undefined)
      ?.message;
    return typeof server === 'string'
      ? server
      : 'Shumë përpjekje. Provoni pas 15 minutash.';
  }
  if (status === 403) {
    return 'Llogaria jote nuk është aktive. Fol me inxhinierin.';
  }
  return 'Hyrja nuk funksionoi. Provo përsëri.';
};

/**
 * /login/telefon — the reporter's login: phone number (remembered on
 * this phone) and a PIN typed on a big number pad. No email, no password.
 */
const ReporterLoginPage = () => {
  const login = usePinLogin();
  const [phone, setPhone] = useState(rememberedPhone);
  const [pin, setPin] = useState('');

  const phoneOk = phone.replace(/\D/g, '').length >= 8;
  const canSend = phoneOk && pin.length >= FIELD_PIN.min && !login.isPending;

  const send = () => {
    if (!canSend) return;
    // Remembered at once: on success the guard moves on before any
    // per-call callback would run.
    try {
      localStorage.setItem(PHONE_KEY, phone.trim());
    } catch {
      // Not remembered; he types it next time.
    }
    // Where he lands is the guards' job (/raportuesi, or Terreni for staff).
    login.mutate({ phone: phone.trim(), pin }, { onError: () => setPin('') });
  };

  return (
    <Box className='flex min-h-dvh flex-col bg-canvas px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))]'>
      <Box className='mx-auto flex w-full max-w-[420px] flex-1 flex-col gap-5'>
        <Box className='flex flex-col items-center gap-3 text-center'>
          <BrandLogo height={40} />
          <Title order={1} className='text-3xl font-bold text-navy-fg'>
            Terreni
          </Title>
          <Text className='text-lg text-secondary'>
            Hyr me numrin e telefonit dhe PIN-in.
          </Text>
        </Box>

        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className='flex flex-col gap-5'
        >
          <TextInput
            label='Numri i telefonit'
            type='tel'
            inputMode='tel'
            autoComplete='tel'
            placeholder='044 123 456'
            size='xl'
            leftSection={<IconDeviceMobile size={26} aria-hidden />}
            value={phone}
            onChange={(e) => setPhone(e.currentTarget.value)}
            classNames={{
              label: 'text-lg font-semibold mb-1',
              input: 'text-2xl font-semibold tracking-wide',
            }}
          />

          <Box className='flex flex-col gap-3'>
            <Text component='p' className='text-lg font-semibold text-default'>
              PIN-i
            </Text>
            <PinDots
              count={pin.length}
              length={Math.max(FIELD_PIN.min, pin.length)}
            />
            <PinKeypad
              value={pin}
              onChange={(next) => {
                login.reset();
                setPin(next);
              }}
              maxLength={FIELD_PIN.max}
              disabled={login.isPending}
            />
          </Box>

          {login.error && (
            <Callout
              tone='danger'
              role='alert'
              title={loginError(login.error)}
            />
          )}

          <Button
            type='submit'
            size='xl'
            h={64}
            fullWidth
            disabled={!canSend}
            loading={login.isPending}
            leftSection={<IconLogin2 size={26} aria-hidden />}
            className='text-xl'
          >
            Hyr
          </Button>
        </form>
      </Box>
    </Box>
  );
};

export default ReporterLoginPage;
