import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Button, PasswordInput, TextInput } from '@mantine/core';
import { IconAt, IconLock, IconUser } from '@tabler/icons-react';
import { useForm } from 'react-hook-form';
import { useRegister } from '@/api/queries';
import { AuthFormError, PasswordStrength } from '@/components/auth';
import { Card, DpPageHeader } from '@/components/common';
import useNotification from '@/hooks/useNotification';
import { registerSchema, type RegisterFormValues } from '@/schema';

/**
 * Admins only (RequireAdmin): a login for someone on the team. The admin
 * stays logged in; the new person logs in with the email and password
 * given here and can change the password in Profili.
 */
const RegisterPage = () => {
  const registerUser = useRegister();
  const notify = useNotification();

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  const password = watch('password');

  return (
    <Box className='flex flex-col gap-5'>
      <DpPageHeader
        title='Shto një llogari'
        description='Krijoni hyrjen për dikë nga ekipi. Ai hyn me këtë email dhe fjalëkalim, pastaj e ndryshon fjalëkalimin te Profili.'
      />
      <Card className='max-w-lg'>
        <form
          noValidate
          onSubmit={(e) =>
            void handleSubmit(({ fullName, email, password: pw }) =>
              registerUser.mutate(
                { fullName, email, password: pw },
                {
                  onSuccess: (user) => {
                    notify.success(`Llogaria për ${user.fullName} u krijua.`);
                    reset();
                  },
                },
              ),
            )(e)
          }
          className='flex flex-col gap-3'
        >
          <AuthFormError error={registerUser.error} />

          <TextInput
            label='Emri i plotë'
            autoComplete='name'
            placeholder='Arta Krasniqi'
            size='md'
            leftSection={<IconUser size={18} />}
            {...register('fullName')}
            error={errors.fullName?.message}
          />
          <TextInput
            label='Email-i i punës'
            type='email'
            autoComplete='email'
            placeholder='ju@acsolar.com'
            size='md'
            leftSection={<IconAt size={18} />}
            {...register('email')}
            error={errors.email?.message}
          />
          <Box>
            <PasswordInput
              label='Fjalëkalimi'
              autoComplete='new-password'
              placeholder='Një fjalëkalim i përkohshëm'
              size='md'
              leftSection={<IconLock size={18} />}
              {...register('password')}
              error={errors.password?.message}
            />
            {password && <PasswordStrength value={password} />}
          </Box>
          <PasswordInput
            label='Konfirmo fjalëkalimin'
            autoComplete='new-password'
            placeholder='Përsëritni fjalëkalimin'
            size='md'
            leftSection={<IconLock size={18} />}
            {...register('confirmPassword')}
            error={errors.confirmPassword?.message}
          />

          <Button
            type='submit'
            size='md'
            fullWidth
            mt='xs'
            loading={registerUser.isPending}
          >
            Krijo llogarinë
          </Button>
        </form>
      </Card>
    </Box>
  );
};

export default RegisterPage;
