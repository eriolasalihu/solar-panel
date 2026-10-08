import { zodResolver } from '@hookform/resolvers/zod';
import {
  Anchor,
  Box,
  Button,
  PasswordInput,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { IconAt, IconLock, IconUser } from '@tabler/icons-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { useRegister } from '@/api/queries';
import { AuthFormError, PasswordStrength } from '@/components/auth';
import { ROUTE_PATHS } from '@/routes/paths';
import { registerSchema, type RegisterFormValues } from '@/schema';

const RegisterPage = () => {
  const registerUser = useRegister();

  const {
    register,
    handleSubmit,
    watch,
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
    <Box>
      <Title
        order={1}
        className='text-2xl font-semibold text-default sm:text-3xl'
      >
        Krijoni llogarinë tuaj
      </Title>
      <Text className='mt-2 text-sm text-secondary'>
        Bashkohuni me hapësirën e punës së ekipit ACSOLAR.
      </Text>

      <form
        noValidate
        onSubmit={(e) =>
          void handleSubmit(({ fullName, email, password: pw }) =>
            registerUser.mutate({ fullName, email, password: pw }),
          )(e)
        }
        className='mt-5 flex flex-col gap-3 sm:mt-6'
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
            placeholder='Krijoni një fjalëkalim'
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
          className='shadow-md shadow-primary/25'
        >
          Regjistrohu
        </Button>
      </form>

      <Text className='mt-5 text-center text-sm text-secondary'>
        Keni llogari?{' '}
        <Anchor
          component={Link}
          to={ROUTE_PATHS.LOGIN}
          className='font-medium text-primary-fg'
        >
          Hyr
        </Anchor>
      </Text>
    </Box>
  );
};

export default RegisterPage;
